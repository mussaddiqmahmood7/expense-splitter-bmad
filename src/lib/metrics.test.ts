import { afterEach, describe, expect, it, vi } from "vitest";
import { recordTiming } from "./metrics";

describe("recordTiming", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("logs the metric name and whole milliseconds with the [metric] prefix", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    recordTiming("expense_logging_ms", 4210.6);
    expect(info).toHaveBeenCalledWith("[metric]", "expense_logging_ms", 4211);
  });

  it("never reports a negative duration", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    recordTiming("expense_logging_ms", -3);
    expect(info).toHaveBeenCalledWith("[metric]", "expense_logging_ms", 0);
  });
});
