import { describe, expect, it } from "vitest";
import { toCents } from "../money";
import { versionSummary } from "./summary";

describe("versionSummary", () => {
  it("lists description, amount with symbol, payer, date and participants", () => {
    expect(
      versionSummary(
        { description: "Lunch", amountCents: toCents(7500), date: "2026-12-01", payerName: "Sam", participantNames: ["Sam", "Priya"] },
        "€",
      ),
    ).toEqual(["Lunch", "€ 75.00", "Paid by Sam", "Date 2026-12-01", "Split between Sam, Priya"]);
  });
});
