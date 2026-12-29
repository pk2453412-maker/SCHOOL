// @vitest-environment node
import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { PrismaClient } from "../../packages/database/src/client";
import { withTenantTransaction } from "../../packages/database/src/tenant";
import { writeSchoolFiles, getSchoolStorageSummary } from "@/server/school/storage-quota";
import { issueStorageInvoice } from "@/server/school/storage-orders";
import { savePlanSelection } from "@/server/platform/save-plan-selection";
import { readSchoolPlan } from "../../packages/database/src/features/school-plan";

const url = process.env.SCHOOL_STORAGE_QA_URL;

// Minimal PostgreSQL fixture for the real Prisma adapter and advisory locks.
// No application tables or existing school data are needed.
it.skipIf(!url)(
  "serializes school writes and applies paid storage only to verified, current invoices",
  async () => {
    vi.stubEnv("SCHOOL_STORAGE_SALES", "all");
    const target = new URL(url!);
    expect(["localhost", "127.0.0.1"]).toContain(target.hostname);
    expect(target.pathname).toBe("/school_storage_qa");
    const { PrismaPg } = createRequire(join(process.cwd(), "packages/database/package.json"))(
      "@prisma/adapter-pg",
    );
    const schema = "quota_" + randomUUID().replaceAll("-", "");
    const db = new PrismaClient({
      adapter: new PrismaPg(
        { connectionString: url, options: "-c timezone=UTC -c search_path=" + schema },
        { schema },
      ),
    });
    const folder = await mkdtemp(join(tmpdir(), "school-storage-pg-"));
    const a = randomUUID();
    const b = randomUUID();
    let created = false;
    try {
      await db.$executeRawUnsafe("CREATE SCHEMA " + schema);
      created = true;
      for (const sql of [
        "CREATE TYPE \"FileLifecycleStatus\" AS ENUM ('ACTIVE','UPLOADING','DELETED','QUARANTINED')",
        "CREATE TYPE \"SubscriptionLifecycleStatus\" AS ENUM ('ACTIVE','TRIALING','GRACE_PERIOD','PENDING_PAYMENT','PAST_DUE')",
        "CREATE TABLE schools (id uuid PRIMARY KEY, name text DEFAULT 'Test School')",
        "CREATE TABLE school_access_plans (school_id uuid PRIMARY KEY, selection jsonb, version int DEFAULT 1, updated_at timestamptz)",
        "CREATE TYPE \"FileCategory\" AS ENUM ('DOCUMENTS')",
        "CREATE TABLE plan_versions (id uuid PRIMARY KEY, configuration jsonb)",
        `CREATE TABLE school_subscriptions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid, plan_version_id uuid,
        status "SubscriptionLifecycleStatus" DEFAULT 'ACTIVE', created_at timestamptz(3) DEFAULT now(),
        current_period_start timestamptz(3) DEFAULT now(), current_period_end timestamptz(3) DEFAULT now() + interval '1 day',
        trial_ends_at timestamptz, grace_ends_at timestamptz, currency char(3) DEFAULT 'INR')`,
        `CREATE TYPE "BillingInvoiceStatus" AS ENUM ('ISSUED','PAID','PARTIALLY_PAID','OVERDUE','VOID')`,
        `CREATE TABLE billing_invoices (id uuid PRIMARY KEY, school_id uuid, subscription_id uuid, invoice_number text UNIQUE,
          status "BillingInvoiceStatus", currency char(3), snapshot jsonb, subtotal_minor text, discount_minor text DEFAULT '0',
          total_minor text, tax_minor text, paid_minor text, issue_date timestamptz, due_date timestamptz,
          period_start timestamptz(3), period_end timestamptz(3), created_at timestamptz(3) DEFAULT now(), updated_at timestamptz)`,
        "CREATE TABLE billing_invoice_items (id uuid PRIMARY KEY, invoice_id uuid, school_id uuid, quantity int, description text, unit_minor text, line_minor text)",
        "CREATE TABLE billing_payments (id uuid PRIMARY KEY, school_id uuid, currency char(3), amount_minor text, status text, captured_at timestamptz, reversed_at timestamptz)",
        "CREATE TABLE payment_allocations (school_id uuid, payment_id uuid, invoice_id uuid, amount_minor text)",
        "CREATE TABLE billing_refunds (school_id uuid, payment_id uuid, invoice_id uuid, status text)",
        "CREATE TABLE school_billing_profiles (id uuid, school_id uuid, legal_name text, address_line_1 text, address_line_2 text, city text, state_province text, postal_code text, country_code text, gstin text)",
        "CREATE TABLE audit_logs (id uuid, school_id uuid, branch_id uuid, actor_id uuid, request_id text, action text, entity_type text, entity_id text, metadata jsonb, created_at timestamptz)",
        `CREATE FUNCTION school_storage_offers() RETURNS TABLE(code text, name text, currency text, cycle text, price text, gib integer, tax jsonb, company jsonb)
          LANGUAGE sql AS $body$ SELECT 'SPACE', 'Extra', 'INR', 'MONTHLY', '500', 5, '{"mode":"EXCLUSIVE","code":"GST","basisPoints":1800}'::jsonb, '{}'::jsonb $body$`,
        `CREATE TABLE file_assets (id uuid DEFAULT gen_random_uuid(), school_id uuid,
        category "FileCategory" DEFAULT 'DOCUMENTS', size_bytes bigint, lifecycle_status "FileLifecycleStatus" DEFAULT 'ACTIVE')`,
        "CREATE TABLE usage_reservations (school_id uuid, amount text, resource_key text, status text, expires_at timestamptz)",
      ])
        await db.$executeRawUnsafe(sql);
      await db.$executeRaw`INSERT INTO schools VALUES (${a}::uuid), (${b}::uuid)`;
      await db.$executeRaw`INSERT INTO plan_versions SELECT id, '{"limits":{"storageBytes":"10"}}'::jsonb FROM schools`;
      await db.$executeRaw`INSERT INTO school_subscriptions (school_id, plan_version_id) SELECT id, id FROM schools`;
      await db.$executeRaw`INSERT INTO usage_reservations VALUES
      (${a}::uuid, '1', 'storageBytes', 'RESERVED', now() + interval '1 day'),
      (${a}::uuid, '50', 'storageBytes', 'RESERVED', now() - interval '1 day')`;
      await db.$executeRaw`INSERT INTO file_assets (school_id, size_bytes, lifecycle_status)
      VALUES (${a}::uuid, 1, 'UPLOADING'), (${a}::uuid, 200, 'DELETED')`;

      const upload = (schoolId: string, bytes: number, rollback = false) =>
        withTenantTransaction(db, { schoolId }, async (tx) => {
          await writeSchoolFiles(
            tx,
            schoolId,
            [{ path: join(folder, randomUUID()), bytes: Buffer.alloc(bytes) }],
            Error,
          );
          await tx.$executeRaw`SELECT pg_sleep(0.05)`;
          await tx.$executeRaw`INSERT INTO file_assets (school_id, size_bytes) VALUES (${schoolId}::uuid, ${bytes})`;
          if (rollback) throw new Error("forced rollback");
        });

      await expect(upload(a, 8, true)).rejects.toThrow("forced rollback");
      expect(await readdir(folder)).toEqual([]);
      const results = await Promise.allSettled([upload(a, 5), upload(a, 5)]);
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(results.find((r) => r.status === "rejected")?.reason.message).toMatch(
        /storage limit reached/i,
      );
      await upload(a, 3);
      await expect(upload(a, 1)).rejects.toThrow(/storage limit reached/i);
      await upload(b, 10);
      expect(await readdir(folder)).toHaveLength(3);
      const terms = { baseGiB: 2, bonusGiB: 1, bonusUntil: "2099-12-31" };
      const selection = { roles: ["SCHOOL_OWNER"], duties: [], features: [] };
      await withTenantTransaction(db, { schoolId: a }, async (tx) => {
        expect(await savePlanSelection(tx, a, 0, selection, terms)).toEqual({ version: 1 });
        expect(await savePlanSelection(tx, a, 0, selection)).toBeUndefined();
        expect(await savePlanSelection(tx, a, 1, selection)).toEqual({ version: 2 });
        expect(await readSchoolPlan(tx, a)).toEqual({ ...selection, version: 2 });
        expect(await getSchoolStorageSummary(tx, a)).toMatchObject({
          terms,
          usedBytes: "9",
          reservedBytes: "1",
          limitBytes: "3221225472",
          remainingBytes: "3221225462",
          categories: [{ name: "Documents", bytes: "9", count: 3 }],
        });
        await expect(getSchoolStorageSummary(tx, b)).rejects.toThrow(/context/);
      });
      await upload(a, 1);
      await expect(upload(b, 1)).rejects.toThrow(/storage limit reached/i);
      await withTenantTransaction(db, { schoolId: a }, async (tx) => {
        await savePlanSelection(tx, a, 2, selection, {
          baseGiB: null,
          bonusGiB: 0,
          bonusUntil: null,
        });
        expect(await getSchoolStorageSummary(tx, a)).toMatchObject({
          limitBytes: "10",
          remainingBytes: "0",
        });
      });
      await expect(upload(a, 1)).rejects.toThrow(/storage limit reached/i);
      expect(await readdir(folder)).toHaveLength(4);

      const context = { schoolId: a, actorId: randomUUID(), actorMembershipId: randomUUID() };
      const sub = await db.schoolSubscription.findFirstOrThrow({
        where: { schoolId: a },
        select: { id: true },
      });
      const input = {
        code: "SPACE",
        quantity: 2,
        confirm: true,
        expectedTotalMinor: "1180",
        subscriptionId: sub.id,
        currency: "INR",
        requestId: randomUUID(),
      };
      const order = (data: typeof input) =>
        withTenantTransaction(db, { schoolId: a }, (tx) => issueStorageInvoice(tx, context, data));
      await expect(order({ ...input, expectedTotalMinor: "1000" })).rejects.toThrow(
        /total has changed/,
      );
      const [first, retry] = await Promise.all([order(input), order(input)]);
      expect(first).toEqual(retry);
      expect(await order({ ...input, requestId: randomUUID() })).toEqual(first);
      expect(await db.billingInvoice.count()).toBe(1);
      expect(await db.billingInvoiceItem.count()).toBe(1);
      const summary = (schoolId = a) =>
        withTenantTransaction(db, { schoolId }, (tx) => getSchoolStorageSummary(tx, schoolId));
      expect((await summary()).paidGiB).toBe(0);
      const payment = randomUUID();
      await db.$executeRaw`UPDATE billing_invoices SET status='PAID', paid_minor=total_minor WHERE school_id=${a}::uuid`;
      await db.$executeRaw`INSERT INTO billing_payments VALUES (${payment}::uuid,${a}::uuid,'INR','500','CAPTURED',now(),null)`;
      await db.$executeRaw`INSERT INTO payment_allocations VALUES (${a}::uuid,${payment}::uuid,${first.id}::uuid,'500')`;
      expect((await summary()).paidGiB).toBe(0);
      const balance = randomUUID();
      await db.$executeRaw`INSERT INTO billing_payments VALUES (${balance}::uuid,${a}::uuid,'INR','680','CAPTURED',now(),null)`;
      await db.$executeRaw`INSERT INTO payment_allocations VALUES (${a}::uuid,${balance}::uuid,${first.id}::uuid,'680')`;
      expect(await summary()).toMatchObject({ paidGiB: 10, limitBytes: "10737418250" });
      expect((await order(input)).status).toBe("PAID");
      expect((await summary()).paidGiB).toBe(10);
      expect((await summary(b)).paidGiB).toBe(0);
      await upload(a, 15);
      await db.$executeRaw`INSERT INTO billing_refunds VALUES (${a}::uuid,${payment}::uuid,${first.id}::uuid,'REQUESTED')`;
      expect((await summary()).paidGiB).toBe(0);
      await db.$executeRaw`UPDATE billing_refunds SET status='COMPLETED'`;
      await expect(upload(a, 1)).rejects.toThrow(/storage limit reached/i);
      await db.$executeRaw`UPDATE billing_refunds SET status='CANCELLED'`;
      expect((await summary()).paidGiB).toBe(10);
      await db.$executeRaw`UPDATE billing_payments SET reversed_at=now()`;
      expect((await summary()).paidGiB).toBe(0);
      await db.$executeRaw`UPDATE billing_payments SET reversed_at=null, captured_at=now()-interval '2 months'`;
      expect(await summary()).toMatchObject({ paidGiB: 0, usedBytes: "25" });
      expect(await readdir(folder)).toHaveLength(5);
      await expect(upload(a, 1)).rejects.toThrow(/storage limit reached/i);

      // Model a separate paid renewal. It starts only when its period is activated.
      const renewal = randomUUID();
      await db.$executeRaw`INSERT INTO billing_invoices (id, school_id, subscription_id, invoice_number, status, currency, snapshot, total_minor, paid_minor, issue_date, period_start, period_end)
        SELECT ${renewal}::uuid,i.school_id,s.id,'RENEWAL','PAID','INR',i.snapshot || '{"purpose":"RENEWAL"}'::jsonb,
          '1180','1180',now(),now()-interval '1 minute',now()+interval '1 month'
        FROM billing_invoices i JOIN school_subscriptions s ON s.school_id=i.school_id`;
      const renewalPayment = randomUUID();
      await db.$executeRaw`INSERT INTO billing_payments VALUES (${renewalPayment}::uuid,${a}::uuid,'INR','1180','CAPTURED',now(),null)`;
      await db.$executeRaw`INSERT INTO payment_allocations VALUES (${a}::uuid,${renewalPayment}::uuid,${renewal}::uuid,'1180')`;
      expect((await summary()).paidGiB).toBe(0);
      await db.$executeRaw`UPDATE school_subscriptions s SET current_period_start=i.period_start, current_period_end=i.period_end
          FROM billing_invoices i WHERE i.subscription_id=s.id`;
      expect((await summary()).paidGiB).toBe(10);
      await db.$executeRaw`UPDATE school_subscriptions SET status='PAST_DUE' WHERE id=${sub.id}::uuid`;
      expect((await summary()).paidGiB).toBe(0);
    } finally {
      if (created) await db.$executeRawUnsafe("DROP SCHEMA " + schema + " CASCADE");
      await db.$disconnect();
      await rm(folder, { recursive: true, force: true });
    }
  },
  30000,
);
