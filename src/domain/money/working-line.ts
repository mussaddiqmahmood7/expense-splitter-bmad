import { formatCents, toCents, type Cents } from "./cents";

export type NamedShare = { name: string; amountCents: Cents };

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/**
 * The arithmetic shown under a split (DESIGN.md "show the working"):
 * "60.00 ÷ 3 = 20.00 each", or when the remainder cents make shares differ,
 * "100.00 ÷ 3 = 33.33 each, +0.01 to Sam". `shares` are in split order.
 */
export function workingLine(total: Cents, shares: readonly NamedShare[]): string {
  if (shares.length === 0) return formatCents(total);
  const base = toCents(Math.min(...shares.map((s) => s.amountCents)));
  const line = `${formatCents(total)} ÷ ${shares.length} = ${formatCents(base)} each`;

  const extras = new Map<number, string[]>();
  for (const share of shares) {
    const extra = share.amountCents - base;
    if (extra > 0) extras.set(extra, [...(extras.get(extra) ?? []), share.name]);
  }
  const parts = [...extras].map(([extra, names]) => `+${formatCents(toCents(extra))} to ${joinNames(names)}`);
  return parts.length === 0 ? line : `${line}, ${parts.join(", ")}`;
}
