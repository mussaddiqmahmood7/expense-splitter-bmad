export default function Home() {
  return (
    <main className="flex flex-1 flex-col gap-4 py-8">
      <header>
        <p className="text-[13px] text-muted-foreground">Expense Splitter</p>
        <h1 className="text-2xl font-bold tracking-tight">Your groups</h1>
      </header>
      <section className="rounded-md bg-muted p-4">
        <p>No groups yet.</p>
        <p className="money mt-1 text-xs text-muted-foreground">60.00 ÷ 3 = 20.00 each</p>
      </section>
    </main>
  );
}
