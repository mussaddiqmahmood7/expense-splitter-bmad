import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { toCents } from "@/domain/money";
import { db } from "@/server/db/client";
import { activityEntries, expenses, expenseShares, memberships } from "@/server/db/schema";
import { seed, SEED_USERS } from "@/server/db/seed";
import { addMember, listMembers } from "@/server/groups/members";
import { createGroup, updateGroupCurrency } from "@/server/groups/service";
import { withGroupWrite } from "@/server/write";
import { addExpenseSchema, type AddExpenseBody } from "./schema";
import { addExpense, listExpenses } from "./service";

const [sam, priya, alex, jo] = SEED_USERS;

async function code(promise: Promise<unknown>): Promise<unknown> {
  const error = await promise.catch((e: unknown) => e);
  return error instanceof Error && "code" in error ? error.code : error;
}

/** "Team lunch" with Sam (owner), then Priya, then Alex, each joining in its own transaction. */
async function teamLunch() {
  const group = await createGroup(sam.id, { name: "Team lunch", emoji: "🍜", coverColor: "#99f6e4", currency: "EUR" });
  await addMember(group.id, sam.id, { email: priya.email });
  await addMember(group.id, sam.id, { email: alex.email });
  const members = await listMembers(group.id, sam.id);
  const byName = (name: string) => {
    const member = members.find((m) => m.name === name);
    if (!member) throw new Error(`${name} missing`);
    return member.id;
  };
  return { groupId: group.id, sam: byName("Sam"), priya: byName("Priya"), alex: byName("Alex") };
}

type Lunch = Awaited<ReturnType<typeof teamLunch>>;

/** Everyone in `t` takes part unless the patch says otherwise. */
function input(t: Lunch, body: Partial<AddExpenseBody> & { paidByMembershipId: string }) {
  return addExpenseSchema.parse({
    amount: "60.00",
    description: "Lunch",
    date: "2026-12-01",
    participantMembershipIds: [t.sam, t.priya, t.alex],
    ...body,
  });
}

async function sharesOf(expenseId: string) {
  return db
    .select({ membershipId: expenseShares.membershipId, amountCents: expenseShares.amountCents })
    .from(expenseShares)
    .where(eq(expenseShares.expenseId, expenseId));
}

async function expenseCount(groupId: string) {
  return (await db.select().from(expenses).where(eq(expenses.groupId, groupId))).length;
}

describe("expenses service", () => {
  beforeAll(async () => {
    await seed();
  });

  it("60.00 between 3: three 2000-cent shares and an expense.created activity", async () => {
    const t = await teamLunch();
    const { id } = await addExpense(t.groupId, sam.id, input(t, { paidByMembershipId: t.sam }));

    const shares = await sharesOf(id);
    expect(shares).toHaveLength(3);
    expect(shares.map((s) => s.amountCents)).toEqual([2000, 2000, 2000]);
    expect(new Set(shares.map((s) => s.membershipId))).toEqual(new Set([t.sam, t.priya, t.alex]));

    const [activity] = (await db.select().from(activityEntries).where(eq(activityEntries.groupId, t.groupId))).filter(
      (a) => a.type === "expense.created",
    );
    expect(activity).toMatchObject({ actorId: sam.id, subjectId: id, payload: { amountCents: 6000, description: "Lunch" } });

    const [listed] = await listExpenses(t.groupId, priya.id);
    expect(listed).toMatchObject({
      id,
      description: "Lunch",
      amountCents: 6000,
      date: "2026-12-01",
      payerName: "Sam",
      paidByMembershipId: t.sam,
      participantCount: 3,
      deleted: false,
    });
    expect(listed.shares.map((s) => [s.name, s.amountCents])).toEqual([
      ["Sam", 2000],
      ["Priya", 2000],
      ["Alex", 2000],
    ]);
  });

  it("100.00 between 3: 3334/3333/3333 with the extra cent on the earliest member, every time", async () => {
    const t = await teamLunch();
    const runs: [string, number][][] = [];
    for (let i = 0; i < 3; i++) {
      const { id } = await addExpense(t.groupId, priya.id, input(t, { amount: "100.00", paidByMembershipId: t.priya }));
      const byMember = new Map((await sharesOf(id)).map((s) => [s.membershipId, s.amountCents]));
      runs.push([
        [t.sam, byMember.get(t.sam) ?? -1],
        [t.priya, byMember.get(t.priya) ?? -1],
        [t.alex, byMember.get(t.alex) ?? -1],
      ]);
    }
    for (const run of runs) {
      expect(run).toEqual([
        [t.sam, 3334],
        [t.priya, 3333],
        [t.alex, 3333],
      ]);
    }
  });

  it("splits between every member in join order, tie-broken by id", async () => {
    const t = await teamLunch();
    const rows = await db
      .select({ id: memberships.id, createdAt: memberships.createdAt })
      .from(memberships)
      .where(eq(memberships.groupId, t.groupId));
    // Force a createdAt tie: the id then decides who gets the extra cent.
    const tied = rows[0].createdAt;
    for (const row of rows) await db.update(memberships).set({ createdAt: tied }).where(eq(memberships.id, row.id));
    const earliestById = [...rows.map((r) => r.id)].sort()[0];

    const { id } = await addExpense(t.groupId, sam.id, input(t, { amount: "0.01", paidByMembershipId: t.sam }));
    const shares = await sharesOf(id);
    expect(shares.find((s) => s.amountCents === 1)?.membershipId).toBe(earliestById);
    expect(shares.filter((s) => s.amountCents === 0)).toHaveLength(2);
  });

  it("the payer must be a member of this group", async () => {
    const t = await teamLunch();
    const other = await teamLunch();
    const error = await addExpense(t.groupId, sam.id, input(t, { paidByMembershipId: other.sam })).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "VALIDATION_FAILED", fields: { paidByMembershipId: "Choose someone in this group" } });
    expect(await expenseCount(t.groupId)).toBe(0);
  });

  it("non-members get NOT_FOUND on add and list (INV-2)", async () => {
    const t = await teamLunch();
    expect(await code(addExpense(t.groupId, jo.id, input(t, { paidByMembershipId: t.sam })))).toBe("NOT_FOUND");
    expect(await code(listExpenses(t.groupId, jo.id))).toBe("NOT_FOUND");
    expect(await expenseCount(t.groupId)).toBe(0);
  });

  it("currency changes before the first expense and is locked after it (INV-7)", async () => {
    const t = await teamLunch();
    await expect(updateGroupCurrency(t.groupId, sam.id, { currency: "GBP" })).resolves.toMatchObject({ currency: "GBP" });
    await addExpense(t.groupId, sam.id, input(t, { paidByMembershipId: t.sam }));
    for (const actor of [sam.id, priya.id]) {
      expect(await code(updateGroupCurrency(t.groupId, actor, { currency: "USD" }))).toBe("CURRENCY_LOCKED");
    }
    expect(await code(updateGroupCurrency(t.groupId, jo.id, { currency: "USD" }))).toBe("NOT_FOUND");
  });

  it("a write that leaves the group off zero rolls back with ZERO_SUM_VIOLATION (AD-5)", async () => {
    const t = await teamLunch();
    const error = await withGroupWrite(
      { groupId: t.groupId, actorId: sam.id, activity: { type: "expense.created" } },
      async (tx) => {
        const [expense] = await tx
          .insert(expenses)
          .values({
            groupId: t.groupId,
            paidByMembershipId: t.sam,
            description: "Bad",
            amountCents: 1000,
            date: "2026-12-01",
            createdBy: sam.id,
          })
          .returning({ id: expenses.id });
        // Shares sum to 999, one cent short of the amount.
        await tx.insert(expenseShares).values([
          { expenseId: expense.id, membershipId: t.sam, amountCents: 333 },
          { expenseId: expense.id, membershipId: t.priya, amountCents: 333 },
          { expenseId: expense.id, membershipId: t.alex, amountCents: 333 },
        ]);
      },
    ).catch((e: unknown) => e);

    expect(error).toMatchObject({ code: "ZERO_SUM_VIOLATION" });
    expect(await expenseCount(t.groupId)).toBe(0);
    const activity = await db.select().from(activityEntries).where(eq(activityEntries.groupId, t.groupId));
    expect(activity.filter((a) => a.type === "expense.created")).toHaveLength(0);
  });

  it("the database refuses a zero amount and a negative share", async () => {
    const t = await teamLunch();
    const base = { groupId: t.groupId, paidByMembershipId: t.sam, description: "x", date: "2026-12-01", createdBy: sam.id };
    await expect(db.insert(expenses).values({ ...base, amountCents: 0 })).rejects.toThrow();
    const { id } = await addExpense(t.groupId, sam.id, input(t, { paidByMembershipId: t.sam }));
    await expect(
      db.update(expenseShares).set({ amountCents: toCents(-1) }).where(eq(expenseShares.expenseId, id)),
    ).rejects.toThrow();
  });

  it("lists newest date first", async () => {
    const t = await teamLunch();
    await addExpense(t.groupId, sam.id, input(t, { description: "Older", date: "2026-11-01", paidByMembershipId: t.sam }));
    await addExpense(t.groupId, sam.id, input(t, { description: "Newer", date: "2026-11-30", paidByMembershipId: t.alex }));
    const listed = await listExpenses(t.groupId, alex.id);
    expect(listed.map((e) => [e.description, e.payerName])).toEqual([
      ["Newer", "Alex"],
      ["Older", "Sam"],
    ]);
  });
});

describe("leaving people out (story 3.2)", () => {
  async function fourMembers() {
    const t = await teamLunch();
    await addMember(t.groupId, sam.id, { email: jo.email });
    const members = await listMembers(t.groupId, sam.id);
    const joId = members.find((m) => m.name === "Jo")?.id ?? "";
    return { ...t, jo: joId };
  }

  it("60.00 with Jo left out of four: three shares of 2000, none for Jo, the row says Jo left out", async () => {
    const t = await fourMembers();
    const { id } = await addExpense(
      t.groupId,
      sam.id,
      input(t, { paidByMembershipId: t.sam, participantMembershipIds: [t.sam, t.priya, t.alex] }),
    );
    const shares = await sharesOf(id);
    expect(shares.map((s) => s.amountCents)).toEqual([2000, 2000, 2000]);
    expect(shares.some((s) => s.membershipId === t.jo)).toBe(false);
    const [listed] = await listExpenses(t.groupId, sam.id);
    expect(listed.leftOut).toEqual(["Jo"]);
    expect(listed.participantCount).toBe(3);
  });

  it("a member who joined after the expense is not reported as left out", async () => {
    const t = await teamLunch();
    await addExpense(t.groupId, sam.id, input(t, { paidByMembershipId: t.sam }));
    await addMember(t.groupId, sam.id, { email: jo.email });
    const [listed] = await listExpenses(t.groupId, sam.id);
    expect(listed.leftOut).toEqual([]);
  });

  it("participants from another group are refused and nothing is saved", async () => {
    const t = await teamLunch();
    const other = await teamLunch();
    const error = await addExpense(
      t.groupId,
      sam.id,
      input(t, { paidByMembershipId: t.sam, participantMembershipIds: [t.sam, other.priya] }),
    ).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "VALIDATION_FAILED", fields: { participantMembershipIds: expect.any(String) } });
    expect(await expenseCount(t.groupId)).toBe(0);
  });

  it("an empty participant list is refused with Pick at least one person", () => {
    const result = addExpenseSchema.safeParse({
      amount: "60.00",
      description: "Lunch",
      date: "2026-12-01",
      paidByMembershipId: "00000000-0000-4000-8000-0000000000aa",
      participantMembershipIds: [],
    });
    expect(result.error?.issues[0]).toMatchObject({ path: ["participantMembershipIds"], message: "Pick at least one person" });
  });

  it("the server orders participants itself: a reversed client list still gives the extra cent to the earliest", async () => {
    const t = await teamLunch();
    const { id } = await addExpense(
      t.groupId,
      sam.id,
      input(t, { amount: "100.00", paidByMembershipId: t.sam, participantMembershipIds: [t.alex, t.priya, t.sam] }),
    );
    const byMember = new Map((await sharesOf(id)).map((s) => [s.membershipId, s.amountCents]));
    expect([byMember.get(t.sam), byMember.get(t.priya), byMember.get(t.alex)]).toEqual([3334, 3333, 3333]);
  });

  it("a future-dated expense saves", async () => {
    const t = await teamLunch();
    const { id } = await addExpense(t.groupId, sam.id, input(t, { paidByMembershipId: t.sam, date: "2099-01-01" }));
    const [listed] = await listExpenses(t.groupId, sam.id);
    expect(listed).toMatchObject({ id, date: "2099-01-01" });
  });
});

describe("addExpenseSchema", () => {
  const valid = {
    amount: "60.00",
    description: "Lunch",
    paidByMembershipId: "00000000-0000-4000-8000-0000000000aa",
    date: "2026-12-01",
    participantMembershipIds: ["00000000-0000-4000-8000-0000000000aa"],
  };

  it("parses the amount into cents, trims the description and strips unknown keys", () => {
    expect(addExpenseSchema.parse({ ...valid, amount: "60.5", description: "  Lunch ", extra: 1 })).toEqual({
      ...valid,
      amount: 6050,
    });
  });

  it.each(["0", "0.00", "-5", "60.001", "abc", "10000000", "", " 5", "5 ", "\t5", 60])("rejects amount %j with the field message", (amount) => {
    const result = addExpenseSchema.safeParse({ ...valid, amount });
    expect(result.success).toBe(false);
    expect(result.error?.issues.find((i) => i.path[0] === "amount")?.message).toBe("Enter an amount above 0.00");
  });

  it.each([
    ["no participants", { participantMembershipIds: [] }, "participantMembershipIds"],
    ["duplicate participants", { participantMembershipIds: [valid.paidByMembershipId, valid.paidByMembershipId] }, "participantMembershipIds"],
    ["non-uuid participant", { participantMembershipIds: ["jo"] }, "participantMembershipIds.0"],
    ["empty description", { description: "  " }, "description"],
    ["81-char description", { description: "a".repeat(81) }, "description"],
    ["bad payer", { paidByMembershipId: "sam" }, "paidByMembershipId"],
    ["bad date", { date: "2026-02-30" }, "date"],
    ["non-ISO date", { date: "01/12/2026" }, "date"],
  ])("rejects %s", (_label, patch, field) => {
    const result = addExpenseSchema.safeParse({ ...valid, ...patch });
    expect(result.success).toBe(false);
    expect(result.error?.issues.some((i) => i.path.join(".") === field)).toBe(true);
  });
});
