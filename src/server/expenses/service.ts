import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { splitEqually, toCents, type Cents } from "@/domain/money";
import { db } from "@/server/db/client";
import { expenses, expenseShares, groups, memberships, users } from "@/server/db/schema";
import { AppError, notFound } from "@/server/errors";
import { isUuid, requireMembership, withGroupWrite, type Executor, type Tx } from "@/server/write";
import type { AddExpenseInput, DeleteExpenseInput, EditExpenseInput } from "./schema";

export type ExpenseShare = { membershipId: string; name: string; amountCents: Cents };

export type Expense = {
  id: string;
  /** Optimistic version (AD-8): sent back with every edit and delete. */
  version: number;
  description: string;
  amountCents: Cents;
  date: string;
  paidByMembershipId: string;
  payerName: string;
  deleted: boolean;
  participantCount: number;
  /** Names of members who were in the group when this was logged but have no share. */
  leftOut: string[];
  /** In split order: membership createdAt, then id (AD-2). */
  shares: ExpenseShare[];
};

/** The order remainder cents are handed out in (AD-2). */
const splitOrder = [asc(memberships.createdAt), asc(memberships.id)];

/**
 * Checks the payer and participants belong to the group and returns the
 * participants in split order. The server orders them itself (AD-2).
 */
async function resolveParticipants(
  tx: Tx,
  groupId: string,
  input: { paidByMembershipId: string; participantMembershipIds: string[] },
): Promise<string[]> {
  const members = await tx
    .select({ id: memberships.id })
    .from(memberships)
    .where(eq(memberships.groupId, groupId))
    .orderBy(...splitOrder);
  const memberIds = members.map((m) => m.id);
  if (!memberIds.includes(input.paidByMembershipId)) {
    throw new AppError("VALIDATION_FAILED", "Check the highlighted fields and try again.", {
      paidByMembershipId: "Choose someone in this group",
    });
  }
  const picked = new Set(input.participantMembershipIds);
  if (input.participantMembershipIds.some((id) => !memberIds.includes(id))) {
    throw new AppError("VALIDATION_FAILED", "Check the highlighted fields and try again.", {
      participantMembershipIds: "Choose people in this group",
    });
  }
  return memberIds.filter((id) => picked.has(id));
}

/**
 * Logs an expense split equally across the chosen participants (stories 3.1, 3.2).
 * The server orders them itself (AD-2); the client's order is never trusted.
 * Runs in `withGroupWrite`, so the expense, its share rows (AD-3) and the
 * `expense.created` activity commit together and only if the group still
 * sums to zero (AD-5).
 */
export async function addExpense(groupId: string, actorId: string, input: AddExpenseInput): Promise<{ id: string }> {
  return withGroupWrite(
    {
      groupId,
      actorId,
      activity: (created: { id: string }) => ({
        type: "expense.created",
        subjectId: created.id,
        payload: { amountCents: input.amount, description: input.description },
      }),
    },
    async (tx) => {
      // Share lock on the group: a concurrent currency change waits for this
      // expense and then sees it (INV-7).
      await tx.select({ id: groups.id }).from(groups).where(eq(groups.id, groupId)).for("share");

      const participantIds = await resolveParticipants(tx, groupId, input);

      const [expense] = await tx
        .insert(expenses)
        .values({
          groupId,
          paidByMembershipId: input.paidByMembershipId,
          description: input.description,
          amountCents: input.amount,
          date: input.date,
          createdBy: actorId,
        })
        .returning({ id: expenses.id });

      const shares = splitEqually(input.amount, participantIds);
      await tx
        .insert(expenseShares)
        .values([...shares].map(([membershipId, amountCents]) => ({ expenseId: expense.id, membershipId, amountCents })));

      return expense;
    },
  );
}

/**
 * Locks the expense row and applies the story's two refusals: a deleted
 * expense cannot change (EXPENSE_DELETED) and a stale version never overwrites
 * (VERSION_CONFLICT, carrying the current record, AD-8). The deleted check
 * comes first so a stale editor of a deleted expense hears that it is gone.
 */
async function lockForWrite(tx: Tx, groupId: string, expenseId: string, version: number) {
  if (!isUuid(expenseId)) throw notFound("Expense not found.");
  const [row] = await tx
    .select({
      version: expenses.version,
      deletedAt: expenses.deletedAt,
      description: expenses.description,
      amountCents: expenses.amountCents,
    })
    .from(expenses)
    .where(and(eq(expenses.id, expenseId), eq(expenses.groupId, groupId)))
    .for("update");
  if (!row) throw notFound("Expense not found.");
  if (row.deletedAt !== null) {
    throw new AppError("EXPENSE_DELETED", "This expense was deleted, so it can no longer be changed.");
  }
  if (row.version !== version) {
    const [current] = await loadExpenses(tx, groupId, expenseId);
    throw new AppError(
      "VERSION_CONFLICT",
      "Someone else changed this expense first. Nothing was overwritten.",
      undefined,
      current,
    );
  }
  return row;
}

/**
 * Edits an expense (story 3.3): same fields as an add, re-split with the same
 * `splitEqually`, version +1 and an `expense.updated` entry, all in
 * `withGroupWrite`. Share rows are replaced; the expense row is never deleted.
 */
export async function updateExpense(
  groupId: string,
  actorId: string,
  expenseId: string,
  input: EditExpenseInput,
): Promise<{ id: string; version: number }> {
  return withGroupWrite(
    {
      groupId,
      actorId,
      activity: (updated: { id: string; version: number; before: { amountCents: number; description: string } }) => ({
        type: "expense.updated",
        subjectId: updated.id,
        payload: {
          version: updated.version,
          before: updated.before,
          after: { amountCents: input.amount, description: input.description },
        },
      }),
    },
    async (tx) => {
      const before = await lockForWrite(tx, groupId, expenseId, input.version);
      const participantIds = await resolveParticipants(tx, groupId, input);

      const version = before.version + 1;
      await tx
        .update(expenses)
        .set({
          paidByMembershipId: input.paidByMembershipId,
          description: input.description,
          amountCents: input.amount,
          date: input.date,
          version,
        })
        .where(eq(expenses.id, expenseId));

      await tx.delete(expenseShares).where(eq(expenseShares.expenseId, expenseId));
      const shares = splitEqually(input.amount, participantIds);
      await tx
        .insert(expenseShares)
        .values([...shares].map(([membershipId, amountCents]) => ({ expenseId, membershipId, amountCents })));

      return { id: expenseId, version, before: { amountCents: before.amountCents, description: before.description } };
    },
  ).then(({ id, version }) => ({ id, version }));
}

/**
 * Soft delete (AD-7, INV-4): sets `deleted_at` and bumps the version; the row
 * and its shares stay, and balance inputs skip it. Writes `expense.deleted`.
 */
export async function deleteExpense(
  groupId: string,
  actorId: string,
  expenseId: string,
  input: DeleteExpenseInput,
): Promise<{ id: string; version: number }> {
  return withGroupWrite(
    {
      groupId,
      actorId,
      activity: (deleted: { id: string; version: number; amountCents: number; description: string }) => ({
        type: "expense.deleted",
        subjectId: deleted.id,
        payload: { version: deleted.version, amountCents: deleted.amountCents, description: deleted.description },
      }),
    },
    async (tx) => {
      const row = await lockForWrite(tx, groupId, expenseId, input.version);
      const version = row.version + 1;
      await tx
        .update(expenses)
        .set({ deletedAt: sql`now()`, version })
        .where(eq(expenses.id, expenseId));
      return { id: expenseId, version, amountCents: row.amountCents, description: row.description };
    },
  ).then(({ id, version }) => ({ id, version }));
}

/** Expenses of a group, newest date first, each with its shares for the working line. Guarded by AD-6. */
export async function listExpenses(groupId: string, actorId: string): Promise<Expense[]> {
  await requireMembership(groupId, actorId);
  return loadExpenses(db, groupId);
}

/** One expense of the group, deleted or not. Guarded by AD-6; unknown ids are NOT_FOUND. */
export async function getExpense(groupId: string, actorId: string, expenseId: string): Promise<Expense> {
  await requireMembership(groupId, actorId);
  if (!isUuid(expenseId)) throw notFound("Expense not found.");
  const [expense] = await loadExpenses(db, groupId, expenseId);
  if (!expense) throw notFound("Expense not found.");
  return expense;
}

/** Shared by the list, the single read and the conflict response, so all three show the same shape. */
async function loadExpenses(executor: Executor, groupId: string, onlyId?: string): Promise<Expense[]> {
  const rows = await executor
    .select({
      id: expenses.id,
      version: expenses.version,
      description: expenses.description,
      amountCents: expenses.amountCents,
      date: expenses.date,
      paidByMembershipId: expenses.paidByMembershipId,
      payerName: users.name,
      deletedAt: expenses.deletedAt,
      createdAt: expenses.createdAt,
    })
    .from(expenses)
    .innerJoin(memberships, eq(memberships.id, expenses.paidByMembershipId))
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(onlyId ? and(eq(expenses.groupId, groupId), eq(expenses.id, onlyId)) : eq(expenses.groupId, groupId))
    .orderBy(desc(expenses.date), desc(expenses.createdAt), desc(expenses.id));
  if (rows.length === 0) return [];

  const shareRows = await executor
    .select({
      expenseId: expenseShares.expenseId,
      membershipId: expenseShares.membershipId,
      name: users.name,
      amountCents: expenseShares.amountCents,
    })
    .from(expenseShares)
    .innerJoin(memberships, eq(memberships.id, expenseShares.membershipId))
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(inArray(expenseShares.expenseId, rows.map((r) => r.id)))
    .orderBy(...splitOrder);

  const everyone = await executor
    .select({ id: memberships.id, name: users.name, joinedAt: memberships.createdAt })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.groupId, groupId))
    .orderBy(...splitOrder);

  const sharesByExpense = new Map<string, ExpenseShare[]>();
  for (const { expenseId, membershipId, name, amountCents } of shareRows) {
    const list = sharesByExpense.get(expenseId) ?? [];
    list.push({ membershipId, name, amountCents: toCents(amountCents) });
    sharesByExpense.set(expenseId, list);
  }

  return rows.map(({ deletedAt, amountCents, createdAt, ...row }) => {
    const shares = sharesByExpense.get(row.id) ?? [];
    const withShare = new Set(shares.map((s) => s.membershipId));
    // Only people already in the group when it was logged can have been left out.
    const leftOut = everyone.filter((m) => m.joinedAt <= createdAt && !withShare.has(m.id)).map((m) => m.name);
    return {
      leftOut,
      ...row,
      amountCents: toCents(amountCents),
      deleted: deletedAt !== null,
      participantCount: shares.length,
      shares,
    };
  });
}
