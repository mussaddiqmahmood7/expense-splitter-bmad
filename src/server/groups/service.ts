import { desc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { groups, memberships } from "@/server/db/schema";
import { assertGroupZeroSum, insertActivity, requireMembership } from "@/server/write";
import type { CreateGroupInput } from "./schema";

export type GroupSummary = {
  id: string;
  name: string;
  emoji: string;
  coverColor: string;
  currency: string;
};

const groupColumns = {
  id: groups.id,
  name: groups.name,
  emoji: groups.emoji,
  coverColor: groups.coverColor,
  currency: groups.currency,
};

/**
 * Group creation has no prior membership to check, so it is its own
 * transaction: group + owner membership + `group.created` activity.
 */
export async function createGroup(actorId: string, input: CreateGroupInput): Promise<GroupSummary> {
  return db.transaction(async (tx) => {
    const [group] = await tx.insert(groups).values(input).returning(groupColumns);
    await tx.insert(memberships).values({ groupId: group.id, userId: actorId, role: "owner" });
    await insertActivity(tx, group.id, actorId, {
      type: "group.created",
      subjectId: group.id,
      payload: { name: group.name, currency: group.currency },
    });
    await assertGroupZeroSum(tx, group.id);
    return group;
  });
}

export async function listMyGroups(actorId: string): Promise<GroupSummary[]> {
  return db
    .select(groupColumns)
    .from(groups)
    .innerJoin(memberships, eq(memberships.groupId, groups.id))
    .where(eq(memberships.userId, actorId))
    .orderBy(desc(groups.createdAt));
}

export async function getGroupForMember(groupId: string, actorId: string): Promise<GroupSummary> {
  await requireMembership(groupId, actorId);
  const [group] = await db.select(groupColumns).from(groups).where(eq(groups.id, groupId));
  return group;
}
