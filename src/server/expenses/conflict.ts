import { z } from "zod";

/** The expense as the API sends it (the `Expense` type in service.ts, after JSON). */
export const expenseRecordSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  description: z.string(),
  amountCents: z.number().int(),
  date: z.string(),
  paidByMembershipId: z.string(),
  payerName: z.string(),
  deleted: z.boolean(),
  shares: z.array(z.object({ membershipId: z.string(), name: z.string(), amountCents: z.number().int() })),
});

export type ExpenseRecord = z.infer<typeof expenseRecordSchema>;

export type EditFailure =
  | { kind: "conflict"; current: ExpenseRecord }
  | { kind: "deleted" }
  | { kind: "other" };

/**
 * Reads an error envelope after a failed edit or delete (AD-8, AD-11): a
 * VERSION_CONFLICT carries the current record, EXPENSE_DELETED means it was
 * deleted meanwhile. Anything else is left to the normal error handling.
 */
export function readEditFailure(body: unknown): EditFailure {
  const parsed = z
    .object({ error: z.object({ code: z.string(), current: z.unknown().optional() }) })
    .safeParse(body);
  if (!parsed.success) return { kind: "other" };
  const { code, current } = parsed.data.error;
  if (code === "EXPENSE_DELETED") return { kind: "deleted" };
  if (code === "VERSION_CONFLICT") {
    const record = expenseRecordSchema.safeParse(current);
    if (record.success) return { kind: "conflict", current: record.data };
  }
  return { kind: "other" };
}
