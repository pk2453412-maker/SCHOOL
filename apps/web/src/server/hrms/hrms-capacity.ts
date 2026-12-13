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
  `.catch(() => [{ total_cnt: 0, teacher_cnt: 0 }]);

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
  const [subRows, overrideRows, counts, counterRows] = await Promise.all([
    tx.$queryRaw<Array<{ configuration: unknown }>>`
      SELECT pv."configuration"
      FROM "school_subscriptions" ss
      INNER JOIN "plan_versions" pv ON pv."id" = ss."plan_version_id"
      WHERE ss."school_id" = ${schoolId}::uuid
        AND ss."status"::text IN ('TRIALING', 'PENDING_PAYMENT', 'ACTIVE', 'PAST_DUE', 'GRACE_PERIOD')
      ORDER BY ss."created_at" DESC
      LIMIT 1
    `.catch(() => []),
    tx.$queryRaw<Array<{ resource_key: string; limit_value: string | null }>>`
      SELECT "resource_key", "limit_value"
      FROM "school_entitlement_overrides"
      WHERE "school_id" = ${schoolId}::uuid
        AND "resource_key" IN ('staff', 'activeStaff', 'teachers', 'activeTeachers')
        AND "is_active" = true
        AND ("expires_at" IS NULL OR "expires_at" > CURRENT_TIMESTAMP)
      ORDER BY "updated_at" DESC
    `.catch(() => []),
    countAuthoritativeHrmsUsage(tx, schoolId),
    tx.$queryRaw<Array<{ resource_key: string; reserved_value: string | number }>>`
      SELECT "resource_key", "reserved_value"
      FROM "usage_counters"
      WHERE "school_id" = ${schoolId}::uuid
        AND "resource_key" IN ('staff', 'teachers')
    `.catch(() => []),
  ]);

  const rawLimits = (subRows[0]?.configuration as { limits?: Record<string, unknown> } | undefined)?.limits ?? {};
  let staffLimit = parseOptionalLimit(rawLimits.staff ?? rawLimits.activeStaff);
  let teacherLimit = parseOptionalLimit(rawLimits.teachers ?? rawLimits.activeTeachers);

  for (const ov of overrideRows) {
    const parsed = parseOptionalLimit(ov.limit_value);
    if (parsed !== null) {
      if (ov.resource_key === "staff" || ov.resource_key === "activeStaff") {
        staffLimit = parsed;
      } else {
        teacherLimit = parsed;
      }
    }
  }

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
  `.catch(() => []);

  if (!subCheck[0]) {
    return { reservationId: null, snapshot };
  }

  const reservationId = randomUUID();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await tx.$executeRaw`
    INSERT INTO "usage_reservations" ("id", "school_id", "resource_key", "amount", "status", "expires_at")
    VALUES (${reservationId}::uuid, ${schoolId}::uuid, 'staff', ${counts.totalCount}, 'RESERVED', ${expiresAt})
  `.catch(() => undefined);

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
    `.catch(() => undefined);
  }
  await tx.$executeRaw`
    INSERT INTO "usage_counters" ("id", "school_id", "resource_key", "used_value", "reserved_value", "observed_at")
    VALUES (${randomUUID()}::uuid, ${schoolId}::uuid, 'staff', ${authoritative.activeStaffCount}::bigint, 0::bigint, CURRENT_TIMESTAMP)
    ON CONFLICT ("school_id", "resource_key")
    DO UPDATE SET "used_value" = ${authoritative.activeStaffCount}::bigint, "reserved_value" = 0::bigint, "observed_at" = CURRENT_TIMESTAMP
  `.catch(() => undefined);
  await tx.$executeRaw`
    INSERT INTO "usage_counters" ("id", "school_id", "resource_key", "used_value", "reserved_value", "observed_at")
    VALUES (${randomUUID()}::uuid, ${schoolId}::uuid, 'teachers', ${authoritative.activeTeacherCount}::bigint, 0::bigint, CURRENT_TIMESTAMP)
    ON CONFLICT ("school_id", "resource_key")
    DO UPDATE SET "used_value" = ${authoritative.activeTeacherCount}::bigint, "reserved_value" = 0::bigint, "observed_at" = CURRENT_TIMESTAMP
  `.catch(() => undefined);
}
