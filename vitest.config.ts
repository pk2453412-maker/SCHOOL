import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(process.cwd(), "apps/web/src"),
      "server-only": resolve(process.cwd(), "tests/server-only.ts"),
      "@arclivo/app-generator/apk-integrity": resolve(
        process.cwd(),
        "packages/app-generator/src/android/apk-integrity.ts",
      ),
      "@arclivo/app-generator/assets": resolve(
        process.cwd(),
        "packages/app-generator/src/assets/image-assets.ts",
      ),
      "@arclivo/app-generator/builds": resolve(
        process.cwd(),
        "packages/app-generator/src/builds/build-engine.ts",
      ),
      "@arclivo/app-generator/signing": resolve(
        process.cwd(),
        "packages/app-generator/src/signing/keystore.ts",
      ),
      "@arclivo/app-generator/storage": resolve(
        process.cwd(),
        "packages/app-generator/src/storage/paths.ts",
      ),
      "@arclivo/app-generator/services": resolve(
        process.cwd(),
        "packages/app-generator/src/services/preview-builder.ts",
      ),
      "@arclivo/app-generator/repositories": resolve(
        process.cwd(),
        "packages/app-generator/src/repositories/white-label-repo.ts",
      ),
      "@arclivo/app-generator/pwa": resolve(
        process.cwd(),
        "packages/app-generator/src/pwa/manifest.ts",
      ),
      "@arclivo/app-generator/configuration": resolve(
        process.cwd(),
        "packages/app-generator/src/configuration/school-app-config.ts",
      ),
      "@arclivo/app-generator/releases": resolve(
        process.cwd(),
        "packages/app-generator/src/releases/release-policy.ts",
      ),
      "@arclivo/app-generator/installation": resolve(
        process.cwd(),
        "packages/app-generator/src/installation/device-detection.ts",
      ),
      "@arclivo/app-generator/artifacts": resolve(
        process.cwd(),
        "packages/app-generator/src/artifacts/index.ts",
      ),
      "@arclivo/app-generator/qr-codes": resolve(
        process.cwd(),
        "packages/app-generator/src/qr-codes/index.ts",
      ),
      "@arclivo/app-generator/analytics": resolve(
        process.cwd(),
        "packages/app-generator/src/analytics/index.ts",
      ),
      "@arclivo/app-generator/policies": resolve(
        process.cwd(),
        "packages/app-generator/src/policies/index.ts",
      ),
      "@arclivo/app-generator/notifications": resolve(
        process.cwd(),
        "packages/app-generator/src/notifications/index.ts",
      ),
      "@arclivo/app-generator": resolve(process.cwd(), "packages/app-generator/src/index.ts"),
    },
  },
  oxc: {
    jsx: {
      runtime: "automatic",
    },
  },
  test: {
    include: [
      "tests/qa/**/*.test.{ts,tsx}",
      "packages/**/*.test.{ts,tsx}",
      "apps/web/src/features/teacher-portal/**/*.test.{ts,tsx}",
      "apps/web/src/features/self-service/**/*.test.{ts,tsx}",
      "apps/web/src/features/operations/HostelWardenWorkspace.test.tsx",
      "apps/web/src/features/platform/**/*.test.{ts,tsx}",
      "apps/web/src/features/sales/**/*.test.{ts,tsx}",
      "apps/web/src/features/mobile-app-management/**/*.test.{ts,tsx}",
      "apps/web/src/features/marketing/**/*.test.{ts,tsx}",
      "apps/web/src/server/mobile/mobile-core.service.test.ts",
      "apps/web/src/server/mobile/teacher-dashboard-phase1.test.ts",
      "apps/web/src/server/marketing/**/*.test.ts",
      "apps/web/src/server/lms/**/*.test.ts",
      "apps/web/src/server/platform/**/*.test.ts",
      "apps/web/src/server/school/website-entitlements.test.ts",
      "apps/web/src/server/school/school-billing-gateway.service.test.ts",
      "apps/web/src/server/white-label/**/*.test.ts",
    ],
    environment: "jsdom",
    environmentOptions: {
      jsdom: { url: "http://localhost" },
    },
    setupFiles: ["./tests/setup.ts"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
