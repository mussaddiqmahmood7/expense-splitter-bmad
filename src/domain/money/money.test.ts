import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  formatCents,
  InvalidAmountError,
  MAX_AMOUNT_CENTS,
  parseAmount,
  splitEqually,
  sumCents,
  toCents,
  type Cents,
  workingLine,
} from "./index";

describe("parseAmount", () => {
  it.each([
    ["60.00", 6000],
    ["60", 6000],
    ["60.5", 6050],
    ["0.01", 1],
    ["0.1", 10],
    ["100.00", 10000],
    ["9999999.99", 999_999_999],
    ["007.50", 750],
  ])("%s -> %i cents", (input, cents) => {
    expect(parseAmount(input)).toBe(cents);
  });

  it.each(["0", "0.00", "-1", "-0.01", "60.001", "abc", "10000000", "10000000.00", "", " 60", " 5", "5 ", "\t5", "5\n", "60.", ".5", "1e3", "+5", "6,00", "0x10", "Infinity", "NaN"])(
    "rejects %j",
    (input) => {
      expect(() => parseAmount(input)).toThrow(InvalidAmountError);
    },
  );

  it("round-trips every valid cent amount through formatCents", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: MAX_AMOUNT_CENTS }), (cents) => {
        expect(parseAmount(formatCents(toCents(cents)))).toBe(cents);
      }),
    );
  });
});

describe("formatCents", () => {
  it.each([
    [6000, "60.00"],
    [1, "0.01"],
    [10, "0.10"],
    [0, "0.00"],
    [3334, "33.34"],
    [999_999_999, "9999999.99"],
    [-250, "-2.50"],
  ])("%i -> %s", (cents, text) => {
    expect(formatCents(toCents(cents))).toBe(text);
  });
});

describe("splitEqually", () => {
  it("60.00 between 3 is 20.00 each", () => {
    expect([...splitEqually(toCents(6000), ["sam", "priya", "alex"])]).toEqual([
      ["sam", 2000],
      ["priya", 2000],
      ["alex", 2000],
    ]);
  });

  it("100.00 between 3 gives the extra cent to the earliest participant", () => {
    expect([...splitEqually(toCents(10000), ["sam", "priya", "alex"])]).toEqual([
      ["sam", 3334],
      ["priya", 3333],
      ["alex", 3333],
    ]);
  });

  it("0.02 between 3 gives one cent each to the first two and zero to the last", () => {
    expect([...splitEqually(toCents(2), ["a", "b", "c"]).values()]).toEqual([1, 1, 0]);
  });

  it("refuses no participants, duplicates and invalid totals", () => {
    expect(() => splitEqually(toCents(100), [])).toThrow(RangeError);
    expect(() => splitEqually(toCents(100), ["a", "a"])).toThrow(RangeError);
    expect(() => splitEqually(-1 as Cents, ["a"])).toThrow(RangeError);
    expect(() => splitEqually(1.5 as Cents, ["a"])).toThrow(RangeError);
  });

  // Criterion 3: amounts 0.01..9,999,999.99, 1..50 participants.
  const amount = fc.integer({ min: 1, max: MAX_AMOUNT_CENTS }).map(toCents);
  const participants = fc.uniqueArray(fc.uuid(), { minLength: 1, maxLength: 50 });

  it("property: shares sum to the total", () => {
    fc.assert(
      fc.property(amount, participants, (total, ids) => {
        expect(sumCents(splitEqually(total, ids).values())).toBe(total);
      }),
      { numRuns: 1000 },
    );
  });

  it("property: no two shares differ by more than one cent, and every share is a whole cent", () => {
    fc.assert(
      fc.property(amount, participants, (total, ids) => {
        const values = [...splitEqually(total, ids).values()];
        expect(values.every((v) => Number.isSafeInteger(v) && v >= 0)).toBe(true);
        expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1);
      }),
      { numRuns: 1000 },
    );
  });

  it("property: extra cents go to the earliest ids, never after a base share", () => {
    fc.assert(
      fc.property(amount, participants, (total, ids) => {
        const shares = splitEqually(total, ids);
        const values = ids.map((id) => shares.get(id));
        const extras = total % ids.length;
        values.forEach((value, index) => {
          expect(value).toBe(Math.floor(total / ids.length) + (index < extras ? 1 : 0));
        });
        // Non-increasing in order: the larger shares come first.
        for (let i = 1; i < values.length; i++) expect(values[i]).toBeLessThanOrEqual(values[i - 1] ?? 0);
      }),
      { numRuns: 1000 },
    );
  });

  it("property: deterministic — the same input always gives the same split", () => {
    fc.assert(
      fc.property(amount, participants, (total, ids) => {
        expect([...splitEqually(total, ids)]).toEqual([...splitEqually(total, [...ids])]);
      }),
      { numRuns: 500 },
    );
  });
});

describe("workingLine", () => {
  const named = (total: number, names: string[]) => {
    const shares = splitEqually(toCents(total), names);
    return workingLine(toCents(total), names.map((name) => ({ name, amountCents: shares.get(name) ?? toCents(0) })));
  };

  it("equal shares", () => {
    expect(named(6000, ["Sam", "Priya", "Alex"])).toBe("60.00 ÷ 3 = 20.00 each");
  });

  it("names who gets the extra cent", () => {
    expect(named(10000, ["Sam", "Priya", "Alex"])).toBe("100.00 ÷ 3 = 33.33 each, +0.01 to Sam");
  });

  it("names several people when there are several extra cents", () => {
    expect(named(1002, ["Sam", "Priya", "Alex", "Jo"])).toBe("10.02 ÷ 4 = 2.50 each, +0.01 to Sam and Priya");
    expect(named(1003, ["Sam", "Priya", "Alex", "Jo"])).toBe("10.03 ÷ 4 = 2.50 each, +0.01 to Sam, Priya and Alex");
  });

  it("one participant", () => {
    expect(named(6000, ["Sam"])).toBe("60.00 ÷ 1 = 60.00 each");
  });
});
