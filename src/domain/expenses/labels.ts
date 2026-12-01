/** True when an expense dated `dateIso` is after the viewer's `todayIso` (both YYYY-MM-DD). */
export function isPlanned(dateIso: string, todayIso: string): boolean {
  if (todayIso === "") return false;
  return dateIso > todayIso;
}

/** "Jo left out", "Jo and Alex left out", "3 people left out"; null when nobody is left out. */
export function leftOutLabel(names: readonly string[]): string | null {
  const [first, second] = names;
  if (first === undefined) return null;
  if (second === undefined) return `${first} left out`;
  if (names.length === 2) return `${first} and ${second} left out`;
  return `${names.length} people left out`;
}
