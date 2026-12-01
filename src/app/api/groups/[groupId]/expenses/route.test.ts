import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db/client";
import { expenses } from "@/server/db/schema";
import { seed, SEED_USERS } from "@/server/db/seed";
import { addMember, listMembers } from "@/server/groups/members";
import { createGroup } from "@/server/groups/service";

vi.mock("next/server", () => ({ connection: async () => {} }));

import { PATCH } from "../route";
import { GET, POST } from "./route";

const [sam, priya, alex, jo] = SEED_USERS;

function request(method: string, body: unknown): Request {
  return new Request("http://localhost/api/groups/x/expenses", {
    method,
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const ctx = (groupId: string) => ({ params: Promise.resolve({ groupId }) });

async function as<T>(userId: string, run: () => Promise<T>): Promise<T> {
  vi.stubEnv("DEV_USER_ID", userId);
  return run();
}

describe("/api/groups/[groupId]/expenses and PATCH /api/groups/[groupId]", () => {
  let groupId: string;
  let samMembership: string;
  let everyone: string[];

  beforeAll(async () => {
    await seed();
    groupId = (await createGroup(sam.id, { name: "Route expenses", emoji: "🍜", coverColor: "#99f6e4", currency: "EUR" })).id;
    await addMember(groupId, sam.id, { email: priya.email });
    await addMember(groupId, sam.id, { email: alex.email });
    const members = await listMembers(groupId, sam.id);
    samMembership = members.find((m) => m.userId === sam.id)?.id ?? "";
    everyone = members.map((m) => m.id);
  });

  const body = (patch: Record<string, unknown> = {}) => ({
    amount: "60.00",
    description: "Lunch",
    paidByMembershipId: samMembership,
    date: "2026-12-01",
    participantMembershipIds: everyone,
    ...patch,
  });

  it("PATCH changes the currency while there are no expenses, accepting only { currency }", async () => {
    const response = await as(sam.id, () => PATCH(request("PATCH", { currency: "GBP", name: "Hacked" }), ctx(groupId)));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ group: { currency: "GBP", name: "Route expenses" } });
    const bad = await as(sam.id, () => PATCH(request("PATCH", { currency: "gbp" }), ctx(groupId)));
    expect(bad.status).toBe(400);
  });

  it.each(["0", "-1", "60.001", "abc", "10000000.00", " 5", "5 ", "\t5"])("POST 400 for amount %j and nothing is saved", async (amount) => {
    const response = await as(sam.id, () => POST(request("POST", body({ amount })), ctx(groupId)));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: "VALIDATION_FAILED", fields: { amount: "Enter an amount above 0.00" } },
    });
    expect(await db.select().from(expenses).where(eq(expenses.groupId, groupId))).toHaveLength(0);
  });

  it("POST 400 with Pick at least one person for an empty participant list", async () => {
    const response = await as(sam.id, () => POST(request("POST", body({ participantMembershipIds: [] })), ctx(groupId)));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: "VALIDATION_FAILED", fields: { participantMembershipIds: "Pick at least one person" } },
    });
  });

  it("POST 400 for a participant outside the group", async () => {
    const response = await as(sam.id, () =>
      POST(request("POST", body({ participantMembershipIds: ["00000000-0000-4000-8000-0000000000aa"] })), ctx(groupId)),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { fields: { participantMembershipIds: expect.any(String) } } });
  });

  it("POST 400 for a body that is not JSON", async () => {
    const response = await as(sam.id, () => POST(request("POST", "{nope"), ctx(groupId)));
    expect(response.status).toBe(400);
  });

  it("POST 201 logs the expense and GET lists it with its shares", async () => {
    const created = await as(sam.id, () => POST(request("POST", body()), ctx(groupId)));
    expect(created.status).toBe(201);
    const { expense } = (await created.json()) as { expense: { id: string } };

    const listed = await as(alex.id, () => GET(new Request("http://localhost/x"), ctx(groupId)));
    expect(listed.status).toBe(200);
    const json = (await listed.json()) as { expenses: { id: string; payerName: string; amountCents: number; shares: { amountCents: number }[] }[] };
    expect(json.expenses).toHaveLength(1);
    expect(json.expenses[0]).toMatchObject({ id: expense.id, payerName: "Sam", amountCents: 6000 });
    expect(json.expenses[0].shares.map((s) => s.amountCents)).toEqual([2000, 2000, 2000]);
  });

  it("PATCH 409 CURRENCY_LOCKED after the first expense", async () => {
    const response = await as(priya.id, () => PATCH(request("PATCH", { currency: "USD" }), ctx(groupId)));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: { code: "CURRENCY_LOCKED" } });
  });

  it("GET, POST and PATCH answer 404 for a non-member", async () => {
    const got = await as(jo.id, () => GET(new Request("http://localhost/x"), ctx(groupId)));
    expect(got.status).toBe(404);
    const posted = await as(jo.id, () => POST(request("POST", body()), ctx(groupId)));
    expect(posted.status).toBe(404);
    expect(await posted.json()).toMatchObject({ error: { code: "NOT_FOUND" } });
    const patched = await as(jo.id, () => PATCH(request("PATCH", { currency: "USD" }), ctx(groupId)));
    expect(patched.status).toBe(404);
  });
});
