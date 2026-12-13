import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const databaseUrl = process.env.TENANT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("PostgreSQL tenant isolation with restricted runtime role", () => {
  let prisma: import("../../generated/client/client").PrismaClient;
  let pool: import("pg").Pool;
  let applyTenantContext: typeof import("./tenant-transaction").applyTenantContext;
  let withTenantTransaction: typeof import("./tenant-transaction").withTenantTransaction;
  let nextTenantNumber: typeof import("../numbering/number-series").nextTenantNumber;
  let schoolAId = "";
  let schoolBId = "";
  let schoolCId = "";
  let schoolACode = "";
  let schoolBCode = "";
  let schoolCCode = "";
  let schoolASlug = "";
  let schoolBSlug = "";
  let schoolCSlug = "";
  let branchAId = "";
  let branchBId = "";
  let sessionAId = "";
  let sessionBId = "";
  let contextA: import("./tenant-context").TenantContext;
  let contextB: import("./tenant-context").TenantContext;
  let contextC: import("./tenant-context").TenantContext;

  beforeAll(async () => {
    if (!databaseUrl) {
      throw new Error("TENANT_TEST_DATABASE_URL is required");
    }
    const [{ PrismaClient }, { PrismaPg }, { Pool }, tenant, numbering] = await Promise.all([
      import("../../generated/client/client"),
      import("@prisma/adapter-pg"),
      import("pg"),
      import("./tenant-transaction"),
      import("../numbering/number-series"),
    ]);
    pool = new Pool({ connectionString: databaseUrl, max: 10, connectionTimeoutMillis: 1500 });
    prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
    applyTenantContext = tenant.applyTenantContext;
    withTenantTransaction = tenant.withTenantTransaction;
    nextTenantNumber = numbering.nextTenantNumber;

    const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
    schoolAId = randomUUID();
    schoolBId = randomUUID();
    schoolCId = randomUUID();
    schoolACode = `TEST-A-${suffix}`;
    schoolBCode = `TEST-B-${suffix}`;
    schoolCCode = `TEST-C-${suffix}`;
    schoolASlug = `test-a-${suffix}`;
    schoolBSlug = `test-b-${suffix}`;
    schoolCSlug = `test-c-${suffix}`;
    contextA = { schoolId: schoolAId, requestId: `test:${suffix}:a` };
    contextB = { schoolId: schoolBId, requestId: `test:${suffix}:b` };
    contextC = { schoolId: schoolCId, requestId: `test:${suffix}:c` };

    for (const [schoolId, schoolCode, slug, name, context] of [
      [schoolAId, schoolACode, schoolASlug, "Tenant Isolation Test A", contextA],
      [schoolBId, schoolBCode, schoolBSlug, "Tenant Isolation Test B", contextB],
      [schoolCId, schoolCCode, schoolCSlug, "Tenant Isolation Test C", contextC],
    ] as const) {
      await prisma.$transaction(async (transaction) => {
        await applyTenantContext(transaction, context);
        await transaction.school.create({
          data: { id: schoolId, schoolCode, slug, name, status: "ACTIVE" },
        });
      });
    }

    branchAId = (
      await withTenantTransaction(prisma, contextA, (transaction) =>
        transaction.branch.create({
          data: { schoolId: schoolAId, code: "MAIN", name: "Test A Main", isActive: true },
          select: { id: true },
        }),
      )
    ).id;
    branchBId = (
      await withTenantTransaction(prisma, contextB, (transaction) =>
        transaction.branch.create({
          data: { schoolId: schoolBId, code: "MAIN", name: "Test B Main", isActive: true },
          select: { id: true },
        }),
      )
    ).id;
    sessionAId = (
      await withTenantTransaction(prisma, contextA, (transaction) =>
        transaction.academicSession.create({
          data: {
            schoolId: schoolAId,
            code: "TEST",
            name: "Test Session A",
            startDate: new Date("2026-01-01T00:00:00.000Z"),
            endDate: new Date("2026-12-31T00:00:00.000Z"),
            isCurrent: true,
            status: "ACTIVE",
          },
          select: { id: true },
        }),
      )
    ).id;
    sessionBId = (
      await withTenantTransaction(prisma, contextB, (transaction) =>
        transaction.academicSession.create({
          data: {
            schoolId: schoolBId,
            code: "TEST",
            name: "Test Session B",
            startDate: new Date("2026-01-01T00:00:00.000Z"),
            endDate: new Date("2026-12-31T00:00:00.000Z"),
            isCurrent: true,
            status: "ACTIVE",
          },
          select: { id: true },
        }),
      )
    ).id;
    contextA = { ...contextA, branchId: branchAId, academicSessionId: sessionAId };
    contextB = { ...contextB, branchId: branchBId, academicSessionId: sessionBId };
  });

  afterAll(async () => {
    if (!prisma) {
      return;
    }
    for (const [schoolId, context] of [
      [schoolAId, contextA],
      [schoolBId, contextB],
      [schoolCId, contextC],
    ] as const) {
      if (!schoolId || !context) {
        continue;
      }
      await withTenantTransaction(prisma, { schoolId }, async (transaction) => {
        await transaction.numberSeries.deleteMany({ where: { schoolId } });
        await transaction.domain.deleteMany({ where: { schoolId } });
        await transaction.academicSession.deleteMany({ where: { schoolId } });
        await transaction.branch.deleteMany({ where: { schoolId } });
        await transaction.school.delete({ where: { id: schoolId } });
      });
    }
    await prisma.$disconnect();
    await pool.end();
  });

  it("fails closed without context and blocks cross-tenant read, update, and delete", async () => {
    const unscoped = await prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT count(*)::bigint AS count FROM "schools"
    `;
    expect(unscoped[0]?.count).toBe(0n);

    await withTenantTransaction(prisma, contextA, async (transaction) => {
      const visibleSchools = await transaction.school.findMany({ select: { id: true } });
      expect(visibleSchools.map((school) => school.id)).toEqual([schoolAId]);
      expect(
        await transaction.school.updateMany({
          where: { id: schoolBId },
          data: { name: "Cross-tenant mutation attempt" },
        }),
      ).toMatchObject({ count: 0 });
      expect(await transaction.school.deleteMany({ where: { id: schoolBId } })).toMatchObject({
        count: 0,
      });
    });

    await expect(
      prisma.$transaction((transaction) =>
        transaction.school.create({
          data: {
            schoolCode: `NO-CONTEXT-${randomUUID().slice(0, 8)}`,
            slug: `no-context-${randomUUID().slice(0, 8)}`,
            name: "No context",
          },
        }),
      ),
    ).rejects.toBeDefined();
  });

  it("uses a restricted role and clears transaction-local context after rollback", async () => {
    const roles = await prisma.$queryRaw<
      Array<{
        is_superuser: boolean;
        bypass_rls: boolean;
        is_app_member: boolean;
        is_admin_member: boolean;
        is_migrator_member: boolean;
        owns_tenant_table: boolean;
      }>
    >`
      SELECT
        role.rolsuper AS is_superuser,
        role.rolbypassrls AS bypass_rls,
        pg_has_role(current_user, 'arclivo_app', 'member') AS is_app_member,
        pg_has_role(current_user, 'arclivo_platform_admin', 'member') AS is_admin_member,
        pg_has_role(current_user, 'arclivo_migrator', 'member') AS is_migrator_member,
        EXISTS (
          SELECT 1
          FROM pg_class AS relation
          WHERE relation.relname = 'schools'
            AND relation.relowner = (SELECT oid FROM pg_roles WHERE rolname = current_user)
        ) AS owns_tenant_table
      FROM pg_roles AS role
      WHERE role.rolname = current_user
    `;
    expect(roles[0]).toMatchObject({
      is_superuser: false,
      bypass_rls: false,
      is_app_member: true,
      is_admin_member: false,
      is_migrator_member: false,
      owns_tenant_table: false,
    });

    await expect(
      prisma.$transaction(async (transaction) => {
        await applyTenantContext(transaction, contextA);
        throw new Error("rollback tenant context check");
      }),
    ).rejects.toThrow("rollback tenant context check");

    const context = await prisma.$queryRaw<Array<{ school_id: string | null }>>`
      SELECT NULLIF(current_setting('app.current_school_id', true), '') AS school_id
    `;
    expect(context[0]?.school_id).toBeNull();
  });

  it("isolates concurrent requests and rejects cross-school foreign keys", async () => {
    const [schoolA, schoolB] = await Promise.all([
      withTenantTransaction(prisma, contextA, async (transaction) => {
        const rows = await transaction.$queryRaw<Array<{ school_id: string }>>`
          SELECT current_setting('app.current_school_id') AS school_id
        `;
        return rows[0]?.school_id;
      }),
      withTenantTransaction(prisma, contextB, async (transaction) => {
        const rows = await transaction.$queryRaw<Array<{ school_id: string }>>`
          SELECT current_setting('app.current_school_id') AS school_id
        `;
        return rows[0]?.school_id;
      }),
    ]);
    expect(schoolA).toBe(schoolAId);
    expect(schoolB).toBe(schoolBId);

    await expect(
      withTenantTransaction(prisma, contextA, (transaction) =>
        transaction.fileAsset.create({
          data: {
            schoolId: schoolAId,
            branchId: branchBId,
            originalFilename: "foreign-branch.pdf",
            storageKey: `private/schools/${schoolAId}/documents/${randomUUID()}`,
            mimeType: "application/pdf",
            sizeBytes: 10n,
            category: "DOCUMENTS",
            visibility: "PRIVATE",
          },
        }),
      ),
    ).rejects.toBeDefined();
  });

  it("enforces global uniqueness and single active-primary/current records", async () => {
    await expect(
      withTenantTransaction(prisma, contextC, (transaction) =>
        transaction.school.create({
          data: {
            id: schoolCId,
            schoolCode: schoolACode,
            slug: `duplicate-${randomUUID().slice(0, 8)}`,
            name: "Duplicate code",
          },
        }),
      ),
    ).rejects.toBeDefined();

    const sharedHostname = `${schoolASlug}.arclivo.org`;
    await withTenantTransaction(prisma, contextA, (transaction) =>
      transaction.domain.create({
        data: {
          schoolId: schoolAId,
          hostname: sharedHostname,
          normalizedHostname: sharedHostname.toLowerCase(),
          type: "CUSTOM",
          verificationStatus: "PENDING",
        },
      }),
    );
    await expect(
      withTenantTransaction(prisma, contextB, (transaction) =>
        transaction.domain.create({
          data: {
            schoolId: schoolBId,
            hostname: sharedHostname,
            normalizedHostname: sharedHostname.toLowerCase(),
            type: "CUSTOM",
            verificationStatus: "PENDING",
          },
        }),
      ),
    ).rejects.toBeDefined();

    await withTenantTransaction(prisma, contextA, (transaction) =>
      transaction.branch.create({
        data: {
          schoolId: schoolAId,
          code: "PRIMARY-1",
          name: "Primary branch",
          isPrimary: true,
          isActive: true,
        },
      }),
    );
    await expect(
      withTenantTransaction(prisma, contextA, (transaction) =>
        transaction.branch.create({
          data: {
            schoolId: schoolAId,
            code: "PRIMARY-2",
            name: "Second primary branch",
            isPrimary: true,
            isActive: true,
          },
        }),
      ),
    ).rejects.toBeDefined();

    await expect(
      withTenantTransaction(prisma, contextA, (transaction) =>
        transaction.academicSession.create({
          data: {
            schoolId: schoolAId,
            code: "SECOND",
            name: "Second current session",
            startDate: new Date("2027-01-01T00:00:00.000Z"),
            endDate: new Date("2027-12-31T00:00:00.000Z"),
            isCurrent: true,
            status: "ACTIVE",
          },
        }),
      ),
    ).rejects.toBeDefined();
  });

  it("allocates distinct tenant numbers under concurrent transactions", async () => {
    const numbers = await Promise.all(
      Array.from({ length: 20 }, () =>
        withTenantTransaction(prisma, contextA, (transaction) =>
          nextTenantNumber(transaction, contextA, {
            seriesKey: "TEST-CONCURRENT",
            prefix: "TST-",
            padding: 4,
          }),
        ),
      ),
    );
    expect(new Set(numbers).size).toBe(numbers.length);
    expect(numbers).toContain("TST-0001");
    expect(numbers).toContain("TST-0020");
  });
});
