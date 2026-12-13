import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^server-only$/,
        replacement: fileURLToPath(new URL("./tests/server-only.ts", import.meta.url)),
      },
    ],
  },
  test: {
    include: [
      "packages/cache/src/**/*.test.ts",
      "packages/auth/src/**/*.test.ts",
      "packages/database/src/**/*.test.ts",
      "packages/storage/src/**/*.test.ts",
      "packages/website-builder/src/**/*.test.ts",
    ],
    environment: "node",
  },
});
