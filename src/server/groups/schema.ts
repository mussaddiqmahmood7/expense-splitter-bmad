import { z } from "zod";

const currencySchema = z
  .string("Enter a 3-letter currency code")
  .regex(/^[A-Z]{3}$/, "Use a 3-letter code such as EUR");

/** Shared by the route handler and the form (AD-10). Unknown keys are stripped. */
export const createGroupSchema = z.object({
  name: z
    .string("Enter a group name")
    .trim()
    .min(1, "Enter a group name")
    .max(60, "Use 60 characters or fewer"),
  emoji: z.string("Pick an emoji").trim().min(1, "Pick an emoji").max(16, "Use a single emoji"),
  coverColor: z
    .string("Pick a cover colour")
    .regex(/^#[0-9a-fA-F]{6}$/, "Pick a cover colour"),
  currency: currencySchema,
});

export type CreateGroupInput = z.infer<typeof createGroupSchema>;

/** PATCH /api/groups/[groupId] accepts only the currency; other keys are stripped. */
export const updateGroupCurrencySchema = z.object({ currency: currencySchema });

export type UpdateGroupCurrencyInput = z.infer<typeof updateGroupCurrencySchema>;
