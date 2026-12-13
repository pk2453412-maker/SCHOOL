import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  root: __dirname,
  test: {
    environment: "node",
    setupFiles: [path.resolve(__dirname, "tests/vitest.setup.ts")],
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "@arclivo/api-client": path.resolve(__dirname, "../../packages/api-client/src/index.ts"),
      "@arclivo/portal-core": path.resolve(__dirname, "../../packages/portal-core/src/index.ts"),
    },
  },
});
