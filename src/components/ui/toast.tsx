"use client";

import { useEffect } from "react";

const AUTO_HIDE_MS = 6000;

/** Bottom status bar. With `onRetry` it stays until dismissed; otherwise it hides after ~6 s. */
export function Toast({
  message,
  onRetry,
  onDismiss,
}: {
  message: string;
  onRetry?: () => void;
  onDismiss: () => void;
}) {
  const hasRetry = Boolean(onRetry);
  useEffect(() => {
    if (hasRetry) return;
    const timer = setTimeout(onDismiss, AUTO_HIDE_MS);
    return () => clearTimeout(timer);
  }, [hasRetry, message, onDismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-0 z-50 flex items-center justify-between gap-3 bg-foreground px-4 py-3 text-[14px] text-background"
    >
      <span>{message}</span>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 rounded-md px-3 font-semibold underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}
