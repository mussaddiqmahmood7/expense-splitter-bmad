"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { GroupAvatar } from "@/components/group-avatar";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Toast } from "@/components/ui/toast";
import { createGroupSchema } from "@/server/groups/schema";

const SWATCHES = ["#99f6e4", "#bfdbfe", "#fde68a", "#fecaca", "#ddd6fe", "#d9f99d"] as const;

type FieldErrors = Partial<Record<"name" | "emoji" | "coverColor" | "currency", string>>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Reads the AD-11 envelope; returns field messages and a general message. */
function readError(body: unknown): { fields: FieldErrors; message?: string } {
  if (!isRecord(body) || !isRecord(body.error)) return { fields: {} };
  const fields: FieldErrors = {};
  const raw = body.error.fields;
  if (isRecord(raw)) {
    for (const key of ["name", "emoji", "coverColor", "currency"] as const) {
      const value = raw[key];
      if (typeof value === "string") fields[key] = value;
    }
  }
  const message = typeof body.error.message === "string" ? body.error.message : undefined;
  return { fields, message };
}

export function NewGroupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("🍜");
  const [coverColor, setCoverColor] = useState<string>(SWATCHES[0]);
  const [currency, setCurrency] = useState("EUR");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(false);

  async function submit() {
    setErrors({});
    setFormError(undefined);
    setToast(false);
    const parsed = createGroupSchema.safeParse({ name, emoji, coverColor, currency });
    if (!parsed.success) {
      const fields: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if ((key === "name" || key === "emoji" || key === "coverColor" || key === "currency") && !fields[key]) {
          fields[key] = issue.message;
        }
      }
      setErrors(fields);
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/groups", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      if (response.status >= 500) {
        setToast(true);
        setSaving(false);
        return;
      }
      const body: unknown = await response.json().catch(() => undefined);
      if (response.ok && isRecord(body) && isRecord(body.group) && typeof body.group.id === "string") {
        router.push(`/groups/${body.group.id}`);
        return;
      }
      const { fields, message } = readError(body);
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

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field id="name" label="Name" error={errors.name}>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Team lunch"
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "name-error" : undefined}
          autoComplete="off"
        />
      </Field>
      <Field id="emoji" label="Emoji" error={errors.emoji}>
        <Input
          id="emoji"
          value={emoji}
          onChange={(e) => setEmoji(e.target.value)}
          aria-invalid={Boolean(errors.emoji)}
          aria-describedby={errors.emoji ? "emoji-error" : undefined}
          autoComplete="off"
        />
      </Field>
      <fieldset className="flex flex-col gap-1">
        <legend className="text-[13px] font-medium">Cover colour</legend>
        <div className="flex items-center gap-2">
          {SWATCHES.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`Cover colour ${color}`}
              aria-pressed={coverColor === color}
              onClick={() => setCoverColor(color)}
              className="size-11 rounded-md border-2 border-transparent aria-pressed:border-primary focus-visible:outline-2 focus-visible:outline-primary"
              style={{ backgroundColor: color }}
            />
          ))}
          <GroupAvatar emoji={emoji || "·"} color={coverColor} />
        </div>
        {errors.coverColor ? (
          <p role="alert" className="text-[13px] text-destructive">
            {errors.coverColor}
          </p>
        ) : null}
      </fieldset>
      <Field id="currency" label="Currency" error={errors.currency}>
        <Input
          id="currency"
          value={currency}
          onChange={(e) => setCurrency(e.target.value.toUpperCase())}
          maxLength={3}
          aria-invalid={Boolean(errors.currency)}
          aria-describedby={errors.currency ? "currency-error" : undefined}
          autoComplete="off"
        />
      </Field>
      {formError ? (
        <p role="alert" className="text-[13px] text-destructive">
          {formError}
        </p>
      ) : null}
      <Button type="submit" disabled={saving} className="w-full">
        {saving ? "Saving…" : "Create group"}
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
