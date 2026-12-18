import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "server-only": resolve(process.cwd(), "tests/server-only.ts"),
    },
  },
  test: {
    include: ["packages/website-builder/tests/renderer-and-a11y.test.tsx"],
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    testTimeout: 30_000,
  },
});
