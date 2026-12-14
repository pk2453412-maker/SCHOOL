import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(process.cwd(), "apps/web/src"),
      "server-only": resolve(process.cwd(), "tests/server-only.ts"),
    },
  },
  oxc: {
    jsx: {
      runtime: "automatic",
    },
  },
  test: {
    include: [
      "packages/**/*.test.{ts,tsx}",
      "apps/web/src/features/self-service/**/*.test.{ts,tsx}",
      "apps/web/src/features/mobile-app-management/**/*.test.{ts,tsx}",
      "apps/web/src/server/lms/**/*.test.ts",
    ],
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
