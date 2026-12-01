import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { formatCents } from "@/domain/money";
import { currencySymbol } from "@/lib/currency";
import { getCurrentUser } from "@/server/auth/current-user";
import { AppError } from "@/server/errors";
import { getExpense, type Expense } from "@/server/expenses/service";
import { listMembers, listSplitOrder, type Member } from "@/server/groups/members";
import { getGroupForMember, type GroupSummary } from "@/server/groups/service";
import { ExpenseForm } from "../../expense-form";

export default function EditExpensePage({ params }: PageProps<"/groups/[groupId]/expenses/[expenseId]/edit">) {
  return (
    <main className="flex flex-1 flex-col gap-4 py-8">
      <Suspense fallback={<div className="h-11 rounded-md bg-muted" aria-hidden="true" />}>
        <EditExpenseContent params={params} />
      </Suspense>
    </main>
  );
}

async function EditExpenseContent({ params }: { params: Promise<{ groupId: string; expenseId: string }> }) {
  await connection();
  const { groupId, expenseId } = await params;
  const user = await getCurrentUser();

  let group: GroupSummary;
  let members: Member[];
  let order: string[];
  let expense: Expense;
  try {
    group = await getGroupForMember(groupId, user.id);
    members = await listMembers(groupId, user.id);
    order = await listSplitOrder(groupId, user.id);
    expense = await getExpense(groupId, user.id, expenseId);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") {
      return (
        <section className="rounded-md bg-muted p-4">
          <p className="font-semibold">You don&apos;t have access to this expense</p>
        </section>
      );
    }
    throw error;
  }

  const close = (
    <Link
      href={`/groups/${groupId}`}
      aria-label="Close"
      className="flex size-11 items-center justify-center rounded-md text-[20px] text-muted-foreground focus-visible:outline-2 focus-visible:outline-primary"
    >
      ✕
    </Link>
  );

  // A deleted expense cannot be edited (R3); the page says so instead of showing a form.
  if (expense.deleted) {
    return (
      <>
        <header className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight">Edit expense</h1>
          {close}
        </header>
        <section className="rounded-md bg-muted p-4">
          <p className="font-semibold">This expense was deleted</p>
          <p className="mt-1 text-[13px] text-muted-foreground">It stays in history, but it can no longer be edited.</p>
        </section>
      </>
    );
  }

  const ordered = order.flatMap((id) => members.filter((m) => m.id === id));
  return (
    <>
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Edit expense</h1>
        {close}
      </header>
      <ExpenseForm
        groupId={groupId}
        symbol={currencySymbol(group.currency)}
        members={ordered.map((m) => ({ id: m.id, name: m.name }))}
        defaultPayerId={expense.paidByMembershipId}
        editing={{
          id: expense.id,
          version: expense.version,
          amount: formatCents(expense.amountCents),
          description: expense.description,
          paidByMembershipId: expense.paidByMembershipId,
          date: expense.date,
          participantIds: expense.shares.map((s) => s.membershipId),
        }}
      />
    </>
  );
}
