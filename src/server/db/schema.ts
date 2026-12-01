import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().default(sql`gen_random_uuid()`);
const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  createdAt: createdAt(),
});

export const groups = pgTable("groups", {
  id: id(),
  name: text("name").notNull(),
  emoji: text("emoji").notNull(),
  coverColor: text("cover_color").notNull(),
  currency: text("currency").notNull(),
  createdAt: createdAt(),
});

export const membershipRole = pgEnum("membership_role", ["owner", "member"]);

export const memberships = pgTable(
  "memberships",
  {
    id: id(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    role: membershipRole("role").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("memberships_group_user_uq").on(t.groupId, t.userId)],
);

export const activityEntries = pgTable(
  "activity_entries",
  {
    id: id(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => users.id),
    type: text("type").notNull(),
    subjectId: uuid("subject_id"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index("activity_group_idx").on(t.groupId, t.createdAt)],
);

/**
 * One row per expense (AD-2: integer cents). `version` (AD-8) and `deleted_at`
 * (AD-7) exist now so editing and soft delete need no migration later.
 */
export const expenses = pgTable(
  "expenses",
  {
    id: id(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id),
    paidByMembershipId: uuid("paid_by_membership_id")
      .notNull()
      .references(() => memberships.id),
    description: text("description").notNull(),
    amountCents: integer("amount_cents").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    version: integer("version").notNull().default(1),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    index("expenses_group_idx").on(t.groupId, t.date),
    check("expenses_amount_positive", sql`${t.amountCents} > 0`),
    check("expenses_description_length", sql`char_length(${t.description}) between 1 and 80`),
  ],
);

/** One row per participant (AD-3). The shares of an expense sum to its amount. */
export const expenseShares = pgTable(
  "expense_shares",
  {
    expenseId: uuid("expense_id")
      .notNull()
      .references(() => expenses.id),
    membershipId: uuid("membership_id")
      .notNull()
      .references(() => memberships.id),
    amountCents: integer("amount_cents").notNull(),
  },
  (t) => [
    primaryKey({ name: "expense_shares_pk", columns: [t.expenseId, t.membershipId] }),
    check("expense_shares_amount_non_negative", sql`${t.amountCents} >= 0`),
  ],
);
