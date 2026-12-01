import { beforeAll, describe, expect, it, vi } from "vitest";
import { seed, SEED_USERS } from "@/server/db/seed";

vi.mock("next/server", () => ({ connection: async () => {} }));

import { GET, POST } from "./route";

function post(body: unknown): Request {
  return new Request("http://localhost/api/groups", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("/api/groups", () => {
  beforeAll(async () => {
    await seed();
    vi.stubEnv("DEV_USER_ID", SEED_USERS[0].id);
  });

  it("POST answers 400 with the envelope and field messages for bad input", async () => {
    const response = await POST(post({ name: "", emoji: "🍜", coverColor: "#99f6e4", currency: "euro" }));
    expect(response.status).toBe(400);
    const body: unknown = await response.json();
    expect(body).toMatchObject({
      error: { code: "VALIDATION_FAILED", fields: { name: expect.any(String), currency: expect.any(String) } },
    });
  });

  it("POST answers 400 for a body that is not JSON", async () => {
    const response = await POST(post("{nope"));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "VALIDATION_FAILED" } });
  });

  it("POST creates a group and GET lists it", async () => {
    const created = await POST(post({ name: "Route test", emoji: "🍜", coverColor: "#99f6e4", currency: "EUR" }));
    expect(created.status).toBe(201);
    const { group } = (await created.json()) as { group: { id: string } };
    const listed = (await (await GET()).json()) as { groups: { id: string }[] };
    expect(listed.groups.map((g) => g.id)).toContain(group.id);
  });
});
