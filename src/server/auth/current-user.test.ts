import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { getCurrentUser } from "./current-user";
import { seed, SEED_USERS } from "@/server/db/seed";

describe("getCurrentUser (AD-9)", () => {
  beforeAll(async () => {
    await seed();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns the seeded dev user named by DEV_USER_ID", async () => {
    vi.stubEnv("DEV_USER_ID", SEED_USERS[0].id);
    await expect(getCurrentUser()).resolves.toEqual({
      id: SEED_USERS[0].id,
      name: "Sam",
      email: "sam@example.com",
    });
  });

  it("refuses the dev user in production", async () => {
    vi.stubEnv("DEV_USER_ID", SEED_USERS[0].id);
    vi.stubEnv("NODE_ENV", "production");
    await expect(getCurrentUser()).rejects.toThrow(/production/);
  });

  it("fails clearly when DEV_USER_ID matches nobody", async () => {
    vi.stubEnv("DEV_USER_ID", "00000000-0000-4000-8000-0000000000ff");
    await expect(getCurrentUser()).rejects.toThrow(/does not match a user/);
  });
});
