import { desc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { expenses, groups, memberships } from "@/server/db/schema";
import { AppError } from "@/server/errors";
import { assertGroupZeroSum, insertActivity, requireMembership, withGroupWrite } from "@/server/write";
import type { CreateGroupInput, UpdateGroupCurrencyInput } from "./schema";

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

/**
 * Changes the group currency while the group has no expenses. From the first
 * expense on (deleted or not) the currency is fixed: 409 CURRENCY_LOCKED (INV-7).
 * The group row is locked so an expense being added at the same time is seen.
 */
export async function updateGroupCurrency(
  groupId: string,
  actorId: string,
  input: UpdateGroupCurrencyInput,
): Promise<GroupSummary> {
  const { group } = await withGroupWrite(
    {
      groupId,
      actorId,
      activity: ({ group, from }: { group: GroupSummary; from: string }) => ({
        type: "group.currency_changed",
        subjectId: group.id,
        payload: { from, to: group.currency },
      }),
    },
    async (tx) => {
      const [current] = await tx
        .select({ currency: groups.currency })
        .from(groups)
        .where(eq(groups.id, groupId))
        .for("update");
      const [anyExpense] = await tx
        .select({ id: expenses.id })
        .from(expenses)
        .where(eq(expenses.groupId, groupId))
        .limit(1);
      if (anyExpense) {
        throw new AppError("CURRENCY_LOCKED", "The currency can't change once the group has an expense.");
      }
      const [group] = await tx
        .update(groups)
        .set({ currency: input.currency })
        .where(eq(groups.id, groupId))
        .returning(groupColumns);
      return { group, from: current.currency };
    },
  );
  return group;
}
