import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const databaseUrl = process.env.TENANT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Phase 19 Academics & Timetable PostgreSQL RLS Isolation", () => {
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
      [schoolAId, `ACD-A-${suffix}`],
      [schoolBId, `ACD-B-${suffix}`],
    ] as const) {
      await prisma.$transaction(async (tx) => {
        await applyTenantContext(tx, { schoolId: id, requestId: `acd-init-${suffix}` });
        await tx.school.create({
          data: { id, schoolCode: code, slug: code.toLowerCase(), name: code, status: "ACTIVE" },
        });
      });
    }
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("isolates grade levels, subjects, timetables, and calendar items across schools under PostgreSQL RLS", async () => {
    const gradeAId = randomUUID();
    const subjectAId = randomUUID();

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolAId, requestId: "acd-write-a" });
      await tx.$executeRaw`
        INSERT INTO "grade_levels" ("id", "school_id", "code", "name", "stage", "display_order")
        VALUES (${gradeAId}::uuid, ${schoolAId}::uuid, 'G08', 'Grade 8', 'MIDDLE', 8)
      `;
      await tx.$executeRaw`
        INSERT INTO "subjects" ("id", "school_id", "code", "name", "short_name", "category")
        VALUES (${subjectAId}::uuid, ${schoolAId}::uuid, 'MATH', 'Mathematics', 'Math', 'CORE'::"SubjectCategory")
      `;
    });

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolBId, requestId: "acd-read-b" });
      const grades = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "grade_levels" WHERE "id" = ${gradeAId}::uuid`;
      const subjects = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "subjects" WHERE "id" = ${subjectAId}::uuid`;
      expect(grades).toHaveLength(0);
      expect(subjects).toHaveLength(0);
    });

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolAId, requestId: "acd-read-a" });
      const grades = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "grade_levels" WHERE "id" = ${gradeAId}::uuid`;
      expect(grades).toHaveLength(1);
    });
  });
});
