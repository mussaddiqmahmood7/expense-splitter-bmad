import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { computeBalances } from "@/domain/balance";
import { toCents } from "@/domain/money";
import { db } from "@/server/db/client";
import { activityEntries, expenses, expenseShares } from "@/server/db/schema";
import { seed, SEED_USERS } from "@/server/db/seed";
import { addMember, listMembers } from "@/server/groups/members";
import { createGroup } from "@/server/groups/service";
import { deleteExpenseSchema, editExpenseSchema, addExpenseSchema, type AddExpenseBody, type EditExpenseBody } from "./schema";
import { addExpense, deleteExpense, getExpense, listExpenses, updateExpense } from "./service";

const [sam, priya, alex, jo] = SEED_USERS;

async function code(promise: Promise<unknown>): Promise<unknown> {
  const error = await promise.catch((e: unknown) => e);
  return error instanceof Error && "code" in error ? error.code : error;
}

async function teamLunch() {
  const group = await createGroup(sam.id, { name: "Edit lunch", emoji: "🍜", coverColor: "#99f6e4", currency: "EUR" });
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

/** "Lunch 60.00" paid by Sam, split three ways, at version 1. */
async function lunch(t: Lunch) {
  const body: AddExpenseBody = {
    amount: "60.00",
    description: "Lunch",
    date: "2026-12-01",
    paidByMembershipId: t.sam,
    participantMembershipIds: [t.sam, t.priya, t.alex],
  };
  return addExpense(t.groupId, sam.id, addExpenseSchema.parse(body));
}

function edit(t: Lunch, version: number, patch: Partial<EditExpenseBody> = {}) {
  return editExpenseSchema.parse({
    amount: "75.00",
    description: "Lunch",
    date: "2026-12-01",
    paidByMembershipId: t.sam,
    participantMembershipIds: [t.sam, t.priya, t.alex],
    version,
    ...patch,
  });
}

async function sharesOf(expenseId: string) {
  return db
    .select({ membershipId: expenseShares.membershipId, amountCents: expenseShares.amountCents })
    .from(expenseShares)
    .where(eq(expenseShares.expenseId, expenseId));
}

async function activityOf(groupId: string, type: string) {
  const rows = await db.select().from(activityEntries).where(eq(activityEntries.groupId, groupId));
  return rows.filter((r) => r.type === type);
}

async function row(expenseId: string) {
  const [found] = await db.select().from(expenses).where(eq(expenses.id, expenseId));
  return found;
}

describe("edit and delete expenses (story 3.3)", () => {
  beforeAll(async () => {
    await seed();
  });

  it("editing Lunch 60.00 to 75.00 gives 25.00 each, version 2 and an expense.updated entry", async () => {
    const t = await teamLunch();
    const { id } = await lunch(t);
    expect((await row(id)).version).toBe(1);

    const result = await updateExpense(t.groupId, sam.id, id, edit(t, 1));

    expect(result).toEqual({ id, version: 2 });
    const stored = await row(id);
    expect(stored.version).toBe(2);
    expect(stored.amountCents).toBe(7500);
    expect((await sharesOf(id)).map((s) => s.amountCents)).toEqual([2500, 2500, 2500]);
    const updated = await activityOf(t.groupId, "expense.updated");
    expect(updated).toHaveLength(1);
    expect(updated[0]).toMatchObject({
      actorId: sam.id,
      subjectId: id,
      payload: { version: 2, before: { amountCents: 6000 }, after: { amountCents: 7500 } },
    });
  });

  it("keeps the same participants when the edit sends the same ones, and re-splits remainders deterministically", async () => {
    const t = await teamLunch();
    const { id } = await lunch(t);
    await updateExpense(t.groupId, sam.id, id, edit(t, 1, { amount: "100.00" }));
    const shares = await sharesOf(id);
    expect(shares.map((s) => s.amountCents).sort()).toEqual([3333, 3333, 3334]);
    expect(shares.find((s) => s.amountCents === 3334)?.membershipId).toBe(t.sam);
  });

  it("changing the participants replaces the shares and still sums to the amount", async () => {
    const t = await teamLunch();
    const { id } = await lunch(t);
    await updateExpense(t.groupId, sam.id, id, edit(t, 1, { participantMembershipIds: [t.sam, t.priya] }));
    const shares = await sharesOf(id);
    expect(shares).toHaveLength(2);
    expect(shares.every((s) => s.amountCents === 3750)).toBe(true);
    expect(shares.some((s) => s.membershipId === t.alex)).toBe(false);
  });

  it("a stale edit is refused with VERSION_CONFLICT carrying the current record, and nothing is overwritten", async () => {
    const t = await teamLunch();
    const { id } = await lunch(t);
    // Priya saved first (version 1 -> 2) ...
    await updateExpense(t.groupId, priya.id, id, edit(t, 1, { amount: "90.00", description: "Lunch and drinks" }));
    // ... Sam still holds version 1.
    const error = await updateExpense(t.groupId, sam.id, id, edit(t, 1, { amount: "75.00" })).catch((e: unknown) => e);

    expect(error).toMatchObject({
      code: "VERSION_CONFLICT",
      current: { id, version: 2, description: "Lunch and drinks", amountCents: 9000, deleted: false },
    });
    const stored = await row(id);
    expect(stored).toMatchObject({ version: 2, amountCents: 9000, description: "Lunch and drinks" });
    expect((await sharesOf(id)).map((s) => s.amountCents)).toEqual([3000, 3000, 3000]);
    expect(await activityOf(t.groupId, "expense.updated")).toHaveLength(1);
  });

  it("two edits at the same version: exactly one wins", async () => {
    const t = await teamLunch();
    const { id } = await lunch(t);
    const results = await Promise.allSettled([
      updateExpense(t.groupId, sam.id, id, edit(t, 1, { amount: "70.00" })),
      updateExpense(t.groupId, priya.id, id, edit(t, 1, { amount: "80.00" })),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(rejected).toHaveLength(1);
    expect(rejected[0]?.reason).toMatchObject({ code: "VERSION_CONFLICT" });
    expect((await row(id)).version).toBe(2);
  });

  it("soft delete keeps the row and shares, bumps the version and writes expense.deleted", async () => {
    const t = await teamLunch();
    const { id } = await lunch(t);

    expect(await deleteExpense(t.groupId, sam.id, id, deleteExpenseSchema.parse({ version: 1 }))).toEqual({ id, version: 2 });

    const stored = await row(id);
    expect(stored.deletedAt).not.toBeNull();
    expect(stored.version).toBe(2);
    expect(await sharesOf(id)).toHaveLength(3);
    const deleted = await activityOf(t.groupId, "expense.deleted");
    expect(deleted).toHaveLength(1);
    expect(deleted[0]).toMatchObject({ subjectId: id, actorId: sam.id, payload: { amountCents: 6000, description: "Lunch" } });
    // Still listed, marked deleted.
    const listed = await listExpenses(t.groupId, sam.id);
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ id, deleted: true, version: 2 });
  });

  it("a deleted expense no longer counts toward balances, but live ones still do", async () => {
    const t = await teamLunch();
    const gone = await lunch(t);
    const kept = await lunch(t);
    const balancesOf = async () => {
      const all = await db.select().from(expenses).where(eq(expenses.groupId, t.groupId));
      const shares = await db
        .select()
        .from(expenseShares)
        .innerJoin(expenses, eq(expenses.id, expenseShares.expenseId))
        .where(eq(expenses.groupId, t.groupId));
      return computeBalances(
        all.map((e) => ({ id: e.id, paidByMembershipId: e.paidByMembershipId, amountCents: toCents(e.amountCents), deleted: e.deletedAt !== null })),
        shares.map((s) => ({ expenseId: s.expense_shares.expenseId, membershipId: s.expense_shares.membershipId, amountCents: toCents(s.expense_shares.amountCents) })),
      );
    };
    expect((await balancesOf()).get(t.sam)).toBe(8000);

    await deleteExpense(t.groupId, sam.id, gone.id, { version: 1 });
    expect((await balancesOf()).get(t.sam)).toBe(4000);
    expect((await balancesOf()).get(t.priya)).toBe(-2000);
    expect((await row(kept.id)).deletedAt).toBeNull();
  });

  it("a deleted expense cannot be edited or deleted again, even with the right or a stale version", async () => {
    const t = await teamLunch();
    const { id } = await lunch(t);
    await deleteExpense(t.groupId, sam.id, id, { version: 1 });

    expect(await code(updateExpense(t.groupId, priya.id, id, edit(t, 2)))).toBe("EXPENSE_DELETED");
    expect(await code(updateExpense(t.groupId, priya.id, id, edit(t, 1)))).toBe("EXPENSE_DELETED");
    expect(await code(deleteExpense(t.groupId, priya.id, id, { version: 2 }))).toBe("EXPENSE_DELETED");
    expect(await row(id)).toMatchObject({ version: 2, amountCents: 6000 });
    expect(await activityOf(t.groupId, "expense.updated")).toHaveLength(0);
    expect(await activityOf(t.groupId, "expense.deleted")).toHaveLength(1);
  });

  it("a stale delete is refused with VERSION_CONFLICT and the expense stays", async () => {
    const t = await teamLunch();
    const { id } = await lunch(t);
    await updateExpense(t.groupId, priya.id, id, edit(t, 1));
    expect(await code(deleteExpense(t.groupId, sam.id, id, { version: 1 }))).toBe("VERSION_CONFLICT");
    expect((await row(id)).deletedAt).toBeNull();
    expect(await activityOf(t.groupId, "expense.deleted")).toHaveLength(0);
  });

  it("non-members, other groups' expenses and malformed ids are NOT_FOUND and change nothing", async () => {
    const t = await teamLunch();
    const other = await teamLunch();
    const { id } = await lunch(t);
    expect(await code(updateExpense(t.groupId, jo.id, id, edit(t, 1)))).toBe("NOT_FOUND");
    expect(await code(deleteExpense(t.groupId, jo.id, id, { version: 1 }))).toBe("NOT_FOUND");
    expect(await code(updateExpense(other.groupId, sam.id, id, edit(other, 1)))).toBe("NOT_FOUND");
    expect(await code(deleteExpense(t.groupId, sam.id, "not-a-uuid", { version: 1 }))).toBe("NOT_FOUND");
    expect(await code(getExpense(t.groupId, jo.id, id))).toBe("NOT_FOUND");
    expect(await row(id)).toMatchObject({ version: 1, amountCents: 6000 });
  });

  it("an edit naming a payer or participant outside the group is refused and rolls back", async () => {
    const t = await teamLunch();
    const other = await teamLunch();
    const { id } = await lunch(t);
    expect(await code(updateExpense(t.groupId, sam.id, id, edit(t, 1, { paidByMembershipId: other.sam })))).toBe("VALIDATION_FAILED");
    expect(await code(updateExpense(t.groupId, sam.id, id, edit(t, 1, { participantMembershipIds: [other.sam] })))).toBe("VALIDATION_FAILED");
    expect(await row(id)).toMatchObject({ version: 1, amountCents: 6000 });
    expect(await sharesOf(id)).toHaveLength(3);
  });

  it("getExpense returns a deleted expense too, with its version", async () => {
    const t = await teamLunch();
    const { id } = await lunch(t);
    await deleteExpense(t.groupId, sam.id, id, { version: 1 });
    expect(await getExpense(t.groupId, alex.id, id)).toMatchObject({ id, deleted: true, version: 2 });
  });
});

describe("editExpenseSchema and deleteExpenseSchema", () => {
  const valid = {
    amount: "60.00",
    description: "Lunch",
    paidByMembershipId: "00000000-0000-4000-8000-0000000000aa",
    date: "2026-12-01",
    participantMembershipIds: ["00000000-0000-4000-8000-0000000000aa"],
    version: 1,
  };

  it("needs a whole-number version of at least 1", () => {
    expect(editExpenseSchema.safeParse(valid).success).toBe(true);
    for (const version of [undefined, 0, -1, 1.5, "1"]) {
      const result = editExpenseSchema.safeParse({ ...valid, version });
      expect(result.success).toBe(false);
      expect(result.error?.issues.some((i) => i.path[0] === "version")).toBe(true);
    }
    expect(deleteExpenseSchema.safeParse({}).success).toBe(false);
    expect(deleteExpenseSchema.parse({ version: 3, extra: 1 })).toEqual({ version: 3 });
  });
});
