import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const databaseUrl = process.env.TENANT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Phase 21 Finance, Accounting & Payroll PostgreSQL RLS Isolation", () => {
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
      [schoolAId, `FIN-A-${suffix}`],
      [schoolBId, `FIN-B-${suffix}`],
    ] as const) {
      await prisma.$transaction(async (tx) => {
        await applyTenantContext(tx, { schoolId: id, requestId: `fin-init-${suffix}` });
        await tx.school.create({
          data: { id, schoolCode: code, slug: code.toLowerCase(), name: code, status: "ACTIVE" },
        });
      });
    }
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("isolates fee categories, chart of accounts, bank accounts, and payroll periods across schools under RLS", async () => {
    const feeCatAId = randomUUID();
    const accountAId = randomUUID();
    const bankAId = randomUUID();
    const periodAId = randomUUID();

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolAId, requestId: "fin-write-a" });
      await tx.$executeRaw`
        INSERT INTO "fee_categories" ("id", "school_id", "code", "name", "updated_at")
        VALUES (${feeCatAId}::uuid, ${schoolAId}::uuid, 'TUITION', 'Tuition Fee', CURRENT_TIMESTAMP)
      `;
      await tx.$executeRaw`
        INSERT INTO "chart_of_accounts" ("id", "school_id", "code", "name", "type", "normal_side", "updated_at")
        VALUES (${accountAId}::uuid, ${schoolAId}::uuid, '4001', 'Tuition Revenue', 'INCOME'::"FinanceAccountType", 'CREDIT', CURRENT_TIMESTAMP)
      `;
      await tx.$executeRaw`
        INSERT INTO "bank_accounts" ("id", "school_id", "account_id", "label", "bank_name", "account_last4", "account_number_encrypted", "currency", "updated_at")
        VALUES (${bankAId}::uuid, ${schoolAId}::uuid, ${accountAId}::uuid, 'Main Fee Bank', 'State Bank', '1234', 'v1:enc', 'INR', CURRENT_TIMESTAMP)
      `;
      await tx.$executeRaw`
        INSERT INTO "payroll_periods" ("id", "school_id", "period_code", "label", "start_date", "end_date", "payment_date")
        VALUES (${periodAId}::uuid, ${schoolAId}::uuid, '2026-12', 'December 2026', '2026-12-01'::date, '2026-12-31'::date, '2027-01-05'::date)
      `;
    });

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolBId, requestId: "fin-read-b" });
      const cats = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "fee_categories" WHERE "id" = ${feeCatAId}::uuid`;
      const coa = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "chart_of_accounts" WHERE "id" = ${accountAId}::uuid`;
      const banks = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "bank_accounts" WHERE "id" = ${bankAId}::uuid`;
      const periods = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "payroll_periods" WHERE "id" = ${periodAId}::uuid`;
      expect(cats).toHaveLength(0);
      expect(coa).toHaveLength(0);
      expect(banks).toHaveLength(0);
      expect(periods).toHaveLength(0);
    });

    await prisma.$transaction(async (tx) => {
      await applyTenantContext(tx, { schoolId: schoolAId, requestId: "fin-read-a" });
      const cats = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "fee_categories" WHERE "id" = ${feeCatAId}::uuid`;
      const periods = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "payroll_periods" WHERE "id" = ${periodAId}::uuid`;
      expect(cats).toHaveLength(1);
      expect(periods).toHaveLength(1);
    });
  });
});
