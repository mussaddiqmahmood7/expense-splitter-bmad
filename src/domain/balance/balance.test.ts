import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MAX_AMOUNT_CENTS, splitEqually, sumCents, toCents } from "../money";
import { computeBalances, type BalanceExpense, type BalanceShare } from "./balance";

const c = toCents;

describe("computeBalances", () => {
  it("payer is owed the others' shares (AD-4)", () => {
    const balances = computeBalances(
      [{ id: "e1", paidByMembershipId: "sam", amountCents: c(6000), deleted: false }],
      [
        { expenseId: "e1", membershipId: "sam", amountCents: c(2000) },
        { expenseId: "e1", membershipId: "priya", amountCents: c(2000) },
        { expenseId: "e1", membershipId: "alex", amountCents: c(2000) },
      ],
    );
    expect(Object.fromEntries(balances)).toEqual({ sam: 4000, priya: -2000, alex: -2000 });
  });

  it("ignores deleted expenses and their shares", () => {
    const balances = computeBalances(
      [
        { id: "e1", paidByMembershipId: "sam", amountCents: c(6000), deleted: false },
        { id: "e2", paidByMembershipId: "priya", amountCents: c(900), deleted: true },
      ],
      [
        { expenseId: "e1", membershipId: "sam", amountCents: c(3000) },
        { expenseId: "e1", membershipId: "priya", amountCents: c(3000) },
        { expenseId: "e2", membershipId: "sam", amountCents: c(450) },
        { expenseId: "e2", membershipId: "priya", amountCents: c(450) },
      ],
    );
    expect(Object.fromEntries(balances)).toEqual({ sam: 3000, priya: -3000 });
  });

  it("does not sum to zero when a share row is wrong", () => {
    const balances = computeBalances(
      [{ id: "e1", paidByMembershipId: "sam", amountCents: c(1000), deleted: false }],
      [{ expenseId: "e1", membershipId: "sam", amountCents: c(999) }],
    );
    expect(sumCents(balances.values())).toBe(1);
  });

  it("property: equal splits always leave the group at zero", () => {
    const members = ["m1", "m2", "m3", "m4", "m5"];
    const expense = fc.record({
      amount: fc.integer({ min: 1, max: MAX_AMOUNT_CENTS }),
      payer: fc.constantFrom(...members),
      participants: fc.subarray(members, { minLength: 1 }),
      deleted: fc.boolean(),
    });
    fc.assert(
      fc.property(fc.array(expense, { maxLength: 20 }), (list) => {
        const expenses: BalanceExpense[] = [];
        const shares: BalanceShare[] = [];
        list.forEach((e, i) => {
          const id = `e${i}`;
          expenses.push({ id, paidByMembershipId: e.payer, amountCents: c(e.amount), deleted: e.deleted });
          for (const [membershipId, amountCents] of splitEqually(c(e.amount), e.participants)) {
            shares.push({ expenseId: id, membershipId, amountCents });
          }
        });
        expect(sumCents(computeBalances(expenses, shares).values())).toBe(0);
      }),
    );
  });
});
