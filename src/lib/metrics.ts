/** Stable prefix so metric lines can be grepped out of the console until analytics exists (OKR-3). */
export const METRIC_PREFIX = "[metric]";

/** Emits a client timing event, e.g. `[metric] expense_logging_ms 4210`. */
export function recordTiming(name: string, ms: number): void {
  console.info(METRIC_PREFIX, name, Math.max(0, Math.round(ms)));
}
