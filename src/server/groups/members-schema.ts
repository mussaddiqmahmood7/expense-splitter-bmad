import { z } from "zod";

/** Shared by the route handler and the form (AD-10). Email is trimmed and lowercased. */
export const addMemberSchema = z.object({
  email: z
    .string("Enter an email address")
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address")),
});

export type AddMemberInput = z.infer<typeof addMemberSchema>;
