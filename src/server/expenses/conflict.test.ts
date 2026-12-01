import { describe, expect, it } from "vitest";
import { readEditFailure } from "./conflict";

const current = {
  id: "e1",
  version: 2,
  description: "Lunch and drinks",
  amountCents: 9000,
  date: "2026-12-01",
  paidByMembershipId: "m1",
  payerName: "Sam",
  deleted: false,
  shares: [{ membershipId: "m1", name: "Sam", amountCents: 9000 }],
};

describe("readEditFailure", () => {
  it("returns the current record of a VERSION_CONFLICT", () => {
    expect(readEditFailure({ error: { code: "VERSION_CONFLICT", message: "x", current } })).toEqual({
      kind: "conflict",
      current,
    });
  });

  it("recognises EXPENSE_DELETED", () => {
    expect(readEditFailure({ error: { code: "EXPENSE_DELETED", message: "x" } })).toEqual({ kind: "deleted" });
  });

  it.each([
    ["a conflict without a usable record", { error: { code: "VERSION_CONFLICT", message: "x", current: { version: "2" } } }],
    ["another code", { error: { code: "VALIDATION_FAILED", message: "x" } }],
    ["not an envelope", "oops"],
    ["nothing", undefined],
  ])("treats %s as other", (_label, body) => {
    expect(readEditFailure(body)).toEqual({ kind: "other" });
  });
});
