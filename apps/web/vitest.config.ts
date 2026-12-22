import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  root: __dirname,
  test: {
    environment: "node",
    include: [
      "src/server/mobile/*.test.ts",
      "src/features/self-service/*.test.ts",
      "src/features/teacher-portal/*.test.ts",
    ],
  },
  resolve: {
    alias: {
      "server-only": path.resolve(__dirname, "src/server/mobile/server-only.shim.ts"),
      "@": path.resolve(__dirname, "src"),
      "@arclivo/api-client": path.resolve(__dirname, "../../packages/api-client/src/index.ts"),
      "@arclivo/portal-core": path.resolve(__dirname, "../../packages/portal-core/src/index.ts"),
      "@arclivo/database/client": path.resolve(__dirname, "../../packages/database/src/client.ts"),
      "@arclivo/database/tenant": path.resolve(__dirname, "../../packages/database/src/tenant/index.ts"),
      "@arclivo/database/audit": path.resolve(__dirname, "../../packages/database/src/audit/audit-service.ts"),
      "@arclivo/database/features": path.resolve(__dirname, "../../packages/database/src/features/feature-entitlements.ts"),
      "@arclivo/database/settings": path.resolve(__dirname, "../../packages/database/src/settings/school-settings.ts"),
      "@arclivo/permissions/server": path.resolve(__dirname, "../../packages/permissions/src/index.ts"),
      "@arclivo/permissions": path.resolve(__dirname, "../../packages/permissions/src/index.ts"),
      "@arclivo/auth": path.resolve(__dirname, "../../packages/auth/src/index.ts"),
      "@arclivo/cache": path.resolve(__dirname, "../../packages/cache/src/index.ts"),
      "@arclivo/attendance/schemas": path.resolve(__dirname, "../../packages/attendance/src/schemas/index.ts"),
      "@arclivo/attendance": path.resolve(__dirname, "../../packages/attendance/src/index.ts"),
      "@arclivo/lms/schemas": path.resolve(__dirname, "../../packages/lms/src/schemas/index.ts"),
      "@arclivo/lms": path.resolve(__dirname, "../../packages/lms/src/index.ts"),
    },
  },
});
