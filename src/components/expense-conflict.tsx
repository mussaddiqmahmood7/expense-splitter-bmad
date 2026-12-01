"use client";

import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";

function Version({ title, lines }: { title: string; lines: string[] }) {
  const [heading, ...rest] = lines;
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="rounded-md bg-muted px-3 py-2.5">
      <h2 id={headingId} className="text-[13px] font-semibold text-muted-foreground">
        {title}
      </h2>
      <p className="mt-1 font-semibold">{heading}</p>
      <ul className="mt-1 flex flex-col gap-0.5">
        {rest.map((line, index) => (
          <li key={line} className={index === 0 ? "money text-[15px] font-semibold" : "text-[13px] text-muted-foreground"}>
            {line}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Version conflict (EXPERIENCE.md, AD-8): someone saved first. Shows both
 * versions and lets the user choose; nothing is overwritten without a tap.
 */
export function ExpenseConflict({
  mine,
  theirs,
  theirVersion,
  saving,
  onKeepMine,
  onKeepTheirs,
}: {
  mine: string[];
  theirs: string[];
  theirVersion: number;
  saving: boolean;
  onKeepMine: () => void;
  onKeepTheirs: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  return (
    <div className="flex flex-col gap-4">
      <div role="alert">
        <h2 ref={headingRef} tabIndex={-1} className="font-semibold outline-none">
          Someone changed this expense first
        </h2>
        <p className="mt-1 text-[13px] text-muted-foreground">Nothing was overwritten. Choose which version to keep.</p>
      </div>
      <Version title="Your version" lines={mine} />
      <Version title={`Latest saved (version ${theirVersion})`} lines={theirs} />
      <div className="flex flex-col gap-2">
        <Button onClick={onKeepMine} disabled={saving}>
          {saving ? "Saving…" : "Keep my version"}
        </Button>
        <Button variant="secondary" onClick={onKeepTheirs} disabled={saving}>
          Keep the latest
        </Button>
      </div>
    </div>
  );
}
