import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const fromRoot = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\/(.*)$/, replacement: `${fromRoot("apps/web/src")}/$1` },
      { find: /^server-only$/, replacement: fromRoot("tests/server-only.ts") },
      { find: /^@arclivo\/config\/server-env$/, replacement: fromRoot("packages/config/src/server-env.ts") },
      { find: /^@arclivo\/storage$/, replacement: fromRoot("packages/storage/src/index.ts") },
      { find: /^@arclivo\/database\/client$/, replacement: fromRoot("packages/database/src/client.ts") },
      { find: /^@arclivo\/database\/tenant$/, replacement: fromRoot("packages/database/src/tenant/index.ts") },
      { find: /^@arclivo\/database\/features$/, replacement: fromRoot("packages/database/src/features/feature-entitlements.ts") },
      { find: /^@arclivo\/permissions\/server$/, replacement: fromRoot("packages/permissions/src/server/index.ts") },
      { find: /^@arclivo\/permissions$/, replacement: fromRoot("packages/permissions/src/index.ts") },
      { find: /^@arclivo\/examinations$/, replacement: fromRoot("packages/examinations/src/index.ts") },
      { find: /^@arclivo\/cache$/, replacement: fromRoot("packages/cache/src/index.ts") },
    ],
  },
  test: {
    include: [
      "tests/security/**/*.test.ts",
      "packages/permissions/src/engine/policy-evaluator.test.ts",
      "packages/auth/src/**/*.test.ts",
      "packages/storage/src/**/*.test.ts",
    ],
    environment: "node",
  },
});
