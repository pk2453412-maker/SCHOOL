import { defineConfig } from "vitest/config";
import web from "./vitest.config";
import mobile from "./apps/mobile/vitest.config";

// Keep the two @/ aliases, renderers and setup files isolated. Live ERP scenarios
// require the dedicated QA environment guard and cannot run in this profile.
export default defineConfig({
  test: {
    fileParallelism: false,
    projects: [
      {
        ...web,
        test: {
          ...web.test,
          name: "library-web",
          include: [
            "packages/library/**/*.test.{ts,tsx}",
            "packages/notifications/src/index.test.ts",
            "apps/web/src/features/self-service/Librarian*.test.{ts,tsx}",
            "apps/web/src/features/librarian-portal/**/*.test.{ts,tsx}",
            "apps/web/src/server/library/**/*.test.ts",
          ],
        },
      },
      {
        ...mobile,
        test: {
          ...mobile.test,
          name: "library-mobile",
          include: [
            "tests/mobile-librarian*.test.{ts,tsx}",
            "tests/mobile-rbac-navigation-cache.test.ts",
            "tests/mobile-phase6-departments.test.ts",
          ],
        },
      },
    ],
  },
});
