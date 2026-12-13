import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const databaseUrl = process.env.TENANT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Phase 18 HRMS PostgreSQL RLS Isolation", () => {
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
      [schoolAId, `HRM-A-${suffix}`],
      [schoolBId, `HRM-B-${suffix}`],
    ] as const) {
      await prisma.$transaction(async (tx) => {
        await applyTenantContext(tx, { schoolId: id, requestId: `hrm-init-${suffix}` });
        await tx.school.create({
          data: { id, schoolCode: code, slug: code.toLowerCase(), name: code, status: "ACTIVE" },
        });
      });
    }
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("isolates employees, teacher profiles, compensation, bank details, and recruitment across schools", async () => {
    const deptAId = randomUUID();
    const empAId = randomUUID();
    const compAId = randomUUID();
    const candAId = randomUUID();

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolAId, requestId: "hrm-write-a" });
      await tx.$executeRaw`
        INSERT INTO "hr_departments" ("id", "school_id", "code", "name")
        VALUES (${deptAId}::uuid, ${schoolAId}::uuid, 'MATH', 'Mathematics')
      `;
      await tx.$executeRaw`
        INSERT INTO "employees" (
          "id", "school_id", "employee_code", "first_name", "last_name",
          "display_name", "normalized_name", "is_teacher", "joining_date", "status", "current_department_id"
        ) VALUES (
          ${empAId}::uuid, ${schoolAId}::uuid, 'EMP-000001', 'Meera', 'Rao',
          'Meera Rao', 'meera rao', true, CURRENT_DATE, 'ACTIVE'::"EmployeeLifecycleStatus", ${deptAId}::uuid
        )
      `;
      await tx.$executeRaw`
        INSERT INTO "employee_compensations" (
          "id", "school_id", "employee_id", "effective_from", "earnings_total_minor", "estimated_net_minor",
          "components_snapshot", "revision_reason"
        ) VALUES (
          ${compAId}::uuid, ${schoolAId}::uuid, ${empAId}::uuid, CURRENT_DATE,
          '5000000', '5000000', '[]'::jsonb, 'Initial offer structure'
        )
      `;
      await tx.$executeRaw`
        INSERT INTO "employee_bank_details" (
          "id", "school_id", "employee_id", "account_holder_name", "bank_name",
          "account_number_encrypted", "account_last4", "routing_code_encrypted", "routing_last4"
        ) VALUES (
          ${randomUUID()}::uuid, ${schoolAId}::uuid, ${empAId}::uuid, 'Meera Rao', 'Demo National Bank',
          'enc:v1:iv:tag:ct', '4321', 'enc:v1:iv:tag:ct', '0009'
        )
      `;
      await tx.$executeRaw`
        INSERT INTO "recruitment_candidates" (
          "id", "school_id", "candidate_code", "full_name", "email", "phone", "stage"
        ) VALUES (
          ${candAId}::uuid, ${schoolAId}::uuid, 'CAN-0001', 'Ritu Sen', 'ritu@example.test', '+15550109001', 'SHORTLISTED'::"RecruitmentPipelineStage"
        )
      `;
    });

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolBId, requestId: "hrm-read-b" });

      const foreignEmps = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "employees" WHERE "school_id" = ${schoolAId}::uuid
      `;
      expect(foreignEmps).toHaveLength(0);

      const foreignComp = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "employee_compensations" WHERE "school_id" = ${schoolAId}::uuid
      `;
      expect(foreignComp).toHaveLength(0);

      const foreignBank = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "employee_bank_details" WHERE "school_id" = ${schoolAId}::uuid
      `;
      expect(foreignBank).toHaveLength(0);

      const foreignCandidates = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "recruitment_candidates" WHERE "school_id" = ${schoolAId}::uuid
      `;
      expect(foreignCandidates).toHaveLength(0);
    });
  });
});
