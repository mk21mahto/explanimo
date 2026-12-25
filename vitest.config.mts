import { existsSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vitest/config";

const envFile = path.join(import.meta.dirname, ".env.local");
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  resolve: { alias: { "@": path.join(import.meta.dirname, "apps/web") } },
  test: {
    // The database tests use a real MongoDB, but never the app's own database.
    env: { MONGODB_DATABASE: `explanimo_test_${process.pid}` },
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
