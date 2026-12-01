import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { users } from "@/server/db/schema";

export type CurrentUser = { id: string; name: string; email: string };

/**
 * The only way server code learns who is acting (AD-9).
 * Until accounts (E01) exist it returns the seeded dev user named by DEV_USER_ID.
 * E01 replaces this body with a real session; callers do not change.
 */
export async function getCurrentUser(): Promise<CurrentUser> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("The seeded dev user cannot be used in production.");
  }
  const devUserId = process.env.DEV_USER_ID;
  if (!devUserId) throw new Error("DEV_USER_ID is not set. Run pnpm db:seed and copy the id into .env.");
  const [user] = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, devUserId));
  if (!user) throw new Error(`DEV_USER_ID ${devUserId} does not match a user. Run pnpm db:seed.`);
  return user;
}
