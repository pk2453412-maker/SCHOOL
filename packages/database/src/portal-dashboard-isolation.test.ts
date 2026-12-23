import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openIsolatedFixtureClient } from "./test-support/isolated-fixtures";

const databaseUrl = process.env.TENANT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Phase 16 portal workspace, preferences & notifications RLS isolation", () => {
  let prisma: import("../generated/client/client").PrismaClient;
  let pool: import("pg").Pool;
  let applyTenantContext: typeof import("./tenant/tenant-transaction").applyTenantContext;
  let fixtures: Awaited<ReturnType<typeof openIsolatedFixtureClient>> | undefined;

  let schoolAId = "";
  let schoolBId = "";
  let branchAId = "";
  let branchBId = "";
  let userAId = "";
  let userBId = "";
  let membershipAId = "";
  let membershipBId = "";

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
    fixtures = await openIsolatedFixtureClient(databaseUrl);

    const suffix = randomUUID().replace(/-/g, "").slice(0, 10);
    schoolAId = randomUUID();
    schoolBId = randomUUID();
    branchAId = randomUUID();
    branchBId = randomUUID();
    userAId = randomUUID();
    userBId = randomUUID();
    membershipAId = randomUUID();
    membershipBId = randomUUID();

    await fixtures.client.$transaction(async (tx) => {
      for (const [id, code, slug, name] of [
        [schoolAId, `P16A-${suffix}`, `p16-a-${suffix}`, "Phase 16 School A"],
        [schoolBId, `P16B-${suffix}`, `p16-b-${suffix}`, "Phase 16 School B"],
      ] as const) {
        await tx.school.create({ data: { id, schoolCode: code, slug, name, status: "ACTIVE" } });
      }
      await tx.user.createMany({ data: [
        { id: userAId, email: `p16-a-${suffix}@example.test`, normalizedEmail: `p16-a-${suffix}@example.test`, displayName: "User A", status: "ACTIVE" },
        { id: userBId, email: `p16-b-${suffix}@example.test`, normalizedEmail: `p16-b-${suffix}@example.test`, displayName: "User B", status: "ACTIVE" },
      ] });
      await tx.branch.create({
        data: { id: branchAId, schoolId: schoolAId, code: "MAIN", name: "Branch A", isPrimary: true, isActive: true },
      });
      await tx.schoolMembership.create({
        data: { id: membershipAId, userId: userAId, schoolId: schoolAId, membershipType: "SCHOOL_OWNER", status: "ACTIVE" },
      });
      await tx.branch.create({
        data: { id: branchBId, schoolId: schoolBId, code: "MAIN", name: "Branch B", isPrimary: true, isActive: true },
      });
      await tx.schoolMembership.create({
        data: { id: membershipBId, userId: userBId, schoolId: schoolBId, membershipType: "SCHOOL_OWNER", status: "ACTIVE" },
      });
    });
  });

  afterAll(async () => {
    try {
      for (const schoolId of [schoolAId, schoolBId].filter(Boolean)) {
        await fixtures?.client.$transaction(async (tx) => {
          await tx.$executeRaw`DELETE FROM "school_notifications" WHERE "school_id" = ${schoolId}::uuid`;
          await tx.$executeRaw`DELETE FROM "user_workspace_preferences" WHERE "school_id" = ${schoolId}::uuid`;
          await tx.schoolMembership.deleteMany({ where: { schoolId } });
          await tx.branch.deleteMany({ where: { schoolId } });
          await tx.school.deleteMany({ where: { id: schoolId } });
        });
      }
      await fixtures?.client.user.deleteMany({ where: { id: { in: [userAId, userBId].filter(Boolean) } } });
    } finally {
      await prisma?.$disconnect();
      await pool?.end();
      await fixtures?.close();
    }
  });

  it("isolates school notifications across schools and recipients", async () => {
    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, {
        schoolId: schoolAId,
        actorId: userAId,
        actorMembershipId: membershipAId,
      });
      await tx.$executeRaw`
        INSERT INTO "school_notifications" ("id", "school_id", "recipient_user_id", "category", "title", "body")
        VALUES (${randomUUID()}::uuid, ${schoolAId}::uuid, ${userAId}::uuid, 'school_admin', 'Private A', 'Tenant A only')
      `;
    });

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, {
        schoolId: schoolBId,
        actorId: userBId,
        actorMembershipId: membershipBId,
      });
      const rows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "school_notifications" WHERE "school_id" = ${schoolAId}::uuid
      `;
      expect(rows).toHaveLength(0);
    });
  });

  it("rejects cross-school branch references in user_workspace_preferences", async () => {
    await expect(
      prisma.$transaction(async (tx) => {
        await applyTenantContext(tx, {
          schoolId: schoolAId,
          actorId: userAId,
          actorMembershipId: membershipAId,
        });
        await tx.$executeRaw`
          INSERT INTO "user_workspace_preferences" ("id", "user_id", "school_id", "selected_branch_id")
          VALUES (${randomUUID()}::uuid, ${userAId}::uuid, ${schoolAId}::uuid, ${branchBId}::uuid)
        `;
      }),
    ).rejects.toBeDefined();
  });
});
