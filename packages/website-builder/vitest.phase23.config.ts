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
      { find: /^@\/server\/authorization-context$/, replacement: fromRoot("tests/phase23/db-mock.ts") },
      { find: /^@\/server\/workspace\/workspace\.service$/, replacement: fromRoot("tests/phase23/db-mock.ts") },
      { find: /^@\/(.*)$/, replacement: `${fromRoot("apps/web/src")}/$1` },
      { find: /^@arclivo\/ui$/, replacement: fromRoot("tests/phase23/ui-mock.tsx") },
      { find: /^next\/link$/, replacement: fromRoot("tests/phase17/mocks.tsx") },
      { find: /^next\/navigation$/, replacement: fromRoot("tests/phase17/mocks.tsx") },
      { find: /^next\/headers$/, replacement: fromRoot("tests/phase16/next-headers-mock.ts") },
      { find: /^next\/server$/, replacement: fromRoot("tests/phase16/next-headers-mock.ts") },
      { find: /^ioredis$/, replacement: fromRoot("tests/phase16/next-headers-mock.ts") },
      { find: /^@tanstack\/react-query$/, replacement: fromRoot("tests/phase17/mocks.tsx") },
      { find: /^zod$/, replacement: fromRoot("packages/website-builder/node_modules/zod") },
      { find: /^pdfkit$/, replacement: fromRoot("packages/billing/node_modules/pdfkit") },
      { find: /^react\/jsx-dev-runtime$/, replacement: fromRoot("packages/website-builder/node_modules/react/jsx-dev-runtime.js") },
      { find: /^react\/jsx-runtime$/, replacement: fromRoot("packages/website-builder/node_modules/react/jsx-runtime.js") },
      { find: /^react$/, replacement: fromRoot("packages/website-builder/node_modules/react") },
      { find: /^react-dom\/server$/, replacement: fromRoot("packages/website-builder/node_modules/react-dom/server.node.js") },
      { find: /^react-dom\/client$/, replacement: fromRoot("packages/website-builder/node_modules/react-dom/client.js") },
      { find: /^react-dom$/, replacement: fromRoot("packages/website-builder/node_modules/react-dom") },
      { find: /^lucide-react$/, replacement: fromRoot("packages/website-builder/node_modules/lucide-react") },
      { find: /^@arclivo\/lms$/, replacement: fromRoot("packages/lms/src/index.ts") },
      { find: /^@arclivo\/lms\/(.*)$/, replacement: fromRoot("packages/lms/src/$1") },
      { find: /^@arclivo\/examinations$/, replacement: fromRoot("packages/examinations/src/index.ts") },
      { find: /^@arclivo\/examinations\/(.*)$/, replacement: fromRoot("packages/examinations/src/$1") },
      { find: /^@arclivo\/notifications$/, replacement: fromRoot("packages/notifications/src/index.ts") },
      { find: /^@arclivo\/cache$/, replacement: fromRoot("packages/cache/src/index.ts") },
      { find: /^@arclivo\/storage$/, replacement: fromRoot("packages/storage/src/index.ts") },
      { find: /^@arclivo\/config\/server-env$/, replacement: fromRoot("packages/config/src/server-env.ts") },
      { find: /^@arclivo\/permissions$/, replacement: fromRoot("packages/permissions/src/index.ts") },
      { find: /^@arclivo\/permissions\/server$/, replacement: fromRoot("tests/phase23/db-mock.ts") },
      { find: /^@arclivo\/database\/client$/, replacement: fromRoot("tests/phase23/db-mock.ts") },
      { find: /^@arclivo\/database\/tenant$/, replacement: fromRoot("tests/phase23/db-mock.ts") },
      { find: /^@arclivo\/database\/audit$/, replacement: fromRoot("tests/phase23/db-mock.ts") },
      { find: /^@arclivo\/database\/numbering$/, replacement: fromRoot("tests/phase23/db-mock.ts") },
      { find: /^@arclivo\/database\/features$/, replacement: fromRoot("tests/phase23/db-mock.ts") },
      { find: /^@arclivo\/auth$/, replacement: fromRoot("tests/phase23/db-mock.ts") },
      { find: /^server-only$/, replacement: fromRoot("tests/server-only.ts") },
    ],
  },
  test: {
    root: fromRoot("."),
    include: ["tests/phase23/**/*.test.{ts,tsx}"],
    environment: "node",
  },
});
