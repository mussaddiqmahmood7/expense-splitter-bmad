import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { currencySymbol } from "@/lib/currency";
import { getCurrentUser } from "@/server/auth/current-user";
import { AppError } from "@/server/errors";
import { listMembers, listSplitOrder, type Member } from "@/server/groups/members";
import { getGroupForMember, type GroupSummary } from "@/server/groups/service";
import { AddExpenseForm } from "./add-expense-form";

export default function NewExpensePage({ params }: PageProps<"/groups/[groupId]/expenses/new">) {
  return (
    <main className="flex flex-1 flex-col gap-4 py-8">
      <Suspense fallback={<div className="h-11 rounded-md bg-muted" aria-hidden="true" />}>
        <NewExpenseContent params={params} />
      </Suspense>
    </main>
  );
}

async function NewExpenseContent({ params }: { params: Promise<{ groupId: string }> }) {
  await connection();
  const { groupId } = await params;
  const user = await getCurrentUser();

  let group: GroupSummary;
  let members: Member[];
  let order: string[];
  try {
    group = await getGroupForMember(groupId, user.id);
    members = await listMembers(groupId, user.id);
    order = await listSplitOrder(groupId, user.id);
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
  const ordered = order.flatMap((id) => members.filter((m) => m.id === id));
  const me = members.find((m) => m.userId === user.id);

  return (
    <>
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Add expense</h1>
        <Link
          href={`/groups/${groupId}`}
          aria-label="Close"
          className="flex size-11 items-center justify-center rounded-md text-[20px] text-muted-foreground focus-visible:outline-2 focus-visible:outline-primary"
        >
          ✕
        </Link>
      </header>
      <AddExpenseForm
        groupId={groupId}
        symbol={currencySymbol(group.currency)}
        members={ordered.map((m) => ({ id: m.id, name: m.name }))}
        defaultPayerId={me?.id ?? members[0]?.id ?? ""}
      />
    </>
  );
}
