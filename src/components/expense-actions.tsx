"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Toast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { readEditFailure } from "@/server/expenses/conflict";

/** Edit link and Delete button for one expense row. Delete asks once, and says it is soft (INV-4). */
export function ExpenseActions({
  groupId,
  expenseId,
  version,
  description,
  amountLabel,
}: {
  groupId: string;
  expenseId: string;
  version: number;
  description: string;
  /** "€ 60.00": the amount with its currency symbol, named in the dialog. */
  amountLabel: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(false);
  const [notice, setNotice] = useState<string>();

  async function confirm() {
    setBusy(true);
    setToast(false);
    try {
      const response = await fetch(`/api/groups/${groupId}/expenses/${expenseId}`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ version }),
      });
      if (response.ok) {
        setOpen(false);
        router.refresh();
      } else if (response.status >= 500) {
        setToast(true);
      } else {
        // Edited or deleted by someone else since this list loaded: refresh and let the user look again.
        const outcome = readEditFailure(await response.json().catch(() => undefined));
        if (outcome.kind === "deleted") {
          setOpen(false);
          router.refresh();
        } else {
          // The row refreshes to the latest version; deleting it is then a fresh, deliberate choice.
          setOpen(false);
          setNotice("Someone changed this expense first. Review the latest version, then delete it if you still want to.");
          router.refresh();
        }
      }
    } catch {
      setToast(true);
    }
    setBusy(false);
  }

  const linkClass =
    "inline-flex min-h-11 items-center px-2 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-primary";
  return (
    <div className="mt-1 flex justify-end gap-1">
      <Link href={`/groups/${groupId}/expenses/${expenseId}/edit`} className={`${linkClass} text-primary`} aria-label={`Edit ${description}`}>
        Edit
      </Link>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Delete ${description}`}
        className={`${linkClass} text-destructive`}
      >
        Delete
      </button>
      <ConfirmDialog
        open={open}
        title={`Delete ${description}?`}
        confirmLabel="Delete"
        busy={busy}
        onConfirm={() => void confirm()}
        onCancel={() => setOpen(false)}
      >
        <p>
          {description} · {amountLabel}
        </p>
        <p className="mt-1 text-muted-foreground">It stays in history. Balances stop counting it.</p>
      </ConfirmDialog>
      {notice ? <Toast message={notice} onDismiss={() => setNotice(undefined)} /> : null}
      {toast ? (
        <Toast message="Could not reach the server." onRetry={() => void confirm()} onDismiss={() => setToast(false)} />
      ) : null}
    </div>
  );
}
