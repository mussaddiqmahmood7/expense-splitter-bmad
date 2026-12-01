import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db/client";
import { activityEntries, expenses } from "@/server/db/schema";
import { seed, SEED_USERS } from "@/server/db/seed";
import { readEditFailure } from "@/server/expenses/conflict";
import { addMember, listMembers } from "@/server/groups/members";
import { createGroup } from "@/server/groups/service";

vi.mock("next/server", () => ({ connection: async () => {} }));

import { GET, POST } from "../route";
import { DELETE, PATCH } from "./route";

const [sam, priya, alex, jo] = SEED_USERS;

function request(method: string, body: unknown): Request {
  return new Request("http://localhost/api/groups/x/expenses/y", {
    method,
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const ctx = (groupId: string, expenseId: string) => ({ params: Promise.resolve({ groupId, expenseId }) });
const listCtx = (groupId: string) => ({ params: Promise.resolve({ groupId }) });

async function as<T>(userId: string, run: () => Promise<T>): Promise<T> {
  vi.stubEnv("DEV_USER_ID", userId);
  return run();
}

describe("PATCH and DELETE /api/groups/[groupId]/expenses/[expenseId]", () => {
  let groupId: string;
  let samMembership: string;
  let everyone: string[];

  beforeAll(async () => {
    await seed();
    groupId = (await createGroup(sam.id, { name: "Route edits", emoji: "🍜", coverColor: "#99f6e4", currency: "EUR" })).id;
    await addMember(groupId, sam.id, { email: priya.email });
    await addMember(groupId, sam.id, { email: alex.email });
    const members = await listMembers(groupId, sam.id);
    samMembership = members.find((m) => m.userId === sam.id)?.id ?? "";
    everyone = members.map((m) => m.id);
  });

  const body = (patch: Record<string, unknown> = {}) => ({
    amount: "75.00",
    description: "Lunch",
    paidByMembershipId: samMembership,
    date: "2026-12-01",
    participantMembershipIds: everyone,
    version: 1,
    ...patch,
  });

  async function newLunch(): Promise<string> {
    const created = await as(sam.id, () =>
      POST(request("POST", { ...body({ amount: "60.00" }), version: undefined }), listCtx(groupId)),
    );
    expect(created.status).toBe(201);
    return ((await created.json()) as { expense: { id: string } }).expense.id;
  }

  it("PATCH 200: Lunch 60.00 to 75.00 gives 25.00 each, version 2 and an expense.updated entry", async () => {
    const id = await newLunch();
    const response = await as(sam.id, () => PATCH(request("PATCH", body()), ctx(groupId, id)));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ expense: { id, version: 2 } });

    const listed = await as(priya.id, () => GET(new Request("http://localhost/x"), listCtx(groupId)));
    const { expenses: rows } = (await listed.json()) as {
      expenses: { id: string; version: number; amountCents: number; shares: { amountCents: number }[] }[];
    };
    const edited = rows.find((r) => r.id === id);
    expect(edited).toMatchObject({ version: 2, amountCents: 7500 });
    expect(edited?.shares.map((s) => s.amountCents)).toEqual([2500, 2500, 2500]);
    const activity = await db.select().from(activityEntries).where(eq(activityEntries.subjectId, id));
    expect(activity.map((a) => a.type)).toContain("expense.updated");
  });

  it("PATCH 409 VERSION_CONFLICT with the current record when the version is stale; nothing is overwritten", async () => {
    const id = await newLunch();
    const first = await as(priya.id, () => PATCH(request("PATCH", body({ amount: "90.00" })), ctx(groupId, id)));
    expect(first.status).toBe(200);

    const stale = await as(sam.id, () => PATCH(request("PATCH", body({ amount: "75.00" })), ctx(groupId, id)));
    expect(stale.status).toBe(409);
    const json: unknown = await stale.json();
    expect(json).toMatchObject({
      error: { code: "VERSION_CONFLICT", current: { id, version: 2, amountCents: 9000, deleted: false } },
    });
    // The client can read both versions out of the envelope.
    expect(readEditFailure(json)).toMatchObject({ kind: "conflict", current: { version: 2, amountCents: 9000 } });
    const [stored] = await db.select().from(expenses).where(eq(expenses.id, id));
    expect(stored).toMatchObject({ amountCents: 9000, version: 2 });
  });

  it("DELETE 200 soft-deletes: listed as deleted, expense.deleted written, and a second edit or delete is refused", async () => {
    const id = await newLunch();
    const response = await as(sam.id, () => DELETE(request("DELETE", { version: 1 }), ctx(groupId, id)));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ expense: { id, version: 2 } });

    const listed = await as(sam.id, () => GET(new Request("http://localhost/x"), listCtx(groupId)));
    const { expenses: rows } = (await listed.json()) as { expenses: { id: string; deleted: boolean }[] };
    expect(rows.find((r) => r.id === id)?.deleted).toBe(true);
    const activity = await db.select().from(activityEntries).where(eq(activityEntries.subjectId, id));
    expect(activity.map((a) => a.type)).toContain("expense.deleted");

    for (const response of [
      await as(priya.id, () => PATCH(request("PATCH", body({ version: 2 })), ctx(groupId, id))),
      await as(priya.id, () => DELETE(request("DELETE", { version: 2 }), ctx(groupId, id))),
    ]) {
      expect(response.status).toBe(409);
      const json: unknown = await response.json();
      expect(json).toMatchObject({ error: { code: "EXPENSE_DELETED" } });
      expect(readEditFailure(json)).toEqual({ kind: "deleted" });
    }
  });

  it("DELETE 409 VERSION_CONFLICT on a stale version", async () => {
    const id = await newLunch();
    await as(priya.id, () => PATCH(request("PATCH", body()), ctx(groupId, id)));
    const response = await as(sam.id, () => DELETE(request("DELETE", { version: 1 }), ctx(groupId, id)));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: { code: "VERSION_CONFLICT" } });
    const [stored] = await db.select().from(expenses).where(eq(expenses.id, id));
    expect(stored.deletedAt).toBeNull();
  });

  it("400 for a missing or bad version, a bad amount, or a body that is not JSON", async () => {
    const id = await newLunch();
    for (const bad of [body({ version: undefined }), body({ version: 0 }), body({ amount: "0" }), "{nope"]) {
      const response = await as(sam.id, () => PATCH(request("PATCH", bad), ctx(groupId, id)));
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ error: { code: "VALIDATION_FAILED" } });
    }
    const noVersion = await as(sam.id, () => DELETE(request("DELETE", {}), ctx(groupId, id)));
    expect(noVersion.status).toBe(400);
    const [stored] = await db.select().from(expenses).where(eq(expenses.id, id));
    expect(stored).toMatchObject({ version: 1, amountCents: 6000 });
  });

  it("404 for a non-member, an unknown expense and a malformed id", async () => {
    const id = await newLunch();
    const nonMember = await as(jo.id, () => PATCH(request("PATCH", body()), ctx(groupId, id)));
    expect(nonMember.status).toBe(404);
    const nonMemberDelete = await as(jo.id, () => DELETE(request("DELETE", { version: 1 }), ctx(groupId, id)));
    expect(nonMemberDelete.status).toBe(404);
    const unknown = await as(sam.id, () =>
      PATCH(request("PATCH", body()), ctx(groupId, "00000000-0000-4000-8000-0000000000aa")),
    );
    expect(unknown.status).toBe(404);
    const malformed = await as(sam.id, () => DELETE(request("DELETE", { version: 1 }), ctx(groupId, "nope")));
    expect(malformed.status).toBe(404);
  });
});
