import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@arclivo/database/client";
import { getSchoolFeatureEntitlements } from "@arclivo/database/features";
import { HrmsServiceError } from "./hrms-auth";

const ACTIVE_SUBSCRIPTION_STATUSES = ["TRIALING", "PENDING_PAYMENT", "ACTIVE", "PAST_DUE", "GRACE_PERIOD"];

export interface HrmsCapacitySnapshot {
  staffLimit: number | null;
  activeStaffCount: number;
  reservedStaffCount: number;
  availableStaffCount: number | null;
  teacherLimit: number | null;
  activeTeacherCount: number;
  reservedTeacherCount: number;
  availableTeacherCount: number | null;
}

export async function assertHrmsFeatureEnabled(tx: Prisma.TransactionClient, schoolId: string): Promise<void> {
  const entitlements = await getSchoolFeatureEntitlements(tx, { schoolId });
  const hrFeature = entitlements.find((e) => e.key === "hr-management" || e.key === "staff-management");
  if (hrFeature && !hrFeature.enabled) {
    throw new HrmsServiceError(
      "HR and employee management is not included in the active school subscription.",
      403,
      "FEATURE_NOT_ENTITLED",
    );
  }
}

export async function countAuthoritativeHrmsUsage(
  tx: Prisma.TransactionClient,
  schoolId: string,
): Promise<{ activeStaffCount: number; activeTeacherCount: number }> {
  const rows = await tx.$queryRaw<Array<{ total_cnt: number; teacher_cnt: number }>>`
    SELECT
      COUNT(*) FILTER (WHERE "status"::text IN ('ACTIVE', 'ON_LEAVE', 'ONBOARDING'))::int AS "total_cnt",
      COUNT(*) FILTER (WHERE "is_teacher" = true AND "status"::text IN ('ACTIVE', 'ON_LEAVE', 'ONBOARDING'))::int AS "teacher_cnt"
    FROM "employees"
    WHERE "school_id" = ${schoolId}::uuid
      AND "archived_at" IS NULL
  `;

  return {
    activeStaffCount: Number(rows[0]?.total_cnt ?? 0),
    activeTeacherCount: Number(rows[0]?.teacher_cnt ?? 0),
  };
}

function parseOptionalLimit(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && /^\d+$/.test(val)) return Number(val);
  return null;
}

export async function getHrmsCapacitySnapshotInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
): Promise<HrmsCapacitySnapshot> {
  const subRows = await tx.$queryRaw<Array<{ configuration: unknown }>>`
      SELECT pv."configuration"
      FROM "school_subscriptions" ss
      INNER JOIN "plan_versions" pv ON pv."id" = ss."plan_version_id"
      WHERE ss."school_id" = ${schoolId}::uuid
        AND ss."status"::text IN ('TRIALING', 'PENDING_PAYMENT', 'ACTIVE', 'PAST_DUE', 'GRACE_PERIOD')
      ORDER BY ss."created_at" DESC
      LIMIT 1
    `;
  const counts = await countAuthoritativeHrmsUsage(tx, schoolId);
  const counterRows = await tx.$queryRaw<Array<{ resource_key: string; reserved_value: string | number }>>`
      SELECT "resource_key", "reserved_value"
      FROM "usage_counters"
      WHERE "school_id" = ${schoolId}::uuid
        AND "resource_key" IN ('staff', 'teachers')
    `;

  const rawLimits = (subRows[0]?.configuration as { limits?: Record<string, unknown> } | undefined)?.limits ?? {};
  const staffLimit = parseOptionalLimit(rawLimits.staff ?? rawLimits.activeStaff);
  const teacherLimit = parseOptionalLimit(rawLimits.teachers ?? rawLimits.activeTeachers);

  let reservedStaffCount = 0;
  let reservedTeacherCount = 0;
  for (const row of counterRows) {
    if (row.resource_key === "staff") reservedStaffCount = Math.max(0, Number(row.reserved_value ?? 0));
    if (row.resource_key === "teachers") reservedTeacherCount = Math.max(0, Number(row.reserved_value ?? 0));
  }

  return {
    staffLimit,
    activeStaffCount: counts.activeStaffCount,
    reservedStaffCount,
    availableStaffCount:
      staffLimit === null ? null : Math.max(0, staffLimit - counts.activeStaffCount - reservedStaffCount),
    teacherLimit,
    activeTeacherCount: counts.activeTeacherCount,
    reservedTeacherCount,
    availableTeacherCount:
      teacherLimit === null ? null : Math.max(0, teacherLimit - counts.activeTeacherCount - reservedTeacherCount),
  };
}

export async function reserveEmployeeCapacityInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  counts: { totalCount: number; teacherCount: number },
): Promise<{ reservationId: string | null; snapshot: HrmsCapacitySnapshot }> {
  if (counts.totalCount <= 0 && counts.teacherCount <= 0) {
    return { reservationId: null, snapshot: await getHrmsCapacitySnapshotInTx(tx, schoolId) };
  }

  await tx.$executeRaw`
    SELECT pg_advisory_xact_lock(hashtext(${schoolId}), hashtext('hrms_capacity'))
  `;

  const snapshot = await getHrmsCapacitySnapshotInTx(tx, schoolId);
  if (
    snapshot.staffLimit !== null &&
    snapshot.activeStaffCount + snapshot.reservedStaffCount + counts.totalCount > snapshot.staffLimit
  ) {
    throw new HrmsServiceError(
      `Employee capacity limit reached (${snapshot.activeStaffCount}/${snapshot.staffLimit} active personnel used). Upgrade subscription or request an approved override.`,
      409,
      "EMPLOYEE_CAPACITY_EXCEEDED",
      snapshot,
    );
  }
  if (
    counts.teacherCount > 0 &&
    snapshot.teacherLimit !== null &&
    snapshot.activeTeacherCount + snapshot.reservedTeacherCount + counts.teacherCount > snapshot.teacherLimit
  ) {
    throw new HrmsServiceError(
      `Teacher capacity limit reached (${snapshot.activeTeacherCount}/${snapshot.teacherLimit} active teachers used).`,
      409,
      "TEACHER_CAPACITY_EXCEEDED",
      snapshot,
    );
  }

  const subCheck = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id"::text FROM "school_subscriptions"
    WHERE "school_id" = ${schoolId}::uuid
      AND "status"::text = ANY(${ACTIVE_SUBSCRIPTION_STATUSES}::text[])
    LIMIT 1
  `;

  if (!subCheck[0]) {
    return { reservationId: null, snapshot };
  }

  const reservationId = randomUUID();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await tx.$executeRaw`
    INSERT INTO "usage_reservations" ("id", "school_id", "resource_key", "amount", "status", "expires_at")
    VALUES (${reservationId}::uuid, ${schoolId}::uuid, 'staff', ${counts.totalCount}, 'RESERVED', ${expiresAt})
  `;

  return { reservationId, snapshot };
}

export async function commitOrReleaseEmployeeCapacityInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  reservationId: string | null,
  outcome: "COMMIT" | "RELEASE",
): Promise<void> {
  const authoritative = await countAuthoritativeHrmsUsage(tx, schoolId);
  if (reservationId) {
    await tx.$executeRaw`
      UPDATE "usage_reservations"
      SET "status" = ${outcome === "COMMIT" ? "COMMITTED" : "RELEASED"}, "resolved_at" = CURRENT_TIMESTAMP
      WHERE "id" = ${reservationId}::uuid AND "school_id" = ${schoolId}::uuid
    `;
  }
  await tx.$executeRaw`
    INSERT INTO "usage_counters" ("id", "school_id", "resource_key", "used_value", "reserved_value", "observed_at", "updated_at")
    VALUES (${randomUUID()}::uuid, ${schoolId}::uuid, 'staff', ${String(authoritative.activeStaffCount)}, '0', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT ("school_id", "resource_key")
    DO UPDATE SET "used_value" = ${String(authoritative.activeStaffCount)}, "reserved_value" = '0', "observed_at" = CURRENT_TIMESTAMP, "updated_at" = CURRENT_TIMESTAMP
  `;
  await tx.$executeRaw`
    INSERT INTO "usage_counters" ("id", "school_id", "resource_key", "used_value", "reserved_value", "observed_at", "updated_at")
    VALUES (${randomUUID()}::uuid, ${schoolId}::uuid, 'teachers', ${String(authoritative.activeTeacherCount)}, '0', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT ("school_id", "resource_key")
    DO UPDATE SET "used_value" = ${String(authoritative.activeTeacherCount)}, "reserved_value" = '0', "observed_at" = CURRENT_TIMESTAMP, "updated_at" = CURRENT_TIMESTAMP
  `;
}
