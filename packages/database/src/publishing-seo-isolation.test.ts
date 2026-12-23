import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";

const canRunDbTests =
  process.env.RUN_DB_TESTS === "1" && Boolean(process.env.TENANT_TEST_DATABASE_URL);

describe.skipIf(!canRunDbTests)("Phase 15 Publishing, SEO & Analytics PostgreSQL RLS Isolation", () => {
  it("isolates website SEO settings and daily analytics strictly per school_id", async () => {
    const { getPrismaClient } = await import("@arclivo/database/client");
    const { applyTenantContext } = await import("@arclivo/database/tenant");
    const prisma = getPrismaClient();

    const schoolA = randomUUID();
    const schoolB = randomUUID();

    const rollback = new Error("Roll back fictional website fixtures");
    await expect(prisma.$transaction(async (tx) => {
      for (const id of [schoolA, schoolB]) {
        await applyTenantContext(tx, { schoolId: id });
        await tx.school.create({ data: {
          id, schoolCode: `SEO-${id.slice(0, 12)}`, slug: `seo-${id}`, name: "Website QA school", status: "ACTIVE",
        } });
      }
      await applyTenantContext(tx, { schoolId: schoolA });
      const website = await tx.website.create({ data: { schoolId: schoolA } });
      await tx.$executeRaw`
        INSERT INTO "website_seo_settings" ("id", "school_id", "website_id")
        VALUES (${randomUUID()}::uuid, ${schoolA}::uuid, ${website.id}::uuid)
      `;
      await tx.$executeRaw`
        INSERT INTO "website_analytics_daily" ("id", "school_id", "website_id", "metric_date", "page_path")
        VALUES (${randomUUID()}::uuid, ${schoolA}::uuid, ${website.id}::uuid, CURRENT_DATE, '/')
      `;
      const readSettings = () => tx.$queryRaw`
        SELECT "school_id" FROM "website_seo_settings" WHERE "school_id" = ${schoolA}::uuid
      `;
      const readAnalytics = () => tx.$queryRaw`
        SELECT "school_id" FROM "website_analytics_daily" WHERE "school_id" = ${schoolA}::uuid
      `;
      expect(await readSettings()).toEqual([{ school_id: schoolA }]);
      expect(await readAnalytics()).toEqual([{ school_id: schoolA }]);
      await applyTenantContext(tx, { schoolId: schoolB });
      expect(await readSettings()).toEqual([]);
      expect(await readAnalytics()).toEqual([]);
      throw rollback;
    })).rejects.toBe(rollback);
  });
});
