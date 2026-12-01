import { db } from "./client.ts";
import { users } from "./schema.ts";

/** Fixed ids so DEV_USER_ID in .env.example stays valid across reseeds. */
export const SEED_USERS = [
  { id: "00000000-0000-4000-8000-000000000001", name: "Sam", email: "sam@example.com" },
  { id: "00000000-0000-4000-8000-000000000002", name: "Priya", email: "priya@example.com" },
  { id: "00000000-0000-4000-8000-000000000003", name: "Alex", email: "alex@example.com" },
  { id: "00000000-0000-4000-8000-000000000004", name: "Jo", email: "jo@example.com" },
] as const;

export async function seed(): Promise<void> {
  await db.insert(users).values([...SEED_USERS]).onConflictDoNothing();
}
