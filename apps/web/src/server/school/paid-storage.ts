import "server-only";
import { billingCycles, getBillingPeriod } from "@arclivo/billing/billing-periods";
import type { Prisma } from "@arclivo/database/client";
import { maxSchoolGiB, type PaidStoragePack } from "@arclivo/portal-core";
import { z } from "zod";

const storageLine = z.object({
  code: z.string().regex(/^[A-Z][A-Z0-9_]{1,39}$/),
  name: z.string().min(1).max(120),
  unit_minor: z.string().regex(/^[1-9]\d{0,18}$/),
  quantity: z.number().int().min(1).max(1000),
  storage_gib: z.number().int().min(1).max(maxSchoolGiB),
});

// Derive grants from the immutable issued invoice. Multiple captures and
// webhook deliveries never increment a counter or reset a pack's expiry.
export async function paidStoragePacks(
  tx: Prisma.TransactionClient,
  schoolId: string,
  sub: { id: string; currency: string; currentPeriodStart: Date; currentPeriodEnd: Date },
  now: Date,
) {
  const groups = await paidStorageBySchool(tx, [{ ...sub, schoolId }], now);
  return groups.get(schoolId) ?? [];
}

type CurrentPeriod = {
  schoolId: string;
  id: string;
  currency: string;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
};

// The system health report supplies one authorized current period per school.
// A tenant quota check supplies exactly one. Both use the same payment tests.
export async function paidStorageBySchool(
  tx: Prisma.TransactionClient,
  periods: CurrentPeriod[],
  now: Date,
) {
  const groups = new Map<string, PaidStoragePack[]>();
  if (!periods.length) return groups;
  const scope = periods.map((p) => ({
    school: p.schoolId,
    sub: p.id,
    currency: p.currency,
    start_at: p.currentPeriodStart,
    end_at: p.currentPeriodEnd,
  }));
  const rows = await tx.$queryRaw<
    Array<{
      school: string;
      periodEnd: Date;
      id: string;
      recurring: boolean;
      cycle: string;
      items: unknown;
      captured: Date;
    }>
  >`
    SELECT i.school_id AS school, s.end_at AS "periodEnd", i.id, i.subscription_id IS NOT NULL AS recurring,
      i.snapshot->>'billingCycle' AS cycle, i.snapshot->'addOns' AS items,
      max(p.captured_at) AS captured
    FROM jsonb_to_recordset(${JSON.stringify(scope)}::jsonb) AS s(school uuid, sub uuid, currency text, start_at timestamptz, end_at timestamptz)
    JOIN billing_invoices i ON i.school_id=s.school AND i.currency=s.currency
    JOIN payment_allocations a ON a.school_id=i.school_id AND a.invoice_id=i.id
    JOIN billing_payments p ON p.school_id=a.school_id AND p.id=a.payment_id
    WHERE i.status='PAID' AND i.issue_date <= ${now} AND i.snapshot ? 'addOns'
      AND i.total_minor::numeric > 0 AND i.paid_minor = i.total_minor
      AND (
        (i.subscription_id=s.sub AND i.snapshot->>'purpose' IN ('SUBSCRIPTION','RENEWAL')
          AND i.period_start=s.start_at AND i.period_end=s.end_at)
        OR (i.subscription_id IS NULL AND i.snapshot->>'purpose'='STORAGE_PACK'
          AND i.snapshot->>'subscriptionId'=s.sub::text)
      )
    GROUP BY i.id, s.end_at
    HAVING sum(a.amount_minor::numeric)=i.total_minor::numeric
      AND bool_and(p.status='CAPTURED' AND p.currency=i.currency AND p.reversed_at IS NULL
        AND p.captured_at IS NOT NULL AND p.captured_at <= ${now}
        AND a.amount_minor::numeric BETWEEN 1 AND p.amount_minor::numeric
        AND NOT EXISTS (SELECT 1 FROM billing_refunds r
          WHERE r.school_id=p.school_id AND r.payment_id=p.id
            AND (r.invoice_id IS NULL OR r.invoice_id=i.id)
            AND r.status IN ('REQUESTED','APPROVED','PROCESSING','COMPLETED')))
    ORDER BY i.issue_date DESC, i.id
  `;
  const seen = new Set<string>();
  for (const row of rows) {
    const cycle = z.enum(billingCycles).safeParse(row.cycle);
    if (!cycle.success || !Array.isArray(row.items)) continue;
    const end = row.recurring
      ? row.periodEnd
      : getBillingPeriod(row.captured, cycle.data).endExclusive;
    if (end <= now) continue;
    for (const item of row.items) {
      const line = storageLine.safeParse(item);
      if (!line.success) continue;
      const { code, name, storage_gib, quantity } = line.data;
      const key = (row.recurring ? "subscription" : row.id) + "/" + code;
      const identity = row.school + "/" + key;
      if (seen.has(identity)) continue;
      seen.add(identity);
      const packs = groups.get(row.school) ?? [];
      groups.set(row.school, packs);
      packs.push({
        key,
        name,
        quantity,
        gib: storage_gib * quantity,
        recurring: row.recurring,
        expiresAt: end.toISOString(),
      });
    }
  }
  return groups;
}
