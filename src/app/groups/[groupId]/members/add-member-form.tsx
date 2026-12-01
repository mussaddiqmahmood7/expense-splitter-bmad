"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Toast } from "@/components/ui/toast";
import { addMemberSchema } from "@/server/groups/members-schema";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Reads the AD-11 envelope: a message for the email field, or a general one. */
function readError(body: unknown): { email?: string; message?: string } {
  if (!isRecord(body) || !isRecord(body.error)) return {};
  const fields = body.error.fields;
  const email = isRecord(fields) && typeof fields.email === "string" ? fields.email : undefined;
  const message = typeof body.error.message === "string" ? body.error.message : undefined;
  return { email, message };
}

export function AddMemberForm({ groupId }: { groupId: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(false);

  async function submit() {
    setError(undefined);
    setToast(false);
    const parsed = addMemberSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid email address");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`/api/groups/${groupId}/members`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      if (response.ok) {
        setEmail("");
        router.refresh();
      } else if (response.status >= 500) {
        setToast(true);
      } else {
        const body: unknown = await response.json().catch(() => undefined);
        const { email: fieldError, message } = readError(body);
        setError(fieldError ?? message ?? "Could not add that person. Try again.");
      }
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
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
      <Field id="member-email" label="Add member" error={error}>
        <Input
          id="member-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="priya@example.com"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "member-email-error" : undefined}
          autoComplete="off"
        />
      </Field>
      <Button type="submit" disabled={saving} className="w-full">
        {saving ? "Saving…" : "Add member"}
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
