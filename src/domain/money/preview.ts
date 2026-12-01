import { InvalidAmountError, parseAmount, type Cents } from "./cents";
import { splitEqually } from "./split";
import { workingLine } from "./working-line";

export type PreviewShare = { id: string; name: string; amountCents: Cents };
export type SharePreview = { shares: PreviewShare[]; line: string };

/**
 * The live preview under the participant chips (AD-2): the same `parseAmount`
 * and `splitEqually` the server runs. `participants` must already be in split
 * order (membership createdAt, then id). Returns null while the amount is
 * empty, invalid or zero, or nobody is picked, so typing shows no errors.
 */
export function buildSharePreview(
  amount: string,
  participants: readonly { id: string; name: string }[],
): SharePreview | null {
  if (participants.length === 0) return null;
  let total: Cents;
  try {
    total = parseAmount(amount.trim());
  } catch (error) {
    if (error instanceof InvalidAmountError) return null;
    throw error;
  }
  if (total <= 0) return null;
  const split = splitEqually(total, participants.map((p) => p.id));
  const shares: PreviewShare[] = participants.map((p) => {
    const amountCents = split.get(p.id);
    if (amountCents === undefined) throw new Error(`splitEqually returned no share for ${p.id}`);
    return { id: p.id, name: p.name, amountCents };
  });
  return { shares, line: workingLine(total, shares) };
}
