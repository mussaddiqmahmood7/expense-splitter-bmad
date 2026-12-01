"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ExpenseConflict } from "@/components/expense-conflict";
import { Toast } from "@/components/ui/toast";
import { versionSummary, type VersionSummary } from "@/domain/expenses";
import { buildSharePreview, formatCents, toCents } from "@/domain/money";
import { recordTiming } from "@/lib/metrics";
import { readEditFailure, type ExpenseRecord } from "@/server/expenses/conflict";
import { addExpenseSchema, PARTICIPANTS_MESSAGE } from "@/server/expenses/schema";

type FieldName = "amount" | "description" | "paidByMembershipId" | "date" | "participantMembershipIds";
type FieldErrors = Partial<Record<FieldName, string>>;
const FIELD_NAMES: readonly FieldName[] = ["amount", "description", "paidByMembershipId", "date", "participantMembershipIds"];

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

function recordSince(start: number | null): void {
  if (start !== null) recordTiming("expense_logging_ms", performance.now() - start);
}

const noSubscribe = () => () => {};

/** The expense being edited, as the edit page read it (AD-8: `version` goes back with the save). */
export type EditingExpense = {
  id: string;
  version: number;
  amount: string;
  description: string;
  paidByMembershipId: string;
  date: string;
  participantIds: string[];
};

/** The add form, and the same form pre-filled for an edit (story 3.3). */
export function ExpenseForm({
  groupId,
  symbol,
  members,
  defaultPayerId,
  editing,
}: {
  groupId: string;
  symbol: string;
  /** In split order (membership createdAt, then id) so the preview matches the server (AD-2). */
  members: { id: string; name: string }[];
  defaultPayerId: string;
  editing?: EditingExpense;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState(editing?.amount ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [paidByMembershipId, setPaidBy] = useState(editing?.paidByMembershipId ?? defaultPayerId);
  // The server cannot know the viewer's "today", so the date fills in on the client.
  const today = useSyncExternalStore(noSubscribe, localToday, () => "");
  const [pickedDate, setPickedDate] = useState<string | undefined>(editing?.date);
  const date = pickedDate ?? today;
  const [leftOut, setLeftOut] = useState<ReadonlySet<string>>(
    () => new Set(editing ? members.filter((m) => !editing.participantIds.includes(m.id)).map((m) => m.id) : []),
  );
  const participants = members.filter((m) => !leftOut.has(m.id));
  const preview = buildSharePreview(amount, participants);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(false);
  // AD-8: someone saved first. Both versions are shown and the user chooses.
  const [conflict, setConflict] = useState<{ mine: VersionSummary; theirs: ExpenseRecord } | null>(null);
  const [gone, setGone] = useState(false);

  // OKR-3: time from opening the form to a confirmed save.
  const openedAt = useRef<number | null>(null);
  useEffect(() => {
    openedAt.current = performance.now();
  }, []);

  async function submit(version = editing?.version) {
    setErrors({});
    setFormError(undefined);
    setToast(false);
    const body = {
      amount: amount.trim(),
      description,
      paidByMembershipId,
      date,
      participantMembershipIds: participants.map((m) => m.id),
    };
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
      const response = await fetch(
        editing ? `/api/groups/${groupId}/expenses/${editing.id}` : `/api/groups/${groupId}/expenses`,
        {
          method: editing ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...body, description: parsed.data.description, ...(editing ? { version } : {}) }),
        },
      );
      if (response.status >= 500) {
        setToast(true);
        setSaving(false);
        return;
      }
      if (response.ok) {
        if (!editing) recordSince(openedAt.current);
        router.push(`/groups/${groupId}`);
        router.refresh();
        return;
      }
      const failure: unknown = await response.json().catch(() => undefined);
      if (editing) {
        const outcome = readEditFailure(failure);
        if (outcome.kind === "deleted" || (outcome.kind === "conflict" && outcome.current.deleted)) {
          setGone(true);
          setSaving(false);
          return;
        }
        if (outcome.kind === "conflict") {
          setConflict({
            mine: {
              description: parsed.data.description,
              amountCents: parsed.data.amount,
              date,
              payerName: members.find((m) => m.id === paidByMembershipId)?.name ?? "",
              participantNames: participants.map((m) => m.name),
            },
            theirs: outcome.current,
          });
          setSaving(false);
          return;
        }
      }
      const { fields, message } = readError(failure);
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

  if (editing && gone) {
    return (
      <section className="rounded-md bg-muted p-4" role="alert">
        <p className="font-semibold">This expense was deleted</p>
        <p className="mt-1 text-[13px] text-muted-foreground">Someone deleted it while you were editing. It stays in history.</p>
        <Button className="mt-3" onClick={() => router.push(`/groups/${groupId}`)}>
          Back to the group
        </Button>
      </section>
    );
  }

  if (editing && conflict) {
    const theirs = conflict.theirs;
    return (
      <ExpenseConflict
        mine={versionSummary(conflict.mine, symbol)}
        theirs={versionSummary(
          {
            description: theirs.description,
            amountCents: toCents(theirs.amountCents),
            date: theirs.date,
            payerName: theirs.payerName,
            participantNames: theirs.shares.map((share) => share.name),
          },
          symbol,
        )}
        theirVersion={theirs.version}
        saving={saving}
        onKeepTheirs={() => {
          router.push(`/groups/${groupId}`);
          router.refresh();
        }}
        onKeepMine={() => {
          setConflict(null);
          void submit(theirs.version);
        }}
      />
    );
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
            autoFocus={!editing}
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
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[13px] font-semibold">Split equally between</legend>
        <div className="flex flex-wrap gap-2">
          {members.map((m) => {
            const on = !leftOut.has(m.id);
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  setLeftOut((prev) => {
                    const next = new Set(prev);
                    if (next.has(m.id)) next.delete(m.id);
                    else next.add(m.id);
                    return next;
                  })
                }
                className={`min-h-11 rounded-full px-4 text-[14px] focus-visible:outline-2 focus-visible:outline-primary ${
                  on
                    ? "bg-primary-soft font-semibold text-primary-soft-foreground"
                    : "bg-muted text-muted-foreground line-through"
                }`}
              >
                {m.name}
              </button>
            );
          })}
        </div>
        {participants.length === 0 ? (
          <p role="alert" className="text-[13px] text-destructive">
            {PARTICIPANTS_MESSAGE}
          </p>
        ) : errors.participantMembershipIds ? (
          <p role="alert" className="text-[13px] text-destructive">
            {errors.participantMembershipIds}
          </p>
        ) : null}
        <div aria-live="polite">
          {preview ? (
            <div className="rounded-md bg-muted px-3 py-2.5">
              <ul className="flex flex-col gap-1">
                {preview.shares.map((share) => (
                  <li key={share.id} className="flex items-baseline justify-between gap-2 text-[14px]">
                    <span>{share.name}</span>
                    <span className="money">
                      {symbol} {formatCents(share.amountCents)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="money mt-1.5 text-[12px] text-muted-foreground">{preview.line}</p>
            </div>
          ) : null}
        </div>
      </fieldset>
      {formError ? (
        <p role="alert" className="text-[13px] text-destructive">
          {formError}
        </p>
      ) : null}
      <Button type="submit" disabled={saving || participants.length === 0} className="w-full">
        {saving ? "Saving…" : editing ? "Save changes" : "Save expense"}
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
