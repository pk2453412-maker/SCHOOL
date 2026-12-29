import "server-only";
import { paidStoragePacks } from "./paid-storage";
import { z } from "zod";
import {
  defaultStorageTerms,
  maxSchoolGiB,
  storageAllowance,
  storageBalance,
  type SchoolStorageSummary,
} from "@arclivo/portal-core";
import { open } from "node:fs/promises";
import type { Prisma } from "@arclivo/database/client";
import { subscriptionEligible } from "@arclivo/database/school-plan";
import { transactionFiles } from "@arclivo/database/tenant";

type Transaction = Prisma.TransactionClient;
type ServiceError = new (message: string, status: number, code: string) => Error;
type Output = { path: string; bytes: Uint8Array; mode?: number };

export async function lockSchoolStorage(tx: Transaction, schoolId: string) {
  // Use the same transaction-level lock as billing reservations. Read totals
  // in a subsequent statement so a waiting writer sees the preceding commit.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(
    hashtext(${schoolId}::uuid::text), hashtext('storageBytes')
  )`;
}

export async function schoolStorageUsage(tx: Transaction, schoolId: string) {
  const assets = await tx.fileAsset.aggregate({
    where: { schoolId, lifecycleStatus: { in: ["ACTIVE", "UPLOADING"] } },
    _sum: { sizeBytes: true },
  });
  return assets._sum.sizeBytes ?? 0n;
}

const gib = z.number().int().min(0).max(maxSchoolGiB);
export const storageTermsSchema = z
  .object({
    baseGiB: gib.nullable(),
    bonusGiB: gib,
    bonusUntil: z.iso.date().nullable(),
  })
  .strict()
  .refine((t) => t.bonusGiB > 0 === (t.bonusUntil !== null));

export function parsePlanLimit(raw: unknown) {
  if (raw === null) return null;
  if (typeof raw === "number" && Number.isSafeInteger(raw) && raw >= 0) return String(raw);
  if (
    typeof raw === "string" &&
    /^(0|[1-9]\d{0,18})$/.test(raw) &&
    BigInt(raw) <= 9223372036854775807n
  )
    return raw;
  return undefined;
}

export async function readStorageCapacity(
  tx: Transaction,
  schoolId: string,
  Failure?: ServiceError,
) {
  const [scope] = await tx.$queryRaw<Array<{ matches: boolean; reserved: string; terms: unknown }>>`
    SELECT nullif(current_setting('app.current_school_id', true), '')::uuid = ${schoolId}::uuid AS matches,
      (SELECT selection->'storage' FROM school_access_plans WHERE school_id = ${schoolId}::uuid) AS terms,
      coalesce(sum(amount::numeric), 0)::text AS reserved
    FROM usage_reservations
    WHERE school_id = ${schoolId}::uuid AND resource_key = 'storageBytes'
      AND status = 'RESERVED' AND expires_at > statement_timestamp()
  `;
  if (!scope?.matches) {
    if (Failure) throw new Failure("School storage context is unavailable.", 403, "FORBIDDEN");
    throw new Error("School storage context is unavailable.");
  }
  const terms = storageTermsSchema.parse(scope.terms ?? defaultStorageTerms);
  const subscription = await tx.schoolSubscription.findFirst({
    where: {
      schoolId,
      status: { in: ["TRIALING", "ACTIVE", "GRACE_PERIOD", "PENDING_PAYMENT", "PAST_DUE"] },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      currency: true,
      status: true,
      currentPeriodStart: true,
      currentPeriodEnd: true,
      trialEndsAt: true,
      graceEndsAt: true,
      planVersion: { select: { configuration: true } },
    },
  });
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const eligible = subscription
    ? subscriptionEligible(subscription, now)
    : !(await tx.schoolSubscription.findFirst({ where: { schoolId }, select: { id: true } }));
  const config = subscription?.planVersion.configuration as {
    limits?: { storageBytes?: unknown };
  } | null;
  const planBytes = subscription
    ? parsePlanLimit(config?.limits?.storageBytes)
    : eligible
      ? null
      : undefined;
  const paidPacks =
    eligible && subscription?.id && subscription.status === "ACTIVE"
      ? await paidStoragePacks(tx, schoolId, subscription, now)
      : [];
  const paidGiB = paidPacks.reduce((sum, pack) => sum + pack.gib, 0);
  const limitBytes = storageAllowance(planBytes, terms, eligible, today, paidGiB);
  return {
    subscription,
    paidPacks,
    paidGiB,
    eligible,
    today,
    planBytes,
    limitBytes,
    terms,
    reservedBytes: scope.reserved,
  };
}

export async function getSchoolStorageSummary(
  tx: Transaction,
  schoolId: string,
): Promise<SchoolStorageSummary> {
  const { subscription: _subscription, ...capacity } = await readStorageCapacity(tx, schoolId);
  const rows = await tx.fileAsset.groupBy({
    by: ["category"],
    where: { schoolId, lifecycleStatus: { in: ["ACTIVE", "UPLOADING"] } },
    _sum: { sizeBytes: true },
    _count: { _all: true },
    orderBy: { _sum: { sizeBytes: "desc" } },
  });
  const categories = rows.map((row) => ({
    name:
      row.category === "LMS"
        ? "Learning materials"
        : row.category
            .replaceAll("_", " ")
            .toLowerCase()
            .replace(/^./, (c) => c.toUpperCase()),
    bytes: String(row._sum.sizeBytes ?? 0n),
    count: row._count._all,
  }));
  const usedBytes = String(rows.reduce((sum, row) => sum + (row._sum.sizeBytes ?? 0n), 0n));
  return {
    ...capacity,
    usedBytes,
    categories,
    ...storageBalance(usedBytes, capacity.reservedBytes, capacity.limitBytes, capacity.eligible),
  };
}

export async function assertSchoolStorageCapacity(
  tx: Transaction,
  schoolId: string,
  growth: bigint,
  Failure: ServiceError,
) {
  if (growth < 0n) throw new RangeError("Invalid storage growth.");
  await lockSchoolStorage(tx, schoolId);
  const { limitBytes, reservedBytes } = await readStorageCapacity(tx, schoolId, Failure);
  if (growth === 0n || limitBytes === null) return;
  if (limitBytes === undefined) {
    throw new Failure(
      "The school plan has no valid storage allowance.",
      409,
      "STORAGE_LIMIT_UNKNOWN",
    );
  }
  const limit = BigInt(limitBytes);
  const used = await schoolStorageUsage(tx, schoolId);
  if (used + BigInt(reservedBytes) + growth > limit) {
    throw new Failure(
      "School storage limit reached. Free space or update the plan.",
      409,
      "STORAGE_QUOTA_EXCEEDED",
    );
  }
}

// Callers insert the corresponding FileAsset rows before leaving the same
// transaction. Check generated pairs together and never overwrite an old file.
export async function writeSchoolFiles(
  tx: Transaction,
  schoolId: string,
  outputs: Output[],
  Failure: ServiceError,
  replaced?: { path: string; sizeBytes: bigint },
) {
  const files = transactionFiles(tx);
  const total = outputs.reduce((sum, output) => sum + BigInt(output.bytes.byteLength), 0n);
  const delta = total - (replaced?.sizeBytes ?? 0n);
  await assertSchoolStorageCapacity(tx, schoolId, delta > 0n ? delta : 0n, Failure);
  for (const output of outputs) {
    const handle = await open(output.path, "wx", output.mode ?? 0o600);
    files.created.push(output.path);
    try {
      await handle.writeFile(output.bytes);
    } finally {
      await handle.close();
    }
  }
  if (replaced) files.retired.push(replaced.path);
}
