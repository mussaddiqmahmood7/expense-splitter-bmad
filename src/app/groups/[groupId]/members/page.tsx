import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getCurrentUser } from "@/server/auth/current-user";
import { AppError } from "@/server/errors";
import { listMembers, type Member } from "@/server/groups/members";
import { AddMemberForm } from "./add-member-form";

export default function MembersPage({ params }: PageProps<"/groups/[groupId]/members">) {
  return (
    <main className="flex flex-1 flex-col gap-4 py-8">
      <Suspense fallback={<div className="h-11 rounded-md bg-muted" aria-hidden="true" />}>
        <MembersContent params={params} />
      </Suspense>
    </main>
  );
}

async function MembersContent({ params }: { params: Promise<{ groupId: string }> }) {
  await connection();
  const { groupId } = await params;
  const user = await getCurrentUser();

  let members: Member[];
  try {
    members = await listMembers(groupId, user.id);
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
  const isOwner = members.some((m) => m.userId === user.id && m.role === "owner");

  return (
    <>
      <header>
        <Link href={`/groups/${groupId}`} className="text-[13px] text-muted-foreground">
          &larr; Back to group
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Members</h1>
      </header>
      <ul className="flex flex-col gap-2">
        {members.map((m) => (
          <li key={m.id} className="flex items-center gap-3 rounded-md bg-muted p-3">
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[15px] font-semibold text-primary-soft-foreground"
            >
              {m.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{m.name}</span>
              <span className="block truncate text-[13px] text-muted-foreground">{m.email}</span>
            </span>
            <span className="rounded-full bg-primary-soft px-3 py-1 text-[13px] font-medium text-primary-soft-foreground">
              {m.role === "owner" ? "Owner" : "Member"}
            </span>
          </li>
        ))}
      </ul>
      {isOwner ? <AddMemberForm groupId={groupId} /> : null}
    </>
  );
}
