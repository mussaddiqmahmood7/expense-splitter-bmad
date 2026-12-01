import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { memberships, users } from "@/server/db/schema";
import { AppError, forbidden } from "@/server/errors";
import { requireMembership, withGroupWrite } from "@/server/write";
import type { AddMemberInput } from "./members-schema";

export type Member = {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: "owner" | "member";
};

const memberColumns = {
  id: memberships.id,
  userId: users.id,
  name: users.name,
  email: users.email,
  role: memberships.role,
};

/** Members of a group, owners first, then by join time. Guarded by AD-6. */
export async function listMembers(groupId: string, actorId: string): Promise<Member[]> {
  await requireMembership(groupId, actorId);
  return db
    .select(memberColumns)
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.groupId, groupId))
    .orderBy(sql`(${memberships.role} = 'owner') desc`, asc(memberships.createdAt), asc(memberships.id));
}

/** Owner-only. Runs in `withGroupWrite` so the membership and `member.added` activity commit together. */
export async function addMember(groupId: string, actorId: string, input: AddMemberInput): Promise<Member> {
  return withGroupWrite(
    { groupId, actorId, activity: (member: Member) => ({
        type: "member.added",
        subjectId: member.id,
        payload: { userId: member.userId, email: member.email },
      }),
    },
    async (tx) => {
      const actor = await requireMembership(groupId, actorId, tx);
      if (actor.role !== "owner") throw forbidden("Only the group owner can add members.");

      const [person] = await tx.select({ id: users.id, name: users.name }).from(users).where(eq(users.email, input.email));
      if (!person) {
        throw new AppError("VALIDATION_FAILED", "Check the highlighted fields and try again.", {
          email: "No one with that email has an account yet",
        });
      }

      const [created] = await tx
        .insert(memberships)
        .values({ groupId, userId: person.id, role: "member" })
        .onConflictDoNothing()
        .returning({ id: memberships.id });
      if (!created) throw new AppError("ALREADY_MEMBER", `${person.name} is already in this group`);

      return { id: created.id, userId: person.id, name: person.name, email: input.email, role: "member" as const };
    },
  );
}

/** Member ids in split order (createdAt, then id), the order the server hands out remainder cents (AD-2). Guarded by AD-6. */
export async function listSplitOrder(groupId: string, actorId: string): Promise<string[]> {
  await requireMembership(groupId, actorId);
  const rows = await db
    .select({ id: memberships.id })
    .from(memberships)
    .where(eq(memberships.groupId, groupId))
    .orderBy(asc(memberships.createdAt), asc(memberships.id));
  return rows.map((r) => r.id);
}
