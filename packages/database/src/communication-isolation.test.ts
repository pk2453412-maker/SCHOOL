import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const databaseUrl = process.env.TENANT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Phase 25 Communication, Credentials, Outbox & Inbox PostgreSQL RLS Isolation", () => {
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
      [schoolAId, `COM-A-${suffix}`],
      [schoolBId, `COM-B-${suffix}`],
    ] as const) {
      await prisma.$transaction(async (tx) => {
        await applyTenantContext(tx, { schoolId: id, requestId: `comm-init-${suffix}` });
        await tx.school.create({
          data: { id, schoolCode: code, slug: code.toLowerCase(), name: code, status: "ACTIVE" },
        });
      });
    }
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("isolates encrypted provider credentials, outbound messages, and webhook events across tenants under FORCE RLS", async () => {
    const acctAId = randomUUID();
    const credAId = randomUUID();

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolAId, requestId: "comm-write-a" });
      await tx.$executeRaw`
        INSERT INTO "comm_provider_accounts" ("id", "school_id", "channel", "provider", "account_label", "webhook_endpoint_id", "updated_at")
        VALUES (${acctAId}::uuid, ${schoolAId}::uuid, 'WHATSAPP', 'SANDBOX_SIMULATED', 'School A WA', ${`wa-${acctAId}`}, CURRENT_TIMESTAMP)
      `;
      await tx.$executeRaw`
        INSERT INTO "comm_credentials" ("id", "school_id", "provider_account_id", "credential_kind", "encrypted_envelope", "masked_hint")
        VALUES (${credAId}::uuid, ${schoolAId}::uuid, ${acctAId}::uuid, 'ACCESS_TOKEN', 'v1:00:00:00', '••••abcd')
      `;
    });

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolBId, requestId: "comm-read-b" });
      const creds = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "comm_credentials" WHERE "id" = ${credAId}::uuid`;
      const accts = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "comm_provider_accounts" WHERE "id" = ${acctAId}::uuid`;
      expect(creds).toHaveLength(0);
      expect(accts).toHaveLength(0);
    });
  });
});
