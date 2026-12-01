import { describe, expect, it } from "vitest";
import { isPlanned, leftOutLabel } from "./labels";

describe("isPlanned", () => {
  it("is not planned when dated today", () => {
    expect(isPlanned("2026-12-01", "2026-12-01")).toBe(false);
  });
  it("is planned when dated tomorrow", () => {
    expect(isPlanned("2026-12-02", "2026-12-01")).toBe(true);
  });
  it("is not planned when dated in the past", () => {
    expect(isPlanned("2026-11-30", "2026-12-01")).toBe(false);
  });
  it("is planned across a month and year boundary", () => {
    expect(isPlanned("2027-01-01", "2026-12-31")).toBe(true);
  });
  it("is not planned while today is unknown (server render)", () => {
    expect(isPlanned("2030-01-01", "")).toBe(false);
  });
});

describe("leftOutLabel", () => {
  it("returns null for no names", () => {
    expect(leftOutLabel([])).toBeNull();
  });
  it("names one person", () => {
    expect(leftOutLabel(["Jo"])).toBe("Jo left out");
  });
  it("names two people", () => {
    expect(leftOutLabel(["Jo", "Alex"])).toBe("Jo and Alex left out");
  });
  it("counts three or more", () => {
    expect(leftOutLabel(["Jo", "Alex", "Sam"])).toBe("3 people left out");
    expect(leftOutLabel(["a", "b", "c", "d"])).toBe("4 people left out");
  });
});
