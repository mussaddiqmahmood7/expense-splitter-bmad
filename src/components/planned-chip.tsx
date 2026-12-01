"use client";

import { useSyncExternalStore } from "react";
import { isPlanned } from "@/domain/expenses";

const noSubscribe = () => () => {};

/** Today in the viewer's local time zone, YYYY-MM-DD (INV-9); empty on the server. */
function localToday(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "Planned" for an expense dated after the viewer's today. The server cannot know the viewer's date, so it renders on the client. */
export function PlannedChip({ date }: { date: string }) {
  const today = useSyncExternalStore(noSubscribe, localToday, () => "");
  if (!isPlanned(date, today)) return null;
  return (
    <span className="shrink-0 rounded-full bg-pending-soft px-2 py-0.5 text-[12px] font-semibold text-pending-soft-foreground">
      Planned
    </span>
  );
}
