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
      { find: /^@arclivo\/ui$/, replacement: fromRoot("tests/phase17/mocks.tsx") },
      { find: /^next\/link$/, replacement: fromRoot("tests/phase17/mocks.tsx") },
      { find: /^next\/navigation$/, replacement: fromRoot("tests/phase17/mocks.tsx") },
      { find: /^@tanstack\/react-query$/, replacement: fromRoot("tests/phase17/mocks.tsx") },
      { find: /^zod$/, replacement: fromRoot("packages/website-builder/node_modules/zod") },
      { find: /^pdfkit$/, replacement: fromRoot("packages/billing/node_modules/pdfkit") },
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
      { find: /^@arclivo\/hrms$/, replacement: fromRoot("packages/hrms/src/index.ts") },
      { find: /^@arclivo\/hrms\/types$/, replacement: fromRoot("packages/hrms/src/types/index.ts") },
      { find: /^@arclivo\/hrms\/schemas$/, replacement: fromRoot("packages/hrms/src/schemas/index.ts") },
      { find: /^@arclivo\/hrms\/policies$/, replacement: fromRoot("packages/hrms/src/policies/index.ts") },
      { find: /^@arclivo\/hrms\/security$/, replacement: fromRoot("packages/hrms/src/security/crypto.ts") },
      { find: /^@arclivo\/hrms\/imports$/, replacement: fromRoot("packages/hrms/src/imports/csv-xlsx.ts") },
      { find: /^@arclivo\/hrms\/documents$/, replacement: fromRoot("packages/hrms/src/documents/pdf.ts") },
      { find: /^@arclivo\/hrms\/jobs$/, replacement: fromRoot("packages/hrms/src/jobs/index.ts") },
      { find: /^@arclivo\/students$/, replacement: fromRoot("packages/students/src/index.ts") },
      { find: /^@arclivo\/students\/types$/, replacement: fromRoot("packages/students/src/types/index.ts") },
      { find: /^@arclivo\/students\/schemas$/, replacement: fromRoot("packages/students/src/schemas/index.ts") },
      { find: /^@arclivo\/students\/policies$/, replacement: fromRoot("packages/students/src/policies/index.ts") },
      { find: /^@arclivo\/students\/imports$/, replacement: fromRoot("packages/students/src/imports/csv-xlsx.ts") },
      { find: /^@arclivo\/students\/documents$/, replacement: fromRoot("packages/students/src/documents/pdf.ts") },
      { find: /^@arclivo\/students\/jobs$/, replacement: fromRoot("packages/students/src/jobs/index.ts") },
      { find: /^@arclivo\/permissions\/server$/, replacement: fromRoot("tests/phase18/db-mock.ts") },
      { find: /^@arclivo\/permissions$/, replacement: fromRoot("packages/permissions/src/index.ts") },
      { find: /^@arclivo\/cache$/, replacement: fromRoot("packages/cache/src/index.ts") },
      { find: /^@arclivo\/database\/client$/, replacement: fromRoot("tests/phase18/db-mock.ts") },
      { find: /^@arclivo\/database\/tenant$/, replacement: fromRoot("tests/phase18/db-mock.ts") },
      { find: /^@arclivo\/database\/audit$/, replacement: fromRoot("tests/phase18/db-mock.ts") },
      { find: /^@arclivo\/database\/features$/, replacement: fromRoot("packages/database/src/features/feature-entitlements.ts") },
      { find: /^@arclivo\/database\/numbering$/, replacement: fromRoot("tests/phase18/db-mock.ts") },
      { find: /^@arclivo\/auth$/, replacement: fromRoot("tests/phase18/db-mock.ts") },
      { find: /^@arclivo\/cms$/, replacement: fromRoot("packages/cms/src/index.ts") },
      { find: /^@arclivo\/website-builder$/, replacement: fromRoot("packages/website-builder/src/index.ts") },
      { find: /^@arclivo\/website-builder\/jobs$/, replacement: fromRoot("packages/website-builder/src/jobs/index.ts") },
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
      "packages/hrms/tests/**/*.test.ts",
      "packages/storage/src/**/*.test.ts",
      "tests/phase18/**/*.test.{ts,tsx}",
    ],
    root: fromRoot("."),
    environment: "jsdom",
    setupFiles: [fromRoot("packages/website-builder/tests/setup.ts")],
  },
});
