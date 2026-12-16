import { createHash, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const databaseUrl = process.env.PLATFORM_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("school provisioning with restricted platform role", () => {
  let prisma: import("../../generated/client/client").PrismaClient;
  let pool: import("pg").Pool;
  let provisionSchool: typeof import("./school-provisioning").provisionSchool;
  let provisionSchoolInTransaction: typeof import("./school-provisioning").provisionSchoolInTransaction;

  beforeAll(async () => {
    if (!databaseUrl) {
      throw new Error("PLATFORM_TEST_DATABASE_URL is required");
    }
    const [{ PrismaClient }, { PrismaPg }, { Pool }, provisioning] = await Promise.all([
      import("../../generated/client/client"),
      import("@prisma/adapter-pg"),
      import("pg"),
      import("./school-provisioning"),
    ]);
    pool = new Pool({ connectionString: databaseUrl, max: 10, connectionTimeoutMillis: 1500 });
    prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
    provisionSchool = provisioning.provisionSchool;
    provisionSchoolInTransaction = provisioning.provisionSchoolInTransaction;
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.$disconnect();
      await pool.end();
    }
  });

  it("rolls back all provisioning writes and treats duplicate requests idempotently", async () => {
    const idempotencyKey = `rollback-${randomUUID()}`;
    const input = {
      idempotencyKey,
      school: {
        name: "Provisioning Rollback Fixture",
        schoolType: "PRIVATE",
        city: "Test City",
        countryCode: "US",
      },
      academicSession: {
        name: "2026-2027",
        code: "2026-27",
        startDate: "2026-08-01",
        endDate: "2027-07-31",
      },
    };
    let provisionedSchoolId = "";

    await expect(
      prisma.$transaction(async (transaction) => {
        const first = await provisionSchoolInTransaction(transaction, input, {
          platformDomain: "schools.arclivo.test",
          allowDevelopmentHostnames: true,
        });
        const retry = await provisionSchoolInTransaction(transaction, input, {
          platformDomain: "schools.arclivo.test",
          allowDevelopmentHostnames: true,
        });
        provisionedSchoolId = first.schoolId;
        expect(retry).toEqual(first);
        throw new Error("force provisioning rollback");
      }),
    ).rejects.toThrow("force provisioning rollback");

    const requestKey = createHash("sha256").update(idempotencyKey).digest("hex");
    expect(await prisma.provisioningRequest.findUnique({ where: { requestKey } })).toBeNull();
    expect(await prisma.school.findUnique({ where: { id: provisionedSchoolId } })).toBeNull();
  });

  it("persists explicit school identity, campuses, region, session, and brand as one rollback-safe unit", async () => {
    const idempotencyKey = `explicit-school-${randomUUID()}`;
    const schoolCode = `TEST-${randomUUID().slice(0, 8)}`.toUpperCase();
    const slug = `provision-${randomUUID().slice(0, 10)}`;
    let createdId = "";

    await expect(
      prisma.$transaction(async (transaction) => {
        const created = await provisionSchoolInTransaction(
          transaction,
          {
            idempotencyKey,
            school: {
              name: "Explicit Provisioning Fixture",
              schoolCode,
              slug,
              city: "Patna",
              stateProvince: "Bihar",
              countryCode: "IN",
              timezone: "Asia/Kolkata",
              currency: "INR",
              tagline: "Learn Today. Lead Tomorrow.",
              brandColors: { primary: "#172554", secondary: "#3156D8", accent: "#D4A853" },
              branchName: "Main Campus",
              branchCode: "MAIN",
              additionalBranches: [{ name: "East Campus", code: "EAST" }],
            },
            academicSession: {
              name: "2026–2027",
              code: "2026-27",
              startDate: "2026-04-01",
              endDate: "2027-03-31",
            },
          },
          { platformDomain: "schools.arclivo.test", allowDevelopmentHostnames: true },
        );
        createdId = created.schoolId;

        expect(created).toMatchObject({ schoolCode, slug });
        expect(await transaction.branch.count({ where: { schoolId: created.schoolId } })).toBe(2);
        expect(
          await transaction.academicSession.findFirst({
            where: { schoolId: created.schoolId, isCurrent: true },
            select: { code: true },
          }),
        ).toEqual({ code: "2026-27" });
        expect(
          await transaction.websiteTheme.findUnique({
            where: { schoolId: created.schoolId },
            select: { colors: true },
          }),
        ).toEqual({ colors: { primary: "#172554", secondary: "#3156D8", accent: "#D4A853" } });
        throw new Error("rollback explicit provisioning fixture");
      }),
    ).rejects.toThrow("rollback explicit provisioning fixture");

    expect(createdId).not.toBe("");
    expect(await prisma.school.findUnique({ where: { id: createdId } })).toBeNull();
  });

  it("deduplicates concurrent provisioning attempts using one stable test fixture", async () => {
    const input = {
      idempotencyKey: "phase7-concurrent-provisioning-fixture-v1",
      school: {
        name: "Phase 3 Concurrent Provisioning Fixture",
        schoolType: "PRIVATE",
        city: "Test City",
        countryCode: "US",
      },
      academicSession: {
        name: "2026-2027",
        code: "2026-27",
        startDate: "2026-08-01",
        endDate: "2027-07-31",
      },
    };
    const options = {
      platformDomain: "schools.arclivo.test",
      allowDevelopmentHostnames: true,
    };
    const [first, retry] = await Promise.all([
      provisionSchool(prisma, input, options),
      provisionSchool(prisma, input, options),
    ]);

    expect(retry).toEqual(first);
    const requestKey = createHash("sha256").update(input.idempotencyKey).digest("hex");
    const request = await prisma.provisioningRequest.findUnique({ where: { requestKey } });
    expect(request).toMatchObject({
      schoolId: first.schoolId,
      status: "COMPLETED",
      storageStatus: "PENDING",
    });
    expect(
      await prisma.schoolFeatureOverride.count({ where: { schoolId: first.schoolId } }),
    ).toBeGreaterThan(0);
    expect(
      await prisma.academicSession.findFirst({
        where: { schoolId: first.schoolId, isCurrent: true },
        select: { code: true, status: true, isLocked: true },
      }),
    ).toEqual({ code: "2026-27", status: "ACTIVE", isLocked: false });
    const websitePages = await prisma.websitePage.findMany({
      where: { schoolId: first.schoolId },
      select: { status: true },
    });
    expect(websitePages).toHaveLength(20);
    expect(websitePages.every((page) => page.status === "DRAFT")).toBe(true);
  });
});
