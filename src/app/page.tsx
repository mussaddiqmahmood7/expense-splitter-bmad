import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { GroupAvatar } from "@/components/group-avatar";
import { buttonClass } from "@/components/ui/button";
import { getCurrentUser } from "@/server/auth/current-user";
import { listMyGroups } from "@/server/groups/service";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col gap-4 py-8">
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[13px] text-muted-foreground">Expense Splitter</p>
          <h1 className="text-2xl font-bold tracking-tight">Your groups</h1>
        </div>
        <Link href="/groups/new" className={buttonClass("primary")}>
          New group
        </Link>
      </header>
      <Suspense fallback={<GroupListSkeleton />}>
        <GroupList />
      </Suspense>
    </main>
  );
}

function GroupListSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-hidden="true">
      <div className="h-[68px] rounded-md bg-muted" />
      <div className="h-[68px] rounded-md bg-muted" />
    </div>
  );
}

async function GroupList() {
  await connection();
  const user = await getCurrentUser();
  const groups = await listMyGroups(user.id);

  if (groups.length === 0) {
    return (
      <section className="rounded-md bg-muted p-4">
        <p className="font-semibold">No groups yet</p>
        <p className="mt-1 text-[13px] text-muted-foreground">Create one to start splitting costs.</p>
      </section>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {groups.map((group) => (
        <li key={group.id}>
          <Link
            href={`/groups/${group.id}`}
            className="flex min-h-11 items-center gap-3 rounded-md bg-muted p-3"
          >
            <GroupAvatar emoji={group.emoji} color={group.coverColor} />
            <span className="flex-1 font-semibold">{group.name}</span>
            <span className="text-[13px] text-muted-foreground">{group.currency}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
