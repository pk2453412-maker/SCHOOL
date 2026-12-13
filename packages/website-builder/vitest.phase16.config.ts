import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const rootUrl = new URL("../../", import.meta.url);
const fromRoot = (rel: string) => fileURLToPath(new URL(rel, rootUrl));

export default defineConfig({
  oxc: {
    tsconfig: {
      compilerOptions: {
        jsx: "react-jsx",
      },
    },
  },
  resolve: {
    alias: [
      { find: /^@\/(.*)$/, replacement: `${fromRoot("apps/web/src")}/$1` },
      { find: /^@arclivo\/ui$/, replacement: fromRoot("tests/phase16/mocks.tsx") },
      { find: /^next\/link$/, replacement: fromRoot("tests/phase16/mocks.tsx") },
      { find: /^next\/navigation$/, replacement: fromRoot("tests/phase16/mocks.tsx") },
      { find: /^@tanstack\/react-query$/, replacement: fromRoot("tests/phase16/mocks.tsx") },
      { find: /^zod$/, replacement: fromRoot("packages/website-builder/node_modules/zod") },
      { find: /^react\/jsx-dev-runtime$/, replacement: fromRoot("packages/website-builder/node_modules/react/jsx-dev-runtime.js") },
      { find: /^react\/jsx-runtime$/, replacement: fromRoot("packages/website-builder/node_modules/react/jsx-runtime.js") },
      { find: /^react$/, replacement: fromRoot("packages/website-builder/node_modules/react") },
      { find: /^react-dom\/client$/, replacement: fromRoot("packages/website-builder/node_modules/react-dom/client.js") },
      { find: /^react-dom$/, replacement: fromRoot("packages/website-builder/node_modules/react-dom") },
      { find: /^lucide-react$/, replacement: fromRoot("packages/website-builder/node_modules/lucide-react") },
      { find: /^motion\/react$/, replacement: fromRoot("packages/website-builder/node_modules/motion/dist/es/react.mjs") },
      { find: /^@testing-library\/react$/, replacement: fromRoot("packages/website-builder/node_modules/@testing-library/react") },
      { find: /^@testing-library\/jest-dom\/vitest$/, replacement: fromRoot("packages/website-builder/node_modules/@testing-library/jest-dom/vitest") },
      { find: /^@arclivo\/notifications$/, replacement: fromRoot("packages/notifications/src/index.ts") },
      { find: /^@arclivo\/permissions\/server$/, replacement: fromRoot("tests/phase16/db-mock.ts") },
      { find: /^@arclivo\/permissions$/, replacement: fromRoot("packages/permissions/src/index.ts") },
      { find: /^@arclivo\/cache$/, replacement: fromRoot("packages/cache/src/index.ts") },
      { find: /^@arclivo\/database\/client$/, replacement: fromRoot("tests/phase16/db-mock.ts") },
      { find: /^@arclivo\/database\/tenant$/, replacement: fromRoot("tests/phase16/db-mock.ts") },
      { find: /^@arclivo\/database\/audit$/, replacement: fromRoot("tests/phase16/db-mock.ts") },
      { find: /^@arclivo\/database\/features$/, replacement: fromRoot("packages/database/src/features/feature-entitlements.ts") },
      { find: /^@arclivo\/database\/numbering$/, replacement: fromRoot("packages/database/src/numbering.ts") },
      { find: /^@arclivo\/auth$/, replacement: fromRoot("tests/phase16/db-mock.ts") },
      { find: /^@arclivo\/cms$/, replacement: fromRoot("packages/cms/src/index.ts") },
      { find: /^@arclivo\/storage$/, replacement: fromRoot("packages/storage/src/index.ts") },
      { find: /^@arclivo\/config\/server-env$/, replacement: fromRoot("packages/config/src/server-env.ts") },
      { find: /^server-only$/, replacement: fromRoot("tests/server-only.ts") },
      { find: /^next\/headers$/, replacement: fromRoot("tests/phase16/next-headers-mock.ts") },
      { find: /^next\/server$/, replacement: fromRoot("tests/phase16/next-headers-mock.ts") },
      { find: /^ioredis$/, replacement: fromRoot("tests/phase16/next-headers-mock.ts") },
    ],
  },
  test: {
    include: [
      "tests/phase16/**/*.test.{ts,tsx}",
      "packages/notifications/src/**/*.test.ts",
    ],
    root: fromRoot("."),
    environment: "jsdom",
    setupFiles: [fromRoot("packages/website-builder/tests/setup.ts")],
  },
});
