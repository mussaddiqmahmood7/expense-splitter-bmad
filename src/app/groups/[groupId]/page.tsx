import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ExpenseRow } from "@/components/expense-row";
import { GroupAvatar } from "@/components/group-avatar";
import { buttonClass } from "@/components/ui/button";
import { currencySymbol } from "@/lib/currency";
import { getCurrentUser } from "@/server/auth/current-user";
import { AppError } from "@/server/errors";
import { listExpenses } from "@/server/expenses/service";
import { listMembers } from "@/server/groups/members";
import { getGroupForMember, type GroupSummary } from "@/server/groups/service";

export default function GroupPage({ params }: PageProps<"/groups/[groupId]">) {
  return (
    <main className="flex flex-1 flex-col gap-4 py-8">
      <Link href="/" className="text-[13px] text-muted-foreground">
        &larr; Your groups
      </Link>
      <Suspense fallback={<div className="h-11 rounded-md bg-muted" aria-hidden="true" />}>
        <GroupContent params={params} />
      </Suspense>
    </main>
  );
}

async function GroupContent({ params }: { params: Promise<{ groupId: string }> }) {
  await connection();
  const { groupId } = await params;
  const user = await getCurrentUser();

  let group: GroupSummary;
  try {
    group = await getGroupForMember(groupId, user.id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") {
      return (
        <section className="rounded-md bg-muted p-4">
          <p className="font-semibold">You don&apos;t have access to this group</p>
        </section>
      );
    }
    throw error;
  }

  const [members, expenses] = await Promise.all([listMembers(groupId, user.id), listExpenses(groupId, user.id)]);
  const symbol = currencySymbol(group.currency);

  return (
    <>
      <header className="flex items-center gap-3">
        <GroupAvatar emoji={group.emoji} color={group.coverColor} />
        <h1 className="flex-1 text-2xl font-bold tracking-tight">{group.name}</h1>
        <span className="rounded-full bg-primary-soft px-3 py-1 text-[13px] font-medium text-primary-soft-foreground">
          {group.currency}
        </span>
      </header>
      <Link href={`/groups/${groupId}/members`} className="text-[13px] font-medium text-primary">
        Members ({members.length})
      </Link>
      {expenses.length === 0 ? (
        <section className="rounded-md bg-muted p-4">
          <p className="font-semibold">No expenses yet</p>
          <p className="mt-1 text-[13px] text-muted-foreground">Add the first one to start splitting.</p>
        </section>
      ) : (
        <ul className="flex flex-col gap-2" aria-label="Expenses">
          {expenses.map((expense) => (
            <ExpenseRow key={expense.id} expense={expense} symbol={symbol} groupId={groupId} />
          ))}
        </ul>
      )}
      {/* The one floating primary action on the Group screen (EXPERIENCE.md). */}
      <Link
        href={`/groups/${groupId}/expenses/new`}
        className={buttonClass("primary", "sticky bottom-4 mt-auto self-end px-5")}
      >
        + Add expense
      </Link>
    </>
  );
}
