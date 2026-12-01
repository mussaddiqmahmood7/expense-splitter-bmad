import { describe, expect, it } from "vitest";
import { buildSharePreview } from "./preview";

const sam = { id: "a", name: "Sam" };
const priya = { id: "b", name: "Priya" };
const alex = { id: "c", name: "Alex" };

describe("buildSharePreview", () => {
  it("100 between three: 33.34 / 33.33 / 33.33 and the working line names the first member", () => {
    const preview = buildSharePreview("100", [sam, priya, alex]);
    expect(preview?.shares.map((s) => [s.name, s.amountCents])).toEqual([
      ["Sam", 3334],
      ["Priya", 3333],
      ["Alex", 3333],
    ]);
    expect(preview?.line).toBe("100.00 ÷ 3 = 33.33 each, +0.01 to Sam");
  });

  it("an even split has no remainder note", () => {
    expect(buildSharePreview("60.00", [sam, priya, alex])?.line).toBe("60.00 ÷ 3 = 20.00 each");
  });

  it("only the participants passed in share the amount", () => {
    expect(buildSharePreview("60", [sam, alex])?.shares.map((s) => s.amountCents)).toEqual([3000, 3000]);
  });

  it("the extra cent follows the order given", () => {
    expect(buildSharePreview("0.01", [priya, sam])?.line).toBe("0.01 ÷ 2 = 0.00 each, +0.01 to Priya");
  });

  it.each(["", "abc", "0", "0.00", "-5", "1.234", "10000000"])("shows nothing for amount %j", (amount) => {
    expect(buildSharePreview(amount, [sam, priya])).toBeNull();
  });

  it("shows nothing with no participants", () => {
    expect(buildSharePreview("10", [])).toBeNull();
  });

  it("ignores surrounding whitespace the way the form does when it submits", () => {
    expect(buildSharePreview(" 10 ", [sam])?.line).toBe("10.00 ÷ 1 = 10.00 each");
  });
});
