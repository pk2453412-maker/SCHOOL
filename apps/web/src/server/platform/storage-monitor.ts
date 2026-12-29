import "server-only";
import { lstat, statfs } from "node:fs/promises";
import type { Prisma } from "@arclivo/database/client";
import { subscriptionEligible } from "@arclivo/database/school-plan";
import { defaultStorageTerms, storageAllowance, storageBalance } from "@arclivo/portal-core";
import { getStorageRoot } from "@arclivo/storage";
import { paidStorageBySchool } from "../school/paid-storage";
import { parsePlanLimit, storageTermsSchema } from "../school/storage-quota";

export async function volumeCapacity(root = getStorageRoot()) {
  try {
    const directory = await lstat(root);
    if (!directory.isDirectory() || directory.isSymbolicLink()) return null;
    const { blocks, bsize, bavail } = await statfs(root, { bigint: true });
    if (blocks <= 0n || bsize <= 0n || bavail < 0n || bavail > blocks) return null;
    return {
      totalBytes: String(blocks * bsize),
      availableBytes: String(bavail * bsize),
      percent: Number(((blocks - bavail) * 100n) / blocks),
    };
  } catch {
    return null;
  }
}

type Row = {
  schoolId: string;
  schoolName: string;
  planCode: string | null;
  id: string | null;
  currency: string | null;
  status: string;
  history: boolean;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  trialEndsAt: Date | null;
  graceEndsAt: Date | null;
  configured: boolean;
  base: unknown;
  terms: unknown;
  categories: { category: string; bytes: string; count: number }[] | null;
  reserved: string | null;
  counter_used: string | null;
  counter_reserved: string | null;
};

function descending(a: { usedBytes: string }, b: { usedBytes: string }) {
  return a.usedBytes === b.usedBytes ? 0 : BigInt(a.usedBytes) > BigInt(b.usedBytes) ? -1 : 1;
}

export function summarizeStorage(rows: Row[], paid: Map<string, number>, now: Date) {
  const categories = new Map<string, { category: string; usedBytes: string; fileCount: number }>();
  const plans = new Map<
    string,
    {
      planCode: string;
      schools: number;
      usedBytes: string;
      allowanceBytes: string | null;
      missing: number;
    }
  >();
  const today = now.toISOString().slice(0, 10);
  let reservedBytes = 0n,
    fileCount = 0,
    usedBytes = 0n;
  const schools = rows.map((row) => {
    let used = 0n,
      files = 0;
    for (const item of row.categories ?? []) {
      const category = categories.get(item.category) ?? {
        category: item.category,
        usedBytes: "0",
        fileCount: 0,
      };
      category.fileCount += item.count;
      category.usedBytes = String(BigInt(category.usedBytes) + BigInt(item.bytes));
      categories.set(item.category, category);
      used += BigInt(item.bytes);
      files += item.count;
    }
    const reserved = BigInt(row.reserved ?? "0");
    usedBytes += used;
    reservedBytes += reserved;
    fileCount += files;
    const eligible = row.id ? subscriptionEligible(row, now) : !row.history;
    const terms = storageTermsSchema.safeParse(row.terms ?? defaultStorageTerms);
    const base = row.id
      ? parsePlanLimit(row.configured ? row.base : undefined)
      : row.history
        ? undefined
        : null;
    const limit = terms.success
      ? storageAllowance(base, terms.data, eligible, today, paid.get(row.schoolId))
      : undefined;
    const { percent, warning } = storageBalance(String(used), String(reserved), limit, eligible);
    const mismatch =
      (row.counter_used !== null && BigInt(row.counter_used) !== used) ||
      (row.counter_reserved !== null && BigInt(row.counter_reserved) !== reserved);
    const issue = !terms.success
      ? "Invalid storage settings"
      : limit === undefined
        ? "Missing allowance"
        : !row.history && limit === null
          ? "No subscription or custom limit"
          : null;
    const planCode = row.planCode ?? (row.history ? "Inactive" : "Unassigned");
    const plan = plans.get(planCode) ?? {
      planCode,
      schools: 0,
      usedBytes: "0",
      allowanceBytes: "0",
      missing: 0,
    };
    plan.schools++;
    plan.usedBytes = String(BigInt(plan.usedBytes) + used);
    if (limit === undefined) plan.missing++;
    if (limit == null) plan.allowanceBytes = null;
    else if (plan.allowanceBytes !== null)
      plan.allowanceBytes = String(BigInt(plan.allowanceBytes) + BigInt(limit));
    plans.set(planCode, plan);
    return {
      schoolId: row.schoolId,
      schoolName: row.schoolName,
      usedBytes: String(used),
      fileCount: files,
      allocatedBytes: String(used + reserved),
      allowanceBytes: limit,
      utilizationPercent: percent,
      warning,
      issue,
      mismatch,
    };
  });
  const review = schools.filter((s) => s.issue || s.mismatch);
  const near = schools
    .filter(
      (s) =>
        s.utilizationPercent !== null &&
        s.utilizationPercent >= 80 &&
        (s.allocatedBytes !== "0" || s.allowanceBytes !== "0"),
    )
    .sort((a, b) => b.utilizationPercent! - a.utilizationPercent! || descending(a, b));
  return {
    usedBytes: String(usedBytes),
    reservedBytes: String(reservedBytes),
    fileCount,
    schools: schools.length,
    categories: [...categories.values()].sort(descending),
    byPlan: [...plans.values()].sort(descending),
    largestSchools: schools
      .filter((s) => s.fileCount > 0)
      .sort(descending)
      .slice(0, 10),
    nearLimit: near.slice(0, 50),
    nearCount: near.length,
    review: review.slice(0, 50),
    reviewCount: review.length,
    mismatchCount: schools.filter((s) => s.mismatch).length,
  };
}

export async function platformStorage(tx: Prisma.TransactionClient, details: boolean) {
  const [context] = await tx.$queryRaw<
    Array<{ allowed: boolean }>
  >`SELECT public.company_admin_database_context() AS allowed`;
  const now = new Date();
  if (!context?.allowed)
    return { ...summarizeStorage([], new Map(), now), authorized: false, volume: null };
  if (!details) {
    const [total] = await tx.$queryRaw<
      Array<{ usedBytes: string; fileCount: number; schools: number }>
    >`
      SELECT coalesce(sum((j->>'bytes')::numeric),0)::text AS "usedBytes",
        coalesce(sum((j->>'count')::int),0)::int AS "fileCount",
        (SELECT count(*)::int FROM schools) AS schools
      FROM public.company_storage_metrics() m CROSS JOIN LATERAL jsonb_array_elements(m.categories) j`;
    return { ...summarizeStorage([], new Map(), now), ...total, authorized: true, volume: null };
  }
  const rows = await tx.$queryRaw<Row[]>`
    SELECT s.id AS "schoolId", s.name AS "schoolName", p.code AS "planCode", sub.id, sub.currency,
      sub.status::text AS status, sub.current_period_start AS "currentPeriodStart", sub.current_period_end AS "currentPeriodEnd",
      sub.trial_ends_at AS "trialEndsAt", sub.grace_ends_at AS "graceEndsAt",
      EXISTS(SELECT FROM school_subscriptions h WHERE h.school_id=s.id) AS history,
      v.configuration #> '{limits,storageBytes}' AS base, v.configuration #> '{limits,storageBytes}' IS NOT NULL AS configured,
      m.categories, m.terms, m.reserved, m.counter_used, m.counter_reserved
    FROM schools s LEFT JOIN public.company_storage_metrics() m ON m.school_id=s.id
    LEFT JOIN LATERAL (SELECT * FROM school_subscriptions t WHERE t.school_id=s.id
      AND t.status IN ('ACTIVE','TRIALING','PENDING_PAYMENT','PAST_DUE','GRACE_PERIOD')
      ORDER BY t.created_at DESC,t.id DESC LIMIT 1) sub ON true
    LEFT JOIN plan_versions v ON v.id=sub.plan_version_id
    LEFT JOIN subscription_plans p ON p.id=v.plan_id ORDER BY s.id`;
  const periods = rows.flatMap((row) =>
    row.id && row.currency && row.status === "ACTIVE" && subscriptionEligible(row, now)
      ? [
          {
            schoolId: row.schoolId,
            id: row.id,
            currency: row.currency,
            currentPeriodStart: row.currentPeriodStart,
            currentPeriodEnd: row.currentPeriodEnd,
          },
        ]
      : [],
  );
  const packs = await paidStorageBySchool(tx, periods, now);
  const paid = new Map(
    [...packs].map(([id, items]) => [id, items.reduce((sum, item) => sum + item.gib, 0)]),
  );
  return { ...summarizeStorage(rows, paid, now), authorized: true, volume: await volumeCapacity() };
}
