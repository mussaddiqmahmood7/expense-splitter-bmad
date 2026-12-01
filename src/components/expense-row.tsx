import { formatCents, workingLine } from "@/domain/money";
import { leftOutLabel } from "@/domain/expenses";
import { PlannedChip } from "@/components/planned-chip";
import { ExpenseActions } from "@/components/expense-actions";
import type { Expense } from "@/server/expenses/service";

/** Screen readers hear the arithmetic as words (EXPERIENCE.md accessibility floor). */
function spoken(line: string): string {
  return line.replace(" ÷ ", " divided by ").replace(" = ", " equals ").replaceAll("+", "plus ");
}

/** Money row (DESIGN.md): "Lunch · Sam paid" with the amount right-aligned, and the working line below. */
export function ExpenseRow({ expense, symbol, groupId }: { expense: Expense; symbol: string; groupId: string }) {
  const left = leftOutLabel(expense.leftOut);
  const line = workingLine(expense.amountCents, expense.shares);
  const amount = `${symbol} ${formatCents(expense.amountCents)}`;
  // Soft-deleted rows stay in the list, struck through (AD-7, INV-4). The word "Deleted" carries the meaning, not the strike.
  const struck = expense.deleted ? "line-through opacity-70" : "";
  return (
    <li className="rounded-md bg-muted px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className={`min-w-0 truncate ${struck}`}>
          {expense.description} · {expense.payerName} paid
        </span>
        {expense.deleted ? (
          <span className="shrink-0 rounded-full bg-background px-2 py-0.5 text-[12px] font-medium text-muted-foreground">
            Deleted
          </span>
        ) : (
          <PlannedChip date={expense.date} />
        )}
        <span className={`money shrink-0 text-[15px] font-semibold ${struck}`}>{amount}</span>
      </div>
      <p
        className={`money mt-0.5 text-[12px] text-muted-foreground ${struck}`}
        aria-label={spoken(left ? `${line} · ${left}` : line)}
      >
        {line}
        {left ? ` · ${left}` : ""}
      </p>
      {expense.deleted ? null : (
        <ExpenseActions
          groupId={groupId}
          expenseId={expense.id}
          version={expense.version}
          description={expense.description}
          amountLabel={amount}
        />
      )}
    </li>
  );
}
