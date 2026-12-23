import { config } from "dotenv";
import { defineConfig } from "vitest/config";

config({ path: ".env.test", quiet: true });

export default defineConfig({
  test: {
    globalSetup: "./test/globalSetup.ts",
    fileParallelism: false,
    // The test database is on Railway, so each query has to travel over the internet
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
