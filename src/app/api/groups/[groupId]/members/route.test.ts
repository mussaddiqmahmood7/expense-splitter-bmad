import { beforeAll, describe, expect, it, vi } from "vitest";
import { seed, SEED_USERS } from "@/server/db/seed";
import { createGroup } from "@/server/groups/service";

vi.mock("next/server", () => ({ connection: async () => {} }));

import { GET, POST } from "./route";

const [sam, priya, , jo] = SEED_USERS;

function post(body: unknown): Request {
  return new Request("http://localhost/api/groups/x/members", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const ctx = (groupId: string) => ({ params: Promise.resolve({ groupId }) });

async function as<T>(userId: string, run: () => Promise<T>): Promise<T> {
  vi.stubEnv("DEV_USER_ID", userId);
  return run();
}

describe("/api/groups/[groupId]/members", () => {
  let groupId: string;

  beforeAll(async () => {
    await seed();
    groupId = (await createGroup(sam.id, { name: "Route members", emoji: "🍜", coverColor: "#99f6e4", currency: "EUR" })).id;
  });

  it("POST 201 adds Priya and GET lists both", async () => {
    const created = await as(sam.id, () => POST(post({ email: " Priya@Example.com " }), ctx(groupId)));
    expect(created.status).toBe(201);
    expect(await created.json()).toMatchObject({ member: { name: "Priya", role: "member" } });
    const listed = await as(priya.id, () => GET(new Request("http://localhost/x"), ctx(groupId)));
    expect(listed.status).toBe(200);
    const { members } = (await listed.json()) as { members: { name: string; role: string }[] };
    expect(members.map((m) => [m.name, m.role])).toEqual([
      ["Sam", "owner"],
      ["Priya", "member"],
    ]);
  });

  it("POST 400 for an unknown email and for a bad body", async () => {
    const unknown = await as(sam.id, () => POST(post({ email: "nobody@example.com" }), ctx(groupId)));
    expect(unknown.status).toBe(400);
    expect(await unknown.json()).toMatchObject({
      error: { code: "VALIDATION_FAILED", fields: { email: "No one with that email has an account yet" } },
    });
    const bad = await as(sam.id, () => POST(post("{nope"), ctx(groupId)));
    expect(bad.status).toBe(400);
  });

  it("POST 403 for a non-owner member", async () => {
    const response = await as(priya.id, () => POST(post({ email: jo.email }), ctx(groupId)));
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: "FORBIDDEN" } });
  });

  it("POST 409 for a duplicate", async () => {
    const response = await as(sam.id, () => POST(post({ email: priya.email }), ctx(groupId)));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      error: { code: "ALREADY_MEMBER", message: "Priya is already in this group" },
    });
  });

  it("GET and POST answer 404 for a non-member", async () => {
    const got = await as(jo.id, () => GET(new Request("http://localhost/x"), ctx(groupId)));
    expect(got.status).toBe(404);
    const posted = await as(jo.id, () => POST(post({ email: jo.email }), ctx(groupId)));
    expect(posted.status).toBe(404);
    expect(await posted.json()).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
});
