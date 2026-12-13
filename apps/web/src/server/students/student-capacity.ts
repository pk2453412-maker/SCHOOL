import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@arclivo/database/client";
import { getSchoolFeatureEntitlements } from "@arclivo/database/features";
import { billableStudentLifecycleStatuses, type StudentCapacitySnapshot } from "@arclivo/students";
import { StudentServiceError } from "./student-auth";

const ACTIVE_SUBSCRIPTION_STATUSES = ["TRIALING", "PENDING_PAYMENT", "ACTIVE", "PAST_DUE", "GRACE_PERIOD"];

export async function assertStudentManagementEnabled(
  tx: Prisma.TransactionClient,
  schoolId: string,
): Promise<void> {
  const entitlements = await getSchoolFeatureEntitlements(tx, { schoolId });
  const stuFeature = entitlements.find((e) => e.key === "student-management");
  if (stuFeature && !stuFeature.enabled) {
    throw new StudentServiceError(
      "Student management is not included in the current subscription plan.",
      403,
      "FEATURE_NOT_ENTITLED",
    );
  }
}

export async function countAuthoritativeBillableStudents(
  tx: Prisma.TransactionClient,
  schoolId: string,
): Promise<number> {
  const rows = await tx.$queryRaw<Array<{ cnt: string | number }>>`
    SELECT COUNT(*)::int AS "cnt"
    FROM "students"
    WHERE "school_id" = ${schoolId}::uuid
      AND "archived_at" IS NULL
      AND "status"::text IN ('ACTIVE', 'ON_LEAVE', 'PENDING_ADMISSION')
  `;
  return Number(rows[0]?.cnt ?? 0);
}

export async function getStudentCapacitySnapshotInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
): Promise<StudentCapacitySnapshot> {
  const [subRows, overrideRows, activeCount, counterRows] = await Promise.all([
    tx.$queryRaw<Array<{ configuration: unknown }>>`
      SELECT pv."configuration"
      FROM "school_subscriptions" ss
      INNER JOIN "plan_versions" pv ON pv."id" = ss."plan_version_id"
      WHERE ss."school_id" = ${schoolId}::uuid
        AND ss."status"::text IN ('TRIALING', 'PENDING_PAYMENT', 'ACTIVE', 'PAST_DUE', 'GRACE_PERIOD')
      ORDER BY ss."created_at" DESC
      LIMIT 1
    `.catch(() => []),
    tx.$queryRaw<Array<{ limit_value: string | null }>>`
      SELECT "limit_value"
      FROM "school_entitlement_overrides"
      WHERE "school_id" = ${schoolId}::uuid
        AND "resource_key" = 'activeStudents'
        AND "is_active" = true
        AND ("expires_at" IS NULL OR "expires_at" > CURRENT_TIMESTAMP)
      ORDER BY "updated_at" DESC
      LIMIT 1
    `.catch(() => []),
    countAuthoritativeBillableStudents(tx, schoolId),
    tx.$queryRaw<Array<{ reserved_value: string | number }>>`
      SELECT "reserved_value"
      FROM "usage_counters"
      WHERE "school_id" = ${schoolId}::uuid
        AND "resource_key" = 'activeStudents'
      LIMIT 1
    `.catch(() => []),
  ]);

  let limit: number | null = null;
  const rawConfig = subRows[0]?.configuration as { limits?: Record<string, string | number | null> } | undefined;
  const rawPlanLimit = rawConfig?.limits?.activeStudents;
  if (typeof rawPlanLimit === "number" && Number.isFinite(rawPlanLimit)) {
    limit = rawPlanLimit;
  } else if (typeof rawPlanLimit === "string" && /^\d+$/.test(rawPlanLimit)) {
    limit = Number(rawPlanLimit);
  }

  let overriddenLimit: number | null = null;
  const overrideRaw = overrideRows[0]?.limit_value;
  if (overrideRaw && /^\d+$/.test(overrideRaw)) {
    overriddenLimit = Number(overrideRaw);
    limit = overriddenLimit;
  }

  const reservedCount = Math.max(0, Number(counterRows[0]?.reserved_value ?? 0));
  const availableCount = limit === null ? null : Math.max(0, limit - activeCount - reservedCount);

  return {
    limit,
    activeCount,
    reservedCount,
    availableCount,
    isAtLimit: limit !== null && activeCount + reservedCount >= limit,
    countedStatuses: billableStudentLifecycleStatuses,
    overriddenLimit,
  };
}

/**
 * Atomically reserves billable student seats inside an active transaction using a PostgreSQL advisory lock,
 * returning a reservation ID if an explicit subscription limit applies.
 */
export async function reserveActiveStudentCapacityInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  seatCount: number,
): Promise<{ reservationId: string | null; snapshot: StudentCapacitySnapshot }> {
  if (seatCount <= 0) {
    const snapshot = await getStudentCapacitySnapshotInTx(tx, schoolId);
    return { reservationId: null, snapshot };
  }

  await tx.$executeRaw`
    SELECT pg_advisory_xact_lock(
      hashtext(${schoolId}),
      hashtext('activeStudents')
    )
  `;

  const snapshot = await getStudentCapacitySnapshotInTx(tx, schoolId);
  if (snapshot.limit !== null && snapshot.activeCount + snapshot.reservedCount + seatCount > snapshot.limit) {
    throw new StudentServiceError(
      `Student capacity limit reached (${snapshot.activeCount}/${snapshot.limit} active students used). Upgrade subscription or request an approved capacity override.`,
      409,
      "STUDENT_CAPACITY_EXCEEDED",
      snapshot,
    );
  }

  // Only create UsageReservation row when a subscription row exists cleanly
  const subCheck = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id"::text FROM "school_subscriptions"
    WHERE "school_id" = ${schoolId}::uuid
      AND "status"::text = ANY(${ACTIVE_SUBSCRIPTION_STATUSES}::text[])
    LIMIT 1
  `.catch(() => []);

  if (!subCheck[0]) {
    return { reservationId: null, snapshot };
  }

  const reservationId = randomUUID();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await tx.$executeRaw`
    INSERT INTO "usage_reservations" ("id", "school_id", "resource_key", "amount", "status", "expires_at")
    VALUES (${reservationId}::uuid, ${schoolId}::uuid, 'activeStudents', ${seatCount}, 'RESERVED', ${expiresAt})
  `.catch(() => undefined);

  await tx.$executeRaw`
    INSERT INTO "usage_counters" ("id", "school_id", "resource_key", "used_value", "reserved_value", "observed_at")
    VALUES (${randomUUID()}::uuid, ${schoolId}::uuid, 'activeStudents', ${snapshot.activeCount}::bigint, ${seatCount}::bigint, CURRENT_TIMESTAMP)
    ON CONFLICT ("school_id", "resource_key")
    DO UPDATE SET
      "used_value" = ${snapshot.activeCount}::bigint,
      "reserved_value" = GREATEST(0, "usage_counters"."reserved_value" + ${seatCount}::bigint),
      "observed_at" = CURRENT_TIMESTAMP
  `.catch(() => undefined);

  return { reservationId, snapshot };
}

export async function commitOrReleaseStudentCapacityInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  reservationId: string | null,
  seatCount: number,
  outcome: "COMMIT" | "RELEASE",
): Promise<void> {
  const authoritativeCount = await countAuthoritativeBillableStudents(tx, schoolId);

  if (reservationId) {
    await tx.$executeRaw`
      UPDATE "usage_reservations"
      SET "status" = ${outcome === "COMMIT" ? "COMMITTED" : "RELEASED"}, "resolved_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${reservationId}::uuid AND "school_id" = ${schoolId}::uuid
    `.catch(() => undefined);
  }

  await tx.$executeRaw`
    INSERT INTO "usage_counters" ("id", "school_id", "resource_key", "used_value", "reserved_value", "observed_at")
    VALUES (${randomUUID()}::uuid, ${schoolId}::uuid, 'activeStudents', ${authoritativeCount}::bigint, 0::bigint, CURRENT_TIMESTAMP)
    ON CONFLICT ("school_id", "resource_key")
    DO UPDATE SET
      "used_value" = ${authoritativeCount}::bigint,
      "reserved_value" = GREATEST(0, "usage_counters"."reserved_value" - ${reservationId ? seatCount : 0}::bigint),
      "observed_at" = CURRENT_TIMESTAMP
  `.catch(() => undefined);
}
