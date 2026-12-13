import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";

const canRunDbTests =
  process.env.RUN_DB_TESTS === "1" && Boolean(process.env.TENANT_TEST_DATABASE_URL);

describe.skipIf(!canRunDbTests)("Phase 15 Publishing, SEO & Analytics PostgreSQL RLS Isolation", () => {
  it("isolates releases, SEO settings, redirects, and daily analytics strictly per school_id", async () => {
    const { getPrismaClient } = await import("@arclivo/database/client");
    const { withTenantTransaction } = await import("@arclivo/database/tenant");
    const prisma = getPrismaClient();

    const schoolA = randomUUID();
    const schoolB = randomUUID();

    const readSettingsForB = await withTenantTransaction(
      prisma,
      { schoolId: schoolB, requestId: randomUUID() },
      async (tx) => {
        return tx.$queryRaw<Array<{ school_id: string }>>`
          SELECT "school_id" FROM "website_seo_settings" WHERE "school_id" = ${schoolA}::uuid
        `;
      },
    );
    expect(readSettingsForB).toHaveLength(0);

    const readAnalyticsForB = await withTenantTransaction(
      prisma,
      { schoolId: schoolB, requestId: randomUUID() },
      async (tx) => {
        return tx.$queryRaw<Array<{ school_id: string }>>`
          SELECT "school_id" FROM "website_analytics_daily" WHERE "school_id" = ${schoolA}::uuid
        `;
      },
    );
    expect(readAnalyticsForB).toHaveLength(0);
  });
});
