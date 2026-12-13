import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const databaseUrl = process.env.TENANT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Phase 29 mobile policies, sync operations & security RLS isolation", () => {
  let prisma: import("../generated/client/client").PrismaClient;
  let pool: import("pg").Pool;
  let applyTenantContext: typeof import("./tenant/tenant-transaction").applyTenantContext;
  let withTenantTransaction: typeof import("./tenant/tenant-transaction").withTenantTransaction;

  let schoolAId = "";
  let schoolBId = "";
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
    withTenantTransaction = tenant.withTenantTransaction;

    const suffix = randomUUID().replace(/-/g, "").slice(0, 10);
    schoolAId = randomUUID();
    schoolBId = randomUUID();
    userAId = randomUUID();
    userBId = randomUUID();
    membershipAId = randomUUID();
    membershipBId = randomUUID();

    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_platform_membership_id', ${randomUUID()}::text, true)`;
      await tx.school.create({ data: { id: schoolAId, schoolCode: `P29A-${suffix}`, slug: `p29-a-${suffix}`, name: "Mobile School A", status: "ACTIVE" } });
      await tx.school.create({ data: { id: schoolBId, schoolCode: `P29B-${suffix}`, slug: `p29-b-${suffix}`, name: "Mobile School B", status: "ACTIVE" } });
      await tx.$executeRaw`
        INSERT INTO "users" ("id", "email", "normalized_email", "display_name", "status")
        VALUES
          (${userAId}::uuid, ${`p29-a-${suffix}@example.test`}, ${`p29-a-${suffix}@example.test`}, 'Mobile User A', 'ACTIVE'),
          (${userBId}::uuid, ${`p29-b-${suffix}@example.test`}, ${`p29-b-${suffix}@example.test`}, 'Mobile User B', 'ACTIVE')
      `;
    });

    await withTenantTransaction(prisma, { schoolId: schoolAId }, async (tx) => {
      await tx.schoolMembership.create({
        data: { id: membershipAId, userId: userAId, schoolId: schoolAId, membershipType: "SCHOOL_OWNER", status: "ACTIVE" },
      });
    });

    await withTenantTransaction(prisma, { schoolId: schoolBId }, async (tx) => {
      await tx.schoolMembership.create({
        data: { id: membershipBId, userId: userBId, schoolId: schoolBId, membershipType: "SCHOOL_OWNER", status: "ACTIVE" },
      });
    });
  });

  afterAll(async () => {
    if (!prisma) return;
    for (const schoolId of [schoolAId, schoolBId]) {
      if (!schoolId) continue;
      await withTenantTransaction(prisma, { schoolId }, async (tx) => {
        await tx.$executeRaw`DELETE FROM "mobile_sync_operations" WHERE "school_id" = ${schoolId}::uuid`;
        await tx.$executeRaw`DELETE FROM "mobile_push_delivery_attempts" WHERE "school_id" = ${schoolId}::uuid`;
        await tx.$executeRaw`DELETE FROM "comm_mobile_device_registrations" WHERE "school_id" = ${schoolId}::uuid`;
        await tx.$executeRaw`DELETE FROM "mobile_school_policies" WHERE "school_id" = ${schoolId}::uuid`;
        await tx.$executeRaw`DELETE FROM "mobile_security_events" WHERE "school_id" = ${schoolId}::uuid`;
        await tx.schoolMembership.deleteMany({ where: { schoolId } });
        await tx.school.delete({ where: { id: schoolId } });
      });
    }
    await prisma.$disconnect();
    await pool.end();
  });

  it("isolates mobile school policies and offline sync operations across tenants", async () => {
    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, {
        schoolId: schoolAId,
        actorId: userAId,
        actorMembershipId: membershipAId,
      });
      await tx.$executeRaw`
        INSERT INTO "mobile_school_policies" ("id", "school_id", "accent_color_hex", "default_language")
        VALUES (${randomUUID()}::uuid, ${schoolAId}::uuid, '#4F46E5', 'en')
      `;
      await tx.$executeRaw`
        INSERT INTO "mobile_sync_operations" (
          "id", "school_id", "user_id", "membership_id", "device_key_id",
          "local_operation_id", "idempotency_key", "operation_type",
          "resource_type", "resource_id", "client_created_at"
        ) VALUES (
          ${randomUUID()}::uuid, ${schoolAId}::uuid, ${userAId}::uuid, ${membershipAId}::uuid,
          'dev-a', 'op-a', 'idem-a', 'HOMEWORK_DRAFT', 'assignment', 'asg-1', CURRENT_TIMESTAMP
        )
      `;
    });

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, {
        schoolId: schoolBId,
        actorId: userBId,
        actorMembershipId: membershipBId,
      });
      const policies = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "mobile_school_policies" WHERE "school_id" = ${schoolAId}::uuid
      `;
      const ops = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "mobile_sync_operations" WHERE "school_id" = ${schoolAId}::uuid
      `;
      expect(policies).toHaveLength(0);
      expect(ops).toHaveLength(0);
    });
  });
});
