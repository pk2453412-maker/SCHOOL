import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const databaseUrl = process.env.TENANT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Phase 22 Examinations, Marks, Grading & Results PostgreSQL RLS Isolation", () => {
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
      [schoolAId, `EXM-A-${suffix}`],
      [schoolBId, `EXM-B-${suffix}`],
    ] as const) {
      await prisma.$transaction(async (tx) => {
        await applyTenantContext(tx, { schoolId: id, requestId: `exm-init-${suffix}` });
        await tx.school.create({
          data: { id, schoolCode: code, slug: code.toLowerCase(), name: code, status: "ACTIVE" },
        });
      });
    }
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("isolates exam types, grading scales, examination policies, and report card templates across schools under FORCE RLS", async () => {
    const examTypeAId = randomUUID();
    const scaleAId = randomUUID();
    const policyAId = randomUUID();
    const templateAId = randomUUID();

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolAId, requestId: "exm-write-a" });
      await tx.$executeRaw`
        INSERT INTO "examination_types" ("id", "school_id", "code", "name", "updated_at")
        VALUES (${examTypeAId}::uuid, ${schoolAId}::uuid, 'ANNUAL', 'Annual Examination', CURRENT_TIMESTAMP)
      `;
      await tx.$executeRaw`
        INSERT INTO "grading_scales" ("id", "school_id", "code", "name", "updated_at")
        VALUES (${scaleAId}::uuid, ${schoolAId}::uuid, 'CBSE_LIKE', '100-Point Grading Scale', CURRENT_TIMESTAMP)
      `;
      await tx.$executeRaw`
        INSERT INTO "examination_policies" ("id", "school_id", "code", "name")
        VALUES (${policyAId}::uuid, ${schoolAId}::uuid, 'STD_POLICY', 'Standard Passing Policy')
      `;
      await tx.$executeRaw`
        INSERT INTO "report_card_templates" ("id", "school_id", "template_key", "name", "updated_at")
        VALUES (${templateAId}::uuid, ${schoolAId}::uuid, 'MODERN_ACADEMIC', 'Modern Academic Report Card', CURRENT_TIMESTAMP)
      `;
    });

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolBId, requestId: "exm-read-b" });
      const types = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "examination_types" WHERE "id" = ${examTypeAId}::uuid`;
      const scales = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "grading_scales" WHERE "id" = ${scaleAId}::uuid`;
      const policies = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "examination_policies" WHERE "id" = ${policyAId}::uuid`;
      const templates = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "report_card_templates" WHERE "id" = ${templateAId}::uuid`;
      expect(types).toHaveLength(0);
      expect(scales).toHaveLength(0);
      expect(policies).toHaveLength(0);
      expect(templates).toHaveLength(0);
    });

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolAId, requestId: "exm-read-a" });
      const types = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "examination_types" WHERE "id" = ${examTypeAId}::uuid`;
      const scales = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "grading_scales" WHERE "id" = ${scaleAId}::uuid`;
      expect(types).toHaveLength(1);
      expect(scales).toHaveLength(1);
    });
  });
});
