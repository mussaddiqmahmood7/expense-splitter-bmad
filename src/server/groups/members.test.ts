import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { activityEntries, memberships } from "@/server/db/schema";
import { seed, SEED_USERS } from "@/server/db/seed";
import { addMemberSchema } from "./members-schema";
import { addMember, listMembers } from "./members";
import { createGroup } from "./service";

const [sam, priya, alex, jo] = SEED_USERS;
const group = { name: "Members test", emoji: "🍜", coverColor: "#99f6e4", currency: "EUR" };

async function code(promise: Promise<unknown>): Promise<unknown> {
  const error = await promise.catch((e: unknown) => e);
  return error instanceof Error && "code" in error ? error.code : error;
}

async function addedCount(groupId: string): Promise<number> {
  const rows = await db.select().from(activityEntries).where(eq(activityEntries.groupId, groupId));
  return rows.filter((a) => a.type === "member.added").length;
}

describe("members service", () => {
  beforeAll(async () => {
    await seed();
  });

  it("owner adds Priya: member role and a member.added activity", async () => {
    const g = await createGroup(sam.id, group);
    const added = await addMember(g.id, sam.id, { email: priya.email });
    expect(added).toMatchObject({ name: "Priya", role: "member" });
    const rows = await db.select().from(memberships).where(eq(memberships.groupId, g.id));
    expect(rows.find((r) => r.userId === priya.id)?.role).toBe("member");
    const activity = (await db.select().from(activityEntries).where(eq(activityEntries.groupId, g.id))).filter(
      (a) => a.type === "member.added",
    );
    expect(activity).toHaveLength(1);
    expect(activity[0]).toMatchObject({
      actorId: sam.id,
      subjectId: added.id,
      payload: { userId: priya.id, email: priya.email },
    });
  });

  it("lists owner first, then by join order", async () => {
    const g = await createGroup(priya.id, group);
    await addMember(g.id, priya.id, { email: alex.email });
    await addMember(g.id, priya.id, { email: sam.email });
    const members = await listMembers(g.id, alex.id);
    expect(members.map((m) => [m.name, m.role])).toEqual([
      ["Priya", "owner"],
      ["Alex", "member"],
      ["Sam", "member"],
    ]);
  });

  it("a non-owner member cannot add (FORBIDDEN) and nothing changes", async () => {
    const g = await createGroup(sam.id, group);
    await addMember(g.id, sam.id, { email: priya.email });
    const before = await addedCount(g.id);
    expect(await code(addMember(g.id, priya.id, { email: alex.email }))).toBe("FORBIDDEN");
    expect(await addedCount(g.id)).toBe(before);
    expect(await listMembers(g.id, sam.id)).toHaveLength(2);
  });

  it("adding an existing member is ALREADY_MEMBER with the person's name", async () => {
    const g = await createGroup(sam.id, group);
    await addMember(g.id, sam.id, { email: priya.email });
    const before = await addedCount(g.id);
    const error = await addMember(g.id, sam.id, { email: priya.email }).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "ALREADY_MEMBER", message: "Priya is already in this group" });
    expect(await addedCount(g.id)).toBe(before);
    expect(await listMembers(g.id, sam.id)).toHaveLength(2);
  });

  it("an unknown email is VALIDATION_FAILED with a field message and writes no activity", async () => {
    const g = await createGroup(sam.id, group);
    const error = await addMember(g.id, sam.id, { email: "nobody@example.com" }).catch((e: unknown) => e);
    expect(error).toMatchObject({
      code: "VALIDATION_FAILED",
      fields: { email: "No one with that email has an account yet" },
    });
    const added = (await db.select().from(activityEntries).where(eq(activityEntries.groupId, g.id))).filter(
      (a) => a.type === "member.added",
    );
    expect(added).toHaveLength(0);
  });

  it("non-members get NOT_FOUND on list and add", async () => {
    const g = await createGroup(sam.id, group);
    expect(await code(listMembers(g.id, jo.id))).toBe("NOT_FOUND");
    expect(await code(addMember(g.id, jo.id, { email: jo.email }))).toBe("NOT_FOUND");
  });
});

describe("addMemberSchema", () => {
  it("trims and lowercases", () => {
    expect(addMemberSchema.parse({ email: "  Priya@Example.COM " })).toEqual({ email: "priya@example.com" });
  });

  it.each([{ email: "" }, { email: "nope" }, {}])("rejects %j", (input) => {
    expect(addMemberSchema.safeParse(input).success).toBe(false);
  });
});
