"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Toast } from "@/components/ui/toast";
import { recordTiming } from "@/lib/metrics";
import { addExpenseSchema } from "@/server/expenses/schema";

type FieldName = "amount" | "description" | "paidByMembershipId" | "date";
type FieldErrors = Partial<Record<FieldName, string>>;
const FIELD_NAMES: readonly FieldName[] = ["amount", "description", "paidByMembershipId", "date"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isFieldName(value: unknown): value is FieldName {
  return typeof value === "string" && (FIELD_NAMES as readonly string[]).includes(value);
}

/** Reads the AD-11 envelope; returns field messages and a general message. */
function readError(body: unknown): { fields: FieldErrors; message?: string } {
  if (!isRecord(body) || !isRecord(body.error)) return { fields: {} };
  const fields: FieldErrors = {};
  const raw = body.error.fields;
  if (isRecord(raw)) {
    for (const key of FIELD_NAMES) {
      const value = raw[key];
      if (typeof value === "string") fields[key] = value;
    }
  }
  const message = typeof body.error.message === "string" ? body.error.message : undefined;
  return { fields, message };
}

/** Today's date in the viewer's time zone, as YYYY-MM-DD (INV-9). */
function localToday(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const noSubscribe = () => () => {};

export function AddExpenseForm({
  groupId,
  symbol,
  members,
  defaultPayerId,
}: {
  groupId: string;
  symbol: string;
  members: { id: string; name: string }[];
  defaultPayerId: string;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [paidByMembershipId, setPaidBy] = useState(defaultPayerId);
  // The server cannot know the viewer's "today", so the date fills in on the client.
  const today = useSyncExternalStore(noSubscribe, localToday, () => "");
  const [pickedDate, setPickedDate] = useState<string>();
  const date = pickedDate ?? today;
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(false);

  // OKR-3: time from opening the form to a confirmed save.
  const openedAt = useRef<number | null>(null);
  useEffect(() => {
    openedAt.current = performance.now();
  }, []);

  async function submit() {
    setErrors({});
    setFormError(undefined);
    setToast(false);
    const body = { amount: amount.trim(), description, paidByMembershipId, date };
    const parsed = addExpenseSchema.safeParse(body);
    if (!parsed.success) {
      const fields: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (isFieldName(key) && !fields[key]) fields[key] = issue.message;
      }
      setErrors(fields);
      return;
    }
    setSaving(true);
    try {
      // The wire carries the decimal string (AD-2); the server parses it again.
      const response = await fetch(`/api/groups/${groupId}/expenses`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, description: parsed.data.description }),
      });
      if (response.status >= 500) {
        setToast(true);
        setSaving(false);
        return;
      }
      if (response.ok) {
        if (openedAt.current !== null) recordTiming("expense_logging_ms", performance.now() - openedAt.current);
        router.push(`/groups/${groupId}`);
        return;
      }
      const { fields, message } = readError(await response.json().catch(() => undefined));
      setErrors(fields);
      setFormError(Object.keys(fields).length === 0 ? (message ?? "Could not save. Try again.") : undefined);
    } catch {
      setToast(true);
    }
    setSaving(false);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit();
  }

  const describedBy = (name: FieldName) => (errors[name] ? `${name}-error` : undefined);

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field id="amount" label="Amount" error={errors.amount}>
        <div className="relative">
          <span
            aria-hidden="true"
            className="money pointer-events-none absolute inset-y-0 left-3 flex items-center text-[22px] font-bold text-muted-foreground"
          >
            {symbol}
          </span>
          <Input
            id="amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            aria-invalid={Boolean(errors.amount)}
            aria-describedby={describedBy("amount")}
            autoComplete="off"
            autoFocus
            className="money min-h-14 pl-10 text-[22px] font-bold"
          />
        </div>
      </Field>
      <Field id="description" label="Description" error={errors.description}>
        <Input
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Lunch"
          maxLength={80}
          aria-invalid={Boolean(errors.description)}
          aria-describedby={describedBy("description")}
          autoComplete="off"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="paidByMembershipId" label="Paid by" error={errors.paidByMembershipId}>
          <select
            id="paidByMembershipId"
            value={paidByMembershipId}
            onChange={(e) => setPaidBy(e.target.value)}
            aria-invalid={Boolean(errors.paidByMembershipId)}
            aria-describedby={describedBy("paidByMembershipId")}
            className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-[15px] aria-[invalid=true]:border-destructive focus-visible:outline-2 focus-visible:outline-primary"
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id="date" label="Date" error={errors.date}>
          <Input
            id="date"
            type="date"
            value={date}
            onChange={(e) => setPickedDate(e.target.value)}
            aria-invalid={Boolean(errors.date)}
            aria-describedby={describedBy("date")}
          />
        </Field>
      </div>
      <p className="text-[13px] text-muted-foreground">Split equally between all {members.length} members.</p>
      {formError ? (
        <p role="alert" className="text-[13px] text-destructive">
          {formError}
        </p>
      ) : null}
      <Button type="submit" disabled={saving} className="w-full">
        {saving ? "Saving…" : "Save expense"}
      </Button>
      {toast ? (
        <Toast
          message="Could not reach the server. Your input is kept."
          onRetry={() => void submit()}
          onDismiss={() => setToast(false)}
        />
      ) : null}
    </form>
  );
}
