import { toCents, type Cents } from "./cents";

/**
 * The one split function (AD-2). Every participant gets `floor(total / n)`;
 * the `total % n` remainder cents go one each to the first participants in
 * `orderedIds`. Callers pass ids in ascending membership `createdAt`, then id,
 * so the extra cents always land on the earliest members.
 *
 * Integer arithmetic only: the remainder is taken first, so the division is exact.
 */
export function splitEqually<Id>(total: Cents, orderedIds: readonly Id[]): Map<Id, Cents> {
  const n = orderedIds.length;
  if (n === 0) throw new RangeError("An expense needs at least one participant.");
  if (new Set(orderedIds).size !== n) throw new RangeError("Participants must be unique.");
  if (!Number.isSafeInteger(total) || total < 0) throw new RangeError(`${total} is not a valid total.`);

  const remainder = total % n;
  const base = (total - remainder) / n;
  const shares = new Map<Id, Cents>();
  orderedIds.forEach((id, index) => {
    shares.set(id, toCents(index < remainder ? base + 1 : base));
  });
  return shares;
}
