import { toCents, type Cents } from "../money/cents";

export type BalanceExpense = {
  id: string;
  paidByMembershipId: string;
  amountCents: Cents;
  deleted: boolean;
};

export type BalanceShare = {
  expenseId: string;
  membershipId: string;
  amountCents: Cents;
};

/**
 * Balances per membership (AD-4): paid on active expenses minus own shares on
 * active expenses. Positive means the member is owed. Soft-deleted expenses
 * and their shares are ignored. Settlements join this formula in epic-settle.
 */
export function computeBalances(
  expenses: readonly BalanceExpense[],
  shares: readonly BalanceShare[],
): Map<string, Cents> {
  const totals = new Map<string, number>();
  const add = (membershipId: string, cents: number) => {
    totals.set(membershipId, (totals.get(membershipId) ?? 0) + cents);
  };

  const active = new Set<string>();
  for (const expense of expenses) {
    if (expense.deleted) continue;
    active.add(expense.id);
    add(expense.paidByMembershipId, expense.amountCents);
  }
  for (const share of shares) {
    if (active.has(share.expenseId)) add(share.membershipId, -share.amountCents);
  }

  const balances = new Map<string, Cents>();
  for (const [membershipId, cents] of totals) balances.set(membershipId, toCents(cents));
  return balances;
}
