import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  root: resolve(process.cwd(), "packages/students"),
  test: {
    include: ["qa/phase3-document-artifacts.qa.ts"],
    environment: "node",
  },
});
