import { and, eq } from "drizzle-orm";
import { computeBalances } from "@/domain/balance";
import { sumCents, toCents } from "@/domain/money";
import { db, type Db } from "@/server/db/client";
import { activityEntries, expenses, expenseShares, memberships } from "@/server/db/schema";
import { AppError, notFound } from "@/server/errors";

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type Executor = Db | Tx;

export type ActivityInput = {
  type: string;
  subjectId?: string;
  payload?: Record<string, unknown>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/**
 * Membership guard (AD-6). Non-members, unknown groups and malformed ids all
 * get the same NOT_FOUND so group ids cannot be probed.
 */
export async function requireMembership(
  groupId: string,
  actorId: string,
  executor: Executor = db,
): Promise<{ id: string; role: "owner" | "member" }> {
  if (!UUID.test(groupId)) throw notFound("Group not found.");
  const [row] = await executor
    .select({ id: memberships.id, role: memberships.role })
    .from(memberships)
    .where(and(eq(memberships.groupId, groupId), eq(memberships.userId, actorId)));
  if (!row) throw notFound("Group not found.");
  return row;
}

export async function insertActivity(
  tx: Tx,
  groupId: string,
  actorId: string,
  activity: ActivityInput,
): Promise<void> {
  await tx.insert(activityEntries).values({
    groupId,
    actorId,
    type: activity.type,
    subjectId: activity.subjectId,
    payload: activity.payload ?? {},
  });
}

/**
 * Zero-sum check (AD-5, INV-1). Loads every expense and share of the group
 * inside `tx`, computes balances (AD-4) and throws ZERO_SUM_VIOLATION if they
 * do not sum to 0, which rolls the transaction back.
 */
export async function assertGroupZeroSum(tx: Tx, groupId: string): Promise<void> {
  const expenseRows = await tx
    .select({
      id: expenses.id,
      paidByMembershipId: expenses.paidByMembershipId,
      amountCents: expenses.amountCents,
      deletedAt: expenses.deletedAt,
    })
    .from(expenses)
    .where(eq(expenses.groupId, groupId));
  if (expenseRows.length === 0) return;

  const shareRows = await tx
    .select({
      expenseId: expenseShares.expenseId,
      membershipId: expenseShares.membershipId,
      amountCents: expenseShares.amountCents,
    })
    .from(expenseShares)
    .innerJoin(expenses, eq(expenses.id, expenseShares.expenseId))
    .where(eq(expenses.groupId, groupId));

  const balances = computeBalances(
    expenseRows.map((e) => ({
      id: e.id,
      paidByMembershipId: e.paidByMembershipId,
      amountCents: toCents(e.amountCents),
      deleted: e.deletedAt !== null,
    })),
    shareRows.map((s) => ({ ...s, amountCents: toCents(s.amountCents) })),
  );
  const total = sumCents(balances.values());
  if (total !== 0) {
    throw new AppError("ZERO_SUM_VIOLATION", "The group's balances would not add up, so nothing was saved.");
  }
}

/**
 * The one guarded write path for existing groups (AD-5): in a single
 * transaction check membership, run `fn`, log the activity, check zero-sum.
 * Creating a group has no prior membership, so it has its own path in
 * groups/service.ts; this guard is never relaxed. `activity` may be a function
 * of the result when the entry needs ids created by `fn`.
 */
export async function withGroupWrite<T>(
  opts: { groupId: string; actorId: string; activity: ActivityInput | ((result: T) => ActivityInput) },
  fn: (tx: Tx) => Promise<T>,
): Promise<T> {
  const { groupId, actorId, activity } = opts;
  return db.transaction(async (tx) => {
    await requireMembership(groupId, actorId, tx);
    const result = await fn(tx);
    await insertActivity(tx, groupId, actorId, typeof activity === "function" ? activity(result) : activity);
    await assertGroupZeroSum(tx, groupId);
    return result;
  });
}

