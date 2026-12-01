import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

try {
  process.loadEnvFile(".env");
} catch {
  // CI provides env vars directly.
}

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ?? "postgres://app:app@localhost:55432/app_test";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    globalSetup: ["./src/test/global-setup.ts"],
    env: { DATABASE_URL: testDatabaseUrl, NODE_ENV: "test" },
    fileParallelism: false,
  },
});
