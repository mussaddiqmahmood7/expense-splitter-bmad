import Link from "next/link";
import { NewGroupForm } from "./new-group-form";

export default function NewGroupPage() {
  return (
    <main className="flex flex-1 flex-col gap-4 py-8">
      <header>
        <Link href="/" className="text-[13px] text-muted-foreground">
          &larr; Your groups
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">New group</h1>
      </header>
      <NewGroupForm />
    </main>
  );
}
