import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  root: resolve(process.cwd(), "apps/web"),
  test: {
    include: ["src/server/qa/visual/**/*.test.ts"],
    environment: "node",
  },
});
