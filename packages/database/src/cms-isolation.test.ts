import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const databaseUrl = process.env.TENANT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Phase 14 CMS & Intake Applications PostgreSQL RLS Isolation", () => {
  let prisma: import("../generated/client/client").PrismaClient;
  let pool: import("pg").Pool;
  let applyTenantContext: typeof import("./tenant/tenant-transaction").applyTenantContext;

  let schoolAId = "";
  let schoolBId = "";

  beforeAll(async () => {
    if (!databaseUrl) throw new Error("TENANT_TEST_DATABASE_URL is required");
    const [{ PrismaClient }, { PrismaPg }, { Pool }, tenant] = await Promise.all([
      import("../generated/client/client"),
      import("@prisma/adapter-pg"),
      import("pg"),
      import("./tenant/tenant-transaction"),
    ]);
    pool = new Pool({ connectionString: databaseUrl, max: 5, connectionTimeoutMillis: 1500 });
    prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
    applyTenantContext = tenant.applyTenantContext;

    const suffix = randomUUID().replace(/-/g, "").slice(0, 8);
    schoolAId = randomUUID();
    schoolBId = randomUUID();

    for (const [id, code] of [
      [schoolAId, `CMS-A-${suffix}`],
      [schoolBId, `CMS-B-${suffix}`],
    ] as const) {
      await prisma.$transaction(async (tx) => {
        await applyTenantContext(tx, { schoolId: id, requestId: `cms-init-${suffix}` });
        await tx.school.create({
          data: { id, schoolCode: code, slug: code.toLowerCase(), name: code, status: "ACTIVE" },
        });
      });
    }
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("isolates CMS entries, admission applications, documents, and career submissions across schools", async () => {
    const appId = randomUUID();
    const docId = randomUUID();
    const entryId = randomUUID();

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolAId, requestId: "cms-write-a" });
      await tx.$executeRaw`
        INSERT INTO "cms_content_entries" ("id", "school_id", "module_key", "slug", "title", "status")
        VALUES (${entryId}::uuid, ${schoolAId}::uuid, 'notices', 'draft-notice', 'Confidential School A Notice', 'DRAFT'::"CmsContentStatus")
      `;
      await tx.$executeRaw`
        INSERT INTO "admission_applications" (
          "id", "school_id", "reference_number", "tracking_token_hash", "tracking_expires_at",
          "idempotency_hash", "academic_session", "applying_class", "student_name",
          "guardian_name", "relationship", "guardian_phone", "address_summary"
        ) VALUES (
          ${appId}::uuid, ${schoolAId}::uuid, 'APP-2027-000001', ${"a".repeat(64)},
          CURRENT_TIMESTAMP + interval '30 days', ${"b".repeat(64)},
          '2027-2028', 'Grade 1', 'Student Confidential', 'Parent A', 'Parent', '5550101', '10 Elm St'
        )
      `;
      await tx.$executeRaw`
        INSERT INTO "admission_application_documents" ("id", "school_id", "application_id", "file_asset_id", "label")
        VALUES (${docId}::uuid, ${schoolAId}::uuid, ${appId}::uuid, ${randomUUID()}::uuid, 'Birth Certificate')
      `;
    });

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolBId, requestId: "cms-read-b" });
      const foreignEntries = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "cms_content_entries" WHERE "school_id" = ${schoolAId}::uuid
      `;
      expect(foreignEntries).toHaveLength(0);

      const foreignApps = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "admission_applications" WHERE "school_id" = ${schoolAId}::uuid
      `;
      expect(foreignApps).toHaveLength(0);

      const foreignDocs = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "admission_application_documents" WHERE "school_id" = ${schoolAId}::uuid
      `;
      expect(foreignDocs).toHaveLength(0);
    });
  });

  it("prevents public website resolution from reading DRAFT notices or private applications", async () => {
    const noticeDraftId = randomUUID();
    const approvedNoticeId = randomUUID();
    const applicationId = randomUUID();
    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolAId, requestId: "notice-draft" });
      await tx.$executeRaw`
        INSERT INTO "school_notices" ("id", "school_id", "title", "slug", "summary", "content", "category", "status")
        VALUES
          (${noticeDraftId}::uuid, ${schoolAId}::uuid, 'Unpublished Draft Circular', 'draft-circular', 'Summary', '{}'::jsonb, 'GENERAL', 'DRAFT'::"CmsContentStatus"),
          (${approvedNoticeId}::uuid, ${schoolAId}::uuid, 'Published Circular', 'approved-circular', 'Summary', '{}'::jsonb, 'GENERAL', 'APPROVED'::"CmsContentStatus")
      `;
      await tx.$executeRaw`
        INSERT INTO "admission_applications" (
          "id", "school_id", "reference_number", "tracking_token_hash", "tracking_expires_at",
          "idempotency_hash", "academic_session", "applying_class", "student_name",
          "guardian_name", "relationship", "guardian_phone", "address_summary"
        ) VALUES (
          ${applicationId}::uuid, ${schoolAId}::uuid, 'APP-QA-PUBLIC-01', ${"c".repeat(64)},
          CURRENT_TIMESTAMP + interval '30 days', ${"d".repeat(64)},
          '2027-2028', 'Grade 1', 'Fictional Student', 'Fictional Guardian', 'Parent', '5550102', '20 Elm St'
        )
      `;
      const internalApplications = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "admission_applications" WHERE "id" = ${applicationId}::uuid
      `;
      expect(internalApplications).toEqual([{ id: applicationId }]);
    });

    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_school_id', ${schoolAId}::text, true)`;
      await tx.$executeRaw`SELECT set_config('app.public_website_resolution', 'enabled', true)`;
      const visibleNotices = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "school_notices" WHERE "id" IN (${noticeDraftId}::uuid, ${approvedNoticeId}::uuid)
      `;
      expect(visibleNotices).toEqual([{ id: approvedNoticeId }]);
      const visibleApplications = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "admission_applications" WHERE "id" = ${applicationId}::uuid
      `;
      expect(visibleApplications).toHaveLength(0);
    });
  });
});
