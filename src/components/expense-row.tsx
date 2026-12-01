import { formatCents, workingLine } from "@/domain/money";
import { PlannedChip } from "@/components/planned-chip";
import type { Expense } from "@/server/expenses/service";

/** Screen readers hear the arithmetic as words (EXPERIENCE.md accessibility floor). */
function spoken(line: string): string {
  return line.replace(" ÷ ", " divided by ").replace(" = ", " equals ").replaceAll("+", "plus ");
}

/** "Jo left out", "Jo and Alex left out", "3 people left out". */
function leftOutLabel(names: readonly string[]): string | null {
  if (names.length === 0) return null;
  if (names.length === 1) return `${names[0]} left out`;
  if (names.length === 2) return `${names[0]} and ${names[1]} left out`;
  return `${names.length} people left out`;
}

/** Money row (DESIGN.md): "Lunch · Sam paid" with the amount right-aligned, and the working line below. */
export function ExpenseRow({ expense, symbol }: { expense: Expense; symbol: string }) {
  const left = leftOutLabel(expense.leftOut);
  const line = workingLine(expense.amountCents, expense.shares);
  return (
    <li className="rounded-md bg-muted px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate">
          {expense.description} · {expense.payerName} paid
          {left ? ` · ${left}` : ""}
        </span>
        <PlannedChip date={expense.date} />
        <span className="money shrink-0 text-[15px] font-semibold">
          {symbol} {formatCents(expense.amountCents)}
        </span>
      </div>
      <p className="money mt-0.5 text-[12px] text-muted-foreground" aria-label={spoken(line)}>
        {line}
      </p>
    </li>
  );
}
