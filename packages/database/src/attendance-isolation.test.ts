import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const databaseUrl = process.env.TENANT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Phase 20 Attendance & Leave PostgreSQL RLS Isolation", () => {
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
      [schoolAId, `ATT-A-${suffix}`],
      [schoolBId, `ATT-B-${suffix}`],
    ] as const) {
      await prisma.$transaction(async (tx) => {
        await applyTenantContext(tx, { schoolId: id, requestId: `att-init-${suffix}` });
        await tx.school.create({
          data: { id, schoolCode: code, slug: code.toLowerCase(), name: code, status: "ACTIVE" },
        });
      });
    }
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("isolates attendance policies, shifts, and leave types across schools under PostgreSQL RLS", async () => {
    const leaveTypeAId = randomUUID();
    const policyAId = randomUUID();

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolAId, requestId: "att-write-a" });
      await tx.$executeRaw`
        INSERT INTO "leave_types" ("id", "school_id", "code", "name")
        VALUES (${leaveTypeAId}::uuid, ${schoolAId}::uuid, 'CL', 'Casual Leave')
      `;
      await tx.$executeRaw`
        INSERT INTO "attendance_policies" ("id", "school_id", "name")
        VALUES (${policyAId}::uuid, ${schoolAId}::uuid, 'Standard School Policy')
      `;
    });

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolBId, requestId: "att-read-b" });
      const types = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "leave_types" WHERE "id" = ${leaveTypeAId}::uuid`;
      const policies = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "attendance_policies" WHERE "id" = ${policyAId}::uuid`;
      expect(types).toHaveLength(0);
      expect(policies).toHaveLength(0);
    });

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolAId, requestId: "att-read-a" });
      const types = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "leave_types" WHERE "id" = ${leaveTypeAId}::uuid`;
      expect(types).toHaveLength(1);
    });
  });
});
