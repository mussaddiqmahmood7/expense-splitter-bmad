import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { activityEntries, memberships } from "@/server/db/schema";
import { seed, SEED_USERS } from "@/server/db/seed";
import { AppError } from "@/server/errors";
import { createGroupSchema } from "./schema";
import { createGroup, getGroupForMember, listMyGroups } from "./service";

const [sam, priya] = SEED_USERS;
const valid = { name: "Team lunch", emoji: "🍜", coverColor: "#99f6e4", currency: "EUR" };

describe("groups service", () => {
  beforeAll(async () => {
    await seed();
  });

  it("createGroup makes the owner membership and a group.created activity", async () => {
    const group = await createGroup(sam.id, { ...valid, name: "Create test" });
    const members = await db.select().from(memberships).where(eq(memberships.groupId, group.id));
    expect(members).toHaveLength(1);
    expect(members[0]).toMatchObject({ userId: sam.id, role: "owner" });
    const activity = await db.select().from(activityEntries).where(eq(activityEntries.groupId, group.id));
    expect(activity).toHaveLength(1);
    expect(activity[0]).toMatchObject({ type: "group.created", actorId: sam.id, subjectId: group.id });
  });

  it("listMyGroups excludes groups the user is not in", async () => {
    const mine = await createGroup(sam.id, { ...valid, name: "Sam only" });
    const theirs = await createGroup(priya.id, { ...valid, name: "Priya only" });
    const ids = (await listMyGroups(sam.id)).map((g) => g.id);
    expect(ids).toContain(mine.id);
    expect(ids).not.toContain(theirs.id);
  });

  it("getGroupForMember returns the group to a member", async () => {
    const group = await createGroup(sam.id, { ...valid, name: "Open me" });
    await expect(getGroupForMember(group.id, sam.id)).resolves.toMatchObject({ name: "Open me", currency: "EUR" });
  });

  it("getGroupForMember throws NOT_FOUND for a non-member, a missing group and a bad id", async () => {
    const group = await createGroup(priya.id, { ...valid, name: "Private" });
    for (const id of [group.id, "00000000-0000-4000-8000-0000000000aa", "not-a-uuid"]) {
      const error = await getGroupForMember(id, sam.id).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(AppError);
      expect(error).toMatchObject({ code: "NOT_FOUND" });
    }
  });
});

describe("createGroupSchema", () => {
  it("accepts valid input and strips unknown keys", () => {
    const parsed = createGroupSchema.parse({ ...valid, name: "  Trip  ", extra: 1 });
    expect(parsed).toEqual({ ...valid, name: "Trip" });
  });

  it.each([
    ["empty name", { name: "   " }, "name"],
    ["61-char name", { name: "a".repeat(61) }, "name"],
    ["lowercase currency", { currency: "eur" }, "currency"],
    ["4-letter currency", { currency: "EURO" }, "currency"],
    ["bad colour", { coverColor: "teal" }, "coverColor"],
    ["empty emoji", { emoji: "" }, "emoji"],
  ])("rejects %s", (_label, patch, field) => {
    const result = createGroupSchema.safeParse({ ...valid, ...patch });
    expect(result.success).toBe(false);
    expect(result.error?.issues.some((i) => i.path[0] === field)).toBe(true);
  });

  it("accepts a 60-char name", () => {
    expect(createGroupSchema.safeParse({ ...valid, name: "a".repeat(60) }).success).toBe(true);
  });
});
