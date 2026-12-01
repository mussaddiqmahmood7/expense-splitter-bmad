import { sql } from "drizzle-orm";
import {

  index,

  jsonb,
  pgEnum,
  pgTable,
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

