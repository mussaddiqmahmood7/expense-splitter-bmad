import { asc, desc, eq, inArray } from "drizzle-orm";
import { splitEqually, toCents, type Cents } from "@/domain/money";
import { db } from "@/server/db/client";
import { expenses, expenseShares, groups, memberships, users } from "@/server/db/schema";
import { AppError } from "@/server/errors";
import { requireMembership, withGroupWrite } from "@/server/write";
import type { AddExpenseInput } from "./schema";

export type ExpenseShare = { membershipId: string; name: string; amountCents: Cents };

export type Expense = {
  id: string;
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
      const participantIds = memberIds.filter((id) => picked.has(id));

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

/** Expenses of a group, newest date first, each with its shares for the working line. Guarded by AD-6. */
export async function listExpenses(groupId: string, actorId: string): Promise<Expense[]> {
  await requireMembership(groupId, actorId);

  const rows = await db
    .select({
      id: expenses.id,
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
    .where(eq(expenses.groupId, groupId))
    .orderBy(desc(expenses.date), desc(expenses.createdAt), desc(expenses.id));
  if (rows.length === 0) return [];

  const shareRows = await db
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

  const everyone = await db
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
