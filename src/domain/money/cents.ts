/**
 * Money is an integer number of cents (AD-2, INV-1). No floats: amounts are
 * parsed from their decimal string as two digit strings and combined with
 * integer arithmetic only.
 */
export type Cents = number & { readonly __brand: "Cents" };

/** 9,999,999.99: the largest amount the API accepts (AD-10). */
export const MAX_AMOUNT_CENTS = 999_999_999;

/** The wire format for an amount: up to 7 whole digits and up to 2 decimals (AD-10). */
export const AMOUNT_PATTERN = /^(\d{1,7})(?:\.(\d{1,2}))?$/;

export class InvalidAmountError extends Error {
  constructor(input: string) {
    super(`"${input}" is not an amount above 0.00 with at most two decimals.`);
    this.name = "InvalidAmountError";
  }
}

/** Brands a whole number of cents. Throws for fractions and unsafe integers. */
export function toCents(value: number): Cents {
  if (!Number.isSafeInteger(value)) throw new RangeError(`${value} is not a whole number of cents.`);
  return value as Cents;
}

/**
 * "60" -> 6000, "60.5" -> 6050, "0.01" -> 1. Rejects zero, negatives, signs,
 * spaces, more than two decimals, non-numeric text and anything above
 * 9,999,999.99.
 */
export function parseAmount(input: string): Cents {
  const match = AMOUNT_PATTERN.exec(input);
  if (!match) throw new InvalidAmountError(input);
  const whole = Number.parseInt(match[1], 10);
  const fraction = Number.parseInt((match[2] ?? "").padEnd(2, "0"), 10);
  const cents = whole * 100 + fraction;
  if (cents <= 0 || cents > MAX_AMOUNT_CENTS) throw new InvalidAmountError(input);
  return toCents(cents);
}

/** 6000 -> "60.00", 1 -> "0.01", -250 -> "-2.50". No grouping separators. */
export function formatCents(cents: Cents): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const fraction = abs % 100;
  const whole = (abs - fraction) / 100;
  return `${sign}${whole}.${String(fraction).padStart(2, "0")}`;
}

export function sumCents(values: Iterable<Cents>): Cents {
  let total = 0;
  for (const value of values) total += value;
  return toCents(total);
}
