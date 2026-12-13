import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      { find: /^zod$/, replacement: resolve(import.meta.dirname, "../website-builder/node_modules/zod") },
      { find: /^pdfkit$/, replacement: resolve(import.meta.dirname, "../billing/node_modules/pdfkit") },
    ],
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
