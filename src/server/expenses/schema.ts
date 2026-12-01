import { z } from "zod";
import { InvalidAmountError, parseAmount } from "@/domain/money";

export const AMOUNT_MESSAGE = "Enter an amount above 0.00";
export const PARTICIPANTS_MESSAGE = "Pick at least one person";

/**
 * Shared by the route handler and the add-expense form (AD-10). The amount
 * arrives as a decimal string and leaves as integer `Cents` (AD-2).
 * Unknown keys are stripped.
 */
export const addExpenseSchema = z.object({
  amount: z
    .string(AMOUNT_MESSAGE)
    // No trim: the amount must match the AD-10 pattern exactly (INV-8).
    .transform((value, ctx) => {
      try {
        return parseAmount(value);
      } catch (error) {
        if (!(error instanceof InvalidAmountError)) throw error;
        ctx.addIssue({ code: "custom", message: AMOUNT_MESSAGE });
        return z.NEVER;
      }
    }),
  description: z
    .string("Enter a description")
    .trim()
    .min(1, "Enter a description")
    .max(80, "Use 80 characters or fewer"),
  paidByMembershipId: z.uuid("Choose who paid"),
  date: z.iso.date("Enter a date"),
  participantMembershipIds: z
    .array(z.uuid("Choose people in this group"), "Pick at least one person")
    .min(1, PARTICIPANTS_MESSAGE)
    .refine((ids) => new Set(ids).size === ids.length, "Each person can be picked only once"),
});

/** What the client sends (amount as a decimal string). */
export type AddExpenseBody = z.input<typeof addExpenseSchema>;
/** What the service receives (amount in cents). */
export type AddExpenseInput = z.output<typeof addExpenseSchema>;

/** The version the client read (AD-8). */
const versionSchema = z.number("Reload and try again").int().min(1);

/** Edit body: the same fields as an add, plus the version being edited (AD-8, AD-10). */
export const editExpenseSchema = addExpenseSchema.extend({ version: versionSchema });
export type EditExpenseBody = z.input<typeof editExpenseSchema>;
export type EditExpenseInput = z.output<typeof editExpenseSchema>;

/** Delete body: only the version being deleted. */
export const deleteExpenseSchema = z.object({ version: versionSchema });
export type DeleteExpenseInput = z.output<typeof deleteExpenseSchema>;
