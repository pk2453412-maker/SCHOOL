import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { generateTimetablePdf, formatWeekdayShort } from "@arclivo/academics/documents";
import {
  createTimetableOverrideSchema,
  createTimetableSchema,
  generateTimetableSchema,
  upsertTimetableEntriesSchema,
} from "@arclivo/academics/schemas";
import { solveTimetableSchedule } from "@arclivo/academics/solver";
import { validateTimetableVersion } from "@arclivo/academics/conflicts";
import { recommendSubstituteTeachers } from "@arclivo/academics/substitute";
import {
  parseTimeToMinutes,
  type RoomAllocationPolicy,
  type SolverRoomDefinition,
  type SolverSlotDefinition,
  type SolverTeacherAvailabilityWindow,
  type SolverTeacherRule,
  type SolverTeachingRequirement,
  type TimetableValidationEntry,
} from "@arclivo/academics/types";
import { buildAcademicNotificationSeeds } from "@arclivo/notifications";
import { getStorageRoot, resolveAcademicPrivateStoragePath } from "@arclivo/storage";
import { type Prisma } from "@arclivo/database/client";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { getSchoolFeatureEntitlements } from "@arclivo/database/features";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
import { z } from "zod";
import {
  AcademicsServiceError,
  assertAcademicBranchAuthorized,
  getAllowedAcademicBranchFilterList,
  invalidateAcademicsWorkspaceCaches,
  recordAcademicAudit,
  requireUnlockedAcademicSessionInTx,
  runAcademicsTransaction,
  writeAcademicPrivateFile,
} from "./academics-auth";

async function loadSolverEnvironmentInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  branchId: string,
  academicSessionId: string,
) {
  const [slotRows, roomRows, empRows, qualRows, availRows, assignRows] = await Promise.all([
    tx.$queryRaw<
      Array<{
        id: string;
        template_id: string;
        shift_id: string;
        applicable_days: unknown;
        period_order: number;
        code: string;
        label: string;
        start_time: string;
        end_time: string;
        start_minute: number;
        end_minute: number;
        slot_type: string;
        is_schedulable_teaching: boolean;
      }>
    >`
      SELECT ps."id"::text, ps."template_id"::text, pt."shift_id"::text, pt."applicable_days",
             ps."period_order", ps."code", ps."label", ps."start_time", ps."end_time",
             ps."start_minute", ps."end_minute", ps."slot_type"::text, ps."is_schedulable_teaching"
      FROM "period_slots" ps
      JOIN "period_templates" pt ON pt."id" = ps."template_id" AND pt."school_id" = ps."school_id"
      WHERE ps."school_id" = ${schoolId}::uuid
        AND pt."branch_id" = ${branchId}::uuid
        AND pt."academic_session_id" = ${academicSessionId}::uuid
        AND pt."is_active" = true
      ORDER BY ps."period_order" ASC
    `,
    tx.$queryRaw<
      Array<{
        id: string;
        branch_id: string;
        code: string;
        name: string;
        capacity: number;
        room_type: string;
        is_shared: boolean;
        is_active: boolean;
      }>
    >`
      SELECT "id"::text, "branch_id"::text, "code", "name", "capacity", "room_type"::text, "is_shared", "is_active"
      FROM "classrooms"
      WHERE "school_id" = ${schoolId}::uuid AND "branch_id" = ${branchId}::uuid
    `,
    tx.$queryRaw<Array<{ id: string; display_name: string; status: string }>>`
      SELECT "id"::text, "display_name", "status"::text
      FROM "employees"
      WHERE "school_id" = ${schoolId}::uuid AND "archived_at" IS NULL AND "is_teacher" = true
    `,
    tx.$queryRaw<
      Array<{
        employee_id: string;
        subject_id: string;
        eligible_grade_ids: unknown;
        preferred_max_weekly_periods: number;
        contractual_max_weekly_periods: number;
        max_daily_periods: number;
        max_consecutive_periods: number;
        min_branch_travel_minutes: number;
      }>
    >`
      SELECT "employee_id"::text, "subject_id"::text, "eligible_grade_ids", "preferred_max_weekly_periods",
             "contractual_max_weekly_periods", "max_daily_periods", "max_consecutive_periods", "min_branch_travel_minutes"
      FROM "teacher_subject_qualifications"
      WHERE "school_id" = ${schoolId}::uuid AND "is_active" = true
    `,
    tx.$queryRaw<
      Array<{
        employee_id: string;
        branch_id: string | null;
        weekday: number;
        start_minute: number;
        end_minute: number;
        availability_type: string;
        is_hard_constraint: boolean;
      }>
    >`
      SELECT "employee_id"::text, "branch_id"::text, "weekday", "start_minute", "end_minute",
             "availability_type", "is_hard_constraint"
      FROM "teacher_availabilities"
      WHERE "school_id" = ${schoolId}::uuid AND "academic_session_id" = ${academicSessionId}::uuid
    `,
    tx.$queryRaw<
      Array<{
        id: string;
        branch_id: string;
        academic_class_id: string;
        grade_level_id: string;
        section_id: string | null;
        teaching_group_id: string | null;
        subject_id: string;
        subject_code: string;
        subject_name: string;
        required_room_type: string | null;
        homeroom_classroom_id: string | null;
        section_capacity: number | null;
        employee_id: string;
        required_weekly_periods: number;
        consecutive_periods_required: number;
      }>
    >`
      SELECT taa."id"::text, taa."branch_id"::text, taa."academic_class_id"::text, ac."grade_level_id"::text,
             taa."section_id"::text, taa."teaching_group_id"::text, taa."subject_id"::text,
             sub."code" AS "subject_code", sub."name" AS "subject_name", sub."required_room_type"::text,
             cs."homeroom_classroom_id"::text, cs."max_capacity" AS "section_capacity",
             taa."employee_id"::text, taa."required_weekly_periods", taa."consecutive_periods_required"
      FROM "teacher_academic_assignments" taa
      JOIN "academic_classes" ac ON ac."id" = taa."academic_class_id" AND ac."school_id" = taa."school_id"
      JOIN "subjects" sub ON sub."id" = taa."subject_id" AND sub."school_id" = taa."school_id"
      LEFT JOIN "class_sections" cs ON cs."id" = taa."section_id" AND cs."school_id" = taa."school_id"
      WHERE taa."school_id" = ${schoolId}::uuid
        AND taa."branch_id" = ${branchId}::uuid
        AND taa."academic_session_id" = ${academicSessionId}::uuid
        AND taa."status" = 'ACTIVE'
    `,
  ]);

  const slots: SolverSlotDefinition[] = [];
  for (const s of slotRows) {
    const days = Array.isArray(s.applicable_days)
      ? (s.applicable_days as number[])
      : [1, 2, 3, 4, 5];
    for (const weekday of days) {
      slots.push({
        periodSlotId: s.id,
        periodTemplateId: s.template_id,
        shiftId: s.shift_id,
        branchId,
        weekday,
        periodOrder: s.period_order,
        code: s.code,
        label: s.label,
        startTime: s.start_time,
        endTime: s.end_time,
        startMinute: s.start_minute,
        endMinute: s.end_minute,
        slotType: s.slot_type as SolverSlotDefinition["slotType"],
        isSchedulableTeaching: s.is_schedulable_teaching,
      });
    }
  }

  const rooms: SolverRoomDefinition[] = roomRows.map((r) => ({
    id: r.id,
    branchId: r.branch_id,
    code: r.code,
    name: r.name,
    capacity: r.capacity,
    roomType: r.room_type as SolverRoomDefinition["roomType"],
    isShared: r.is_shared,
    isActive: r.is_active,
  }));

  const teachers: SolverTeacherRule[] = empRows.map((e) => {
    const empQuals = qualRows.filter((q) => q.employee_id === e.id);
    const firstQ = empQuals[0];
    return {
      employeeId: e.id,
      displayName: e.display_name,
      qualifiedSubjectIds: empQuals.map((q) => q.subject_id),
      eligibleGradeIds: Array.isArray(firstQ?.eligible_grade_ids)
        ? (firstQ.eligible_grade_ids as string[])
        : [],
      contractualMaxWeeklyPeriods: firstQ?.contractual_max_weekly_periods ?? 30,
      preferredMaxWeeklyPeriods: firstQ?.preferred_max_weekly_periods ?? 24,
      maxDailyPeriods: firstQ?.max_daily_periods ?? 6,
      maxConsecutivePeriods: firstQ?.max_consecutive_periods ?? 3,
      minBranchTravelMinutes: firstQ?.min_branch_travel_minutes ?? 30,
      isActive: e.status === "ACTIVE",
    };
  });

  const availabilities: SolverTeacherAvailabilityWindow[] = availRows.map((a) => ({
    employeeId: a.employee_id,
    branchId: a.branch_id,
    weekday: a.weekday,
    startMinute: a.start_minute,
    endMinute: a.end_minute,
    availabilityType: a.availability_type as SolverTeacherAvailabilityWindow["availabilityType"],
    isHardConstraint: a.is_hard_constraint,
  }));

  const requirements: SolverTeachingRequirement[] = assignRows.map((a) => ({
    assignmentId: a.id,
    branchId: a.branch_id,
    academicClassId: a.academic_class_id,
    gradeLevelId: a.grade_level_id,
    sectionId: a.section_id,
    teachingGroupId: a.teaching_group_id,
    studentCount: a.section_capacity ?? 35,
    subjectId: a.subject_id,
    subjectCode: a.subject_code,
    subjectName: a.subject_name,
    primaryTeacherEmployeeId: a.employee_id,
    requiredWeeklyPeriods: a.required_weekly_periods,
    consecutivePeriodsRequired: a.consecutive_periods_required,
    maxPerDay: a.consecutive_periods_required > 1 ? a.consecutive_periods_required : 2,
    requiredRoomType: a.required_room_type as SolverTeachingRequirement["requiredRoomType"],
    homeroomClassroomId: a.homeroom_classroom_id,
    priority: a.consecutive_periods_required > 1 ? 90 : 60,
  }));

  return { slots, rooms, teachers, availabilities, requirements };
}

async function loadVersionEntriesInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  versionId: string,
) {
  const rows = await tx.$queryRaw<
    Array<{
      id: string;
      branch_id: string;
      shift_id: string;
      period_template_id: string;
      period_slot_id: string;
      weekday: number;
      start_time: string;
      end_time: string;
      start_minute: number;
      end_minute: number;
      academic_class_id: string;
      section_id: string | null;
      teaching_group_id: string | null;
      subject_id: string;
      subject_code: string;
      subject_name: string;
      primary_teacher_employee_id: string;
      co_teacher_employee_ids: unknown;
      classroom_id: string | null;
      room_policy: string;
      activity_type: string;
      effective_from: Date;
      effective_to: Date;
      is_locked: boolean;
      slot_type: string;
      is_schedulable_teaching: boolean;
      period_order: number;
    }>
  >`
    SELECT te."id"::text, te."branch_id"::text, te."shift_id"::text, te."period_template_id"::text,
           te."period_slot_id"::text, te."weekday", te."start_time", te."end_time", te."start_minute", te."end_minute",
           te."academic_class_id"::text, te."section_id"::text, te."teaching_group_id"::text,
           te."subject_id"::text, sub."code" AS "subject_code", sub."name" AS "subject_name",
           te."primary_teacher_employee_id"::text, te."co_teacher_employee_ids",
           te."classroom_id"::text, te."room_policy"::text, te."activity_type",
           te."effective_from", te."effective_to", te."is_locked",
           ps."slot_type"::text, ps."is_schedulable_teaching", ps."period_order"
    FROM "timetable_entries" te
    JOIN "subjects" sub ON sub."id" = te."subject_id" AND sub."school_id" = te."school_id"
    JOIN "period_slots" ps ON ps."id" = te."period_slot_id" AND ps."school_id" = te."school_id"
    WHERE te."school_id" = ${schoolId}::uuid AND te."version_id" = ${versionId}::uuid
    ORDER BY te."weekday" ASC, te."start_minute" ASC
  `;
  return rows.map<TimetableValidationEntry>((r) => ({
    id: r.id,
    branchId: r.branch_id,
    shiftId: r.shift_id,
    periodTemplateId: r.period_template_id,
    periodSlotId: r.period_slot_id,
    weekday: r.weekday,
    startTime: r.start_time,
    endTime: r.end_time,
    startMinute: r.start_minute,
    endMinute: r.end_minute,
    academicClassId: r.academic_class_id,
    sectionId: r.section_id,
    teachingGroupId: r.teaching_group_id,
    subjectId: r.subject_id,
    subjectCode: r.subject_code,
    subjectName: r.subject_name,
    primaryTeacherEmployeeId: r.primary_teacher_employee_id,
    coTeacherEmployeeIds: Array.isArray(r.co_teacher_employee_ids)
      ? (r.co_teacher_employee_ids as string[])
      : [],
    classroomId: r.classroom_id,
    roomPolicy: r.room_policy as RoomAllocationPolicy,
    activityType: r.activity_type,
    effectiveFrom: r.effective_from.toISOString().slice(0, 10),
    effectiveTo: r.effective_to.toISOString().slice(0, 10),
    isLocked: r.is_locked,
    slotType: r.slot_type as TimetableValidationEntry["slotType"],
    isSchedulableTeaching: r.is_schedulable_teaching,
    periodOrder: r.period_order,
  }));
}

export async function listTimetables(filters?: { branchId?: string; academicSessionId?: string }) {
  return runAcademicsTransaction(
    "timetable.view",
    async (tx, scope) => {
      const branchIds = getAllowedAcademicBranchFilterList(scope, filters?.branchId);
      const sessionId = filters?.academicSessionId ?? scope.activeAcademicSessionId;
      return tx.$queryRaw<
        Array<{
          id: string;
          branch_id: string;
          branch_name: string;
          academic_session_id: string;
          code: string;
          name: string;
          effective_from: Date;
          effective_to: Date;
          lifecycle_status: string;
          current_draft_version_id: string | null;
          published_version_id: string | null;
          draft_hard_conflict_count: number;
        }>
      >`
        SELECT t."id"::text, t."branch_id"::text, b."name" AS "branch_name",
               t."academic_session_id"::text, t."code", t."name",
               t."effective_from", t."effective_to", t."lifecycle_status"::text,
               t."current_draft_version_id"::text, t."published_version_id"::text,
               COALESCE(tv."hard_conflict_count", 0)::int AS "draft_hard_conflict_count"
        FROM "timetables" t
        JOIN "branches" b ON b."id" = t."branch_id" AND b."school_id" = t."school_id"
        LEFT JOIN "timetable_versions" tv ON tv."id" = t."current_draft_version_id" AND tv."school_id" = t."school_id"
        WHERE t."school_id" = ${scope.schoolId}::uuid
          AND t."archived_at" IS NULL
          AND (${branchIds}::text[] IS NULL OR t."branch_id"::text = ANY(${branchIds}::text[]))
          AND (${sessionId ?? null}::uuid IS NULL OR t."academic_session_id" = ${sessionId ?? null}::uuid)
        ORDER BY t."created_at" DESC
      `;
    },
    {
      allowSuspendedSchoolReadOnly: true,
      requestedBranchId: filters?.branchId,
      requireFeatureKey: "timetable",
    },
  );
}

export async function createTimetable(rawInput: unknown) {
  const input = createTimetableSchema.parse(rawInput);
  return runAcademicsTransaction(
    "timetable.create",
    async (tx, scope) => {
      assertAcademicBranchAuthorized(scope, input.branchId);
      await requireUnlockedAcademicSessionInTx(tx, scope.schoolId, input.academicSessionId);

      const timetableId = randomUUID();
      const draftVersionId = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "timetables" (
          "id", "school_id", "branch_id", "academic_session_id", "shift_id",
          "code", "name", "description", "effective_from", "effective_to", "current_draft_version_id", "created_by_user_id"
        )
        VALUES (
          ${timetableId}::uuid, ${scope.schoolId}::uuid, ${input.branchId}::uuid, ${input.academicSessionId}::uuid, ${input.shiftId ?? null}::uuid,
          ${input.code}, ${input.name}, ${input.description ?? null}, ${input.effectiveFrom}::date, ${input.effectiveTo}::date,
          ${draftVersionId}::uuid, ${scope.actorId}::uuid
        )
      `;
      await tx.$executeRaw`
        INSERT INTO "timetable_versions" ("id", "school_id", "timetable_id", "version_number", "source_type")
        VALUES (${draftVersionId}::uuid, ${scope.schoolId}::uuid, ${timetableId}::uuid, 1, 'MANUAL')
      `;

      await recordAcademicAudit(tx, scope, {
        action: "academics.timetable_created",
        entityType: "Timetable",
        entityId: timetableId,
        metadata: { code: input.code, branchId: input.branchId },
      });
      return { timetableId, draftVersionId, versionNumber: 1 };
    },
    { requestedBranchId: input.branchId, requireFeatureKey: "timetable" },
  );
}

function enrichEntriesWithRequirements(
  entries: TimetableValidationEntry[],
  requirements: SolverTeachingRequirement[],
): TimetableValidationEntry[] {
  return entries.map((entry) => {
    const req =
      requirements.find(
        (r) =>
          r.subjectId === entry.subjectId &&
          r.academicClassId === entry.academicClassId &&
          (r.sectionId ?? null) === (entry.sectionId ?? null) &&
          (r.teachingGroupId ?? null) === (entry.teachingGroupId ?? null),
      ) ??
      requirements.find(
        (r) => r.subjectId === entry.subjectId && r.academicClassId === entry.academicClassId,
      );
    return {
      ...entry,
      requiredRoomType: entry.requiredRoomType ?? req?.requiredRoomType ?? null,
      studentCount: entry.studentCount ?? req?.studentCount,
    };
  });
}

/**
 * Optimistic concurrency save of timetable draft slots + immediate authoritative conflict check.
 */
export async function saveTimetableVersionEntries(timetableId: string, rawInput: unknown) {
  const input = upsertTimetableEntriesSchema.parse(rawInput);
  return runAcademicsTransaction(
    "timetable.update",
    async (tx, scope) => {
      const versionRows = await tx.$queryRaw<
        Array<{
          id: string;
          timetable_id: string;
          branch_id: string;
          academic_session_id: string;
          status: string;
          is_immutable: boolean;
          lock_version: number;
        }>
      >`
        SELECT tv."id"::text, tv."timetable_id"::text, t."branch_id"::text, t."academic_session_id"::text,
               tv."status"::text, tv."is_immutable", tv."lock_version"
        FROM "timetable_versions" tv
        JOIN "timetables" t ON t."id" = tv."timetable_id" AND t."school_id" = tv."school_id"
        WHERE tv."school_id" = ${scope.schoolId}::uuid AND tv."id" = ${input.versionId}::uuid AND tv."timetable_id" = ${timetableId}::uuid
        LIMIT 1
        FOR UPDATE
      `;
      const ver = versionRows[0];
      if (!ver)
        throw new AcademicsServiceError("Timetable version not found.", 404, "VERSION_NOT_FOUND");
      assertAcademicBranchAuthorized(scope, ver.branch_id);
      await requireUnlockedAcademicSessionInTx(tx, scope.schoolId, ver.academic_session_id);

      if (ver.is_immutable || ver.status === "PUBLISHED") {
        throw new AcademicsServiceError(
          "Published timetable versions are immutable; clone or create a new draft version.",
          409,
          "IMMUTABLE_VERSION",
        );
      }
      if (
        input.expectedLockVersion !== undefined &&
        ver.lock_version !== input.expectedLockVersion
      ) {
        throw new AcademicsServiceError(
          "Timetable version was modified concurrently by another administrator.",
          409,
          "STALE_LOCK_VERSION",
        );
      }

      const env = await loadSolverEnvironmentInTx(
        tx,
        scope.schoolId,
        ver.branch_id,
        ver.academic_session_id,
      );
      const slotMap = new Map(env.slots.map((s) => [`${s.periodSlotId}:${s.weekday}`, s]));

      await tx.$executeRaw`
        DELETE FROM "timetable_entries" WHERE "school_id" = ${scope.schoolId}::uuid AND "version_id" = ${ver.id}::uuid
      `;

      const materialized: TimetableValidationEntry[] = [];
      for (const item of input.entries) {
        const slot = slotMap.get(`${item.periodSlotId}:${item.weekday}`);
        if (!slot) {
          throw new AcademicsServiceError(
            `Period slot ${item.periodSlotId} is not configured on weekday ${item.weekday}.`,
            400,
            "INVALID_SLOT",
          );
        }
        const entryId = item.id ?? randomUUID();
        await tx.$executeRaw`
          INSERT INTO "timetable_entries" (
            "id", "school_id", "branch_id", "academic_session_id", "timetable_id", "version_id",
            "shift_id", "period_template_id", "period_slot_id", "weekday",
            "start_time", "end_time", "start_minute", "end_minute",
            "academic_class_id", "section_id", "teaching_group_id", "subject_id",
            "primary_teacher_employee_id", "co_teacher_employee_ids", "classroom_id",
            "room_policy", "activity_type", "effective_from", "effective_to", "is_locked", "notes"
          )
          VALUES (
            ${entryId}::uuid, ${scope.schoolId}::uuid, ${ver.branch_id}::uuid, ${ver.academic_session_id}::uuid,
            ${ver.timetable_id}::uuid, ${ver.id}::uuid, ${slot.shiftId}::uuid, ${item.periodTemplateId}::uuid, ${item.periodSlotId}::uuid,
            ${item.weekday}, ${slot.startTime}, ${slot.endTime}, ${slot.startMinute}, ${slot.endMinute},
            ${item.academicClassId}::uuid, ${item.sectionId ?? null}::uuid, ${item.teachingGroupId ?? null}::uuid, ${item.subjectId}::uuid,
            ${item.primaryTeacherEmployeeId}::uuid, ${JSON.stringify(item.coTeacherEmployeeIds)}::jsonb, ${item.classroomId ?? null}::uuid,
            ${item.roomPolicy}::"RoomAllocationPolicy", ${item.activityType}, ${item.effectiveFrom}::date, ${item.effectiveTo}::date,
            ${item.isLocked}, ${item.notes ?? null}
          )
        `;
        materialized.push({
          id: entryId,
          branchId: ver.branch_id,
          shiftId: slot.shiftId,
          periodTemplateId: item.periodTemplateId,
          periodSlotId: item.periodSlotId,
          weekday: item.weekday,
          startTime: slot.startTime,
          endTime: slot.endTime,
          startMinute: slot.startMinute,
          endMinute: slot.endMinute,
          academicClassId: item.academicClassId,
          sectionId: item.sectionId ?? null,
          teachingGroupId: item.teachingGroupId ?? null,
          subjectId: item.subjectId,
          primaryTeacherEmployeeId: item.primaryTeacherEmployeeId,
          coTeacherEmployeeIds: item.coTeacherEmployeeIds,
          classroomId: item.classroomId ?? null,
          roomPolicy: item.roomPolicy,
          activityType: item.activityType,
          effectiveFrom: item.effectiveFrom,
          effectiveTo: item.effectiveTo,
          isLocked: item.isLocked,
          slotType: slot.slotType,
          isSchedulableTeaching: slot.isSchedulableTeaching,
        });
      }

      const report = validateTimetableVersion({
        entries: enrichEntriesWithRequirements(materialized, env.requirements),
        slots: env.slots,
        rooms: env.rooms,
        teachers: env.teachers,
        availabilities: env.availabilities,
        requirements: env.requirements,
        enforceCompleteness: false,
      });

      await tx.$executeRaw`
        DELETE FROM "timetable_conflicts" WHERE "school_id" = ${scope.schoolId}::uuid AND "version_id" = ${ver.id}::uuid
      `;
      for (const c of report.conflicts) {
        await tx.$executeRaw`
          INSERT INTO "timetable_conflicts" ("id", "school_id", "timetable_id", "version_id", "entry_id", "conflicting_entry_id", "severity", "category", "message", "remediation_hint", "metadata")
          VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${ver.timetable_id}::uuid, ${ver.id}::uuid, ${c.entryId ?? null}::uuid, ${c.conflictingEntryId ?? null}::uuid, ${c.severity}::"TimetableConflictSeverity", ${c.category}::"TimetableConflictCategory", ${c.message}, ${c.remediationHint}, ${JSON.stringify(c.metadata)}::jsonb)
        `;
      }

      await tx.$executeRaw`
        UPDATE "timetable_versions"
        SET "lock_version" = "lock_version" + 1,
            "hard_conflict_count" = ${report.hardConflictCount},
            "soft_conflict_count" = ${report.softConflictCount},
            "soft_score" = ${report.softScore},
            "updated_at" = CURRENT_TIMESTAMP
        WHERE "school_id" = ${scope.schoolId}::uuid AND "id" = ${ver.id}::uuid
      `;

      await invalidateAcademicsWorkspaceCaches(scope.schoolId);
      return { versionId: ver.id, nextLockVersion: ver.lock_version + 1, validation: report };
    },
    { requireFeatureKey: "timetable" },
  );
}

export async function runTimetableGenerationJob(rawInput: unknown) {
  const input = generateTimetableSchema.parse(rawInput);
  return runAcademicsTransaction(
    "timetable.generate",
    async (tx, scope) => {
      const ttRows = await tx.$queryRaw<
        Array<{
          id: string;
          branch_id: string;
          academic_session_id: string;
          effective_from: Date;
          effective_to: Date;
          name: string;
        }>
      >`
        SELECT "id"::text, "branch_id"::text, "academic_session_id"::text, "effective_from", "effective_to", "name"
        FROM "timetables"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "id" = ${input.timetableId}::uuid AND "archived_at" IS NULL
        LIMIT 1
      `;
      const tt = ttRows[0];
      if (!tt) throw new AcademicsServiceError("Timetable not found.", 404, "TIMETABLE_NOT_FOUND");
      assertAcademicBranchAuthorized(scope, tt.branch_id);
      await requireUnlockedAcademicSessionInTx(tx, scope.schoolId, tt.academic_session_id);

      const jobId = randomUUID();
      const targetVerNumRows = await tx.$queryRaw<Array<{ max_v: number }>>`
        SELECT COALESCE(MAX("version_number"), 0)::int AS "max_v"
        FROM "timetable_versions"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "timetable_id" = ${tt.id}::uuid
      `;
      const nextVerNumber = (targetVerNumRows[0]?.max_v ?? 0) + 1;
      const newVersionId = randomUUID();

      await tx.$executeRaw`
        INSERT INTO "timetable_generation_jobs" (
          "id", "school_id", "branch_id", "academic_session_id", "timetable_id", "target_version_id",
          "status", "seed", "max_duration_ms", "max_iterations", "constraint_config", "requested_by_user_id", "started_at"
        )
        VALUES (
          ${jobId}::uuid, ${scope.schoolId}::uuid, ${tt.branch_id}::uuid, ${tt.academic_session_id}::uuid,
          ${tt.id}::uuid, ${newVersionId}::uuid, 'GENERATING'::"TimetableGenerationStatus",
          ${input.seed}, ${input.maxDurationMs}, ${input.maxIterations}, ${JSON.stringify(input)}::jsonb,
          ${scope.actorId}::uuid, CURRENT_TIMESTAMP
        )
      `;

      const env = await loadSolverEnvironmentInTx(
        tx,
        scope.schoolId,
        tt.branch_id,
        tt.academic_session_id,
      );
      const lockedEntries = input.sourceVersionId
        ? (await loadVersionEntriesInTx(tx, scope.schoolId, input.sourceVersionId)).filter(
            (e) => e.isLocked,
          )
        : [];

      const solverResult = solveTimetableSchedule({
        schoolId: scope.schoolId,
        effectiveFrom: tt.effective_from.toISOString().slice(0, 10),
        effectiveTo: tt.effective_to.toISOString().slice(0, 10),
        slots: env.slots,
        rooms: env.rooms,
        teachers: env.teachers,
        availabilities: env.availabilities,
        requirements: env.requirements,
        lockedEntries,
        options: {
          seed: input.seed,
          maxDurationMs: input.maxDurationMs,
          maxIterations: input.maxIterations,
          avoidSameSubjectBackToBack: input.avoidSameSubjectBackToBack,
          preferEvenDailySpread: input.preferEvenDailySpread,
          respectPreferredTeacherWindows: input.respectPreferredTeacherWindows,
          respectPreferredSubjectPeriods: input.respectPreferredSubjectPeriods,
        },
      });

      await tx.$executeRaw`
        INSERT INTO "timetable_versions" (
          "id", "school_id", "timetable_id", "version_number", "source_type", "generation_job_id",
          "hard_conflict_count", "soft_conflict_count", "soft_score"
        )
        VALUES (
          ${newVersionId}::uuid, ${scope.schoolId}::uuid, ${tt.id}::uuid, ${nextVerNumber}, 'AUTO_GENERATED', ${jobId}::uuid,
          ${solverResult.validation.hardConflictCount}, ${solverResult.validation.softConflictCount}, ${solverResult.validation.softScore}
        )
      `;

      for (const e of solverResult.entries) {
        await tx.$executeRaw`
          INSERT INTO "timetable_entries" (
            "id", "school_id", "branch_id", "academic_session_id", "timetable_id", "version_id",
            "shift_id", "period_template_id", "period_slot_id", "weekday",
            "start_time", "end_time", "start_minute", "end_minute",
            "academic_class_id", "section_id", "teaching_group_id", "subject_id",
            "primary_teacher_employee_id", "co_teacher_employee_ids", "classroom_id",
            "room_policy", "activity_type", "effective_from", "effective_to", "is_locked"
          )
          VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${e.branchId}::uuid, ${tt.academic_session_id}::uuid,
            ${tt.id}::uuid, ${newVersionId}::uuid, ${e.shiftId}::uuid, ${e.periodTemplateId}::uuid, ${e.periodSlotId}::uuid,
            ${e.weekday}, ${e.startTime}, ${e.endTime}, ${e.startMinute}, ${e.endMinute},
            ${e.academicClassId}::uuid, ${e.sectionId ?? null}::uuid, ${e.teachingGroupId ?? null}::uuid, ${e.subjectId}::uuid,
            ${e.primaryTeacherEmployeeId}::uuid, ${JSON.stringify(e.coTeacherEmployeeIds ?? [])}::jsonb, ${e.classroomId ?? null}::uuid,
            ${e.roomPolicy}::"RoomAllocationPolicy", ${e.activityType}, ${e.effectiveFrom}::date, ${e.effectiveTo}::date, ${e.isLocked}
          )
        `;
      }

      for (const c of solverResult.validation.conflicts) {
        await tx.$executeRaw`
          INSERT INTO "timetable_conflicts" ("id", "school_id", "timetable_id", "version_id", "severity", "category", "message", "remediation_hint", "metadata")
          VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${tt.id}::uuid, ${newVersionId}::uuid, ${c.severity}::"TimetableConflictSeverity", ${c.category}::"TimetableConflictCategory", ${c.message}, ${c.remediationHint}, ${JSON.stringify(c.metadata)}::jsonb)
        `;
      }

      await tx.$executeRaw`
        UPDATE "timetable_generation_jobs"
        SET "status" = ${solverResult.status}::"TimetableGenerationStatus",
            "progress_percent" = 100,
            "total_slots_required" = ${solverResult.stats.requiredSlots},
            "scheduled_slots_count" = ${solverResult.stats.scheduledSlots},
            "hard_conflict_count" = ${solverResult.validation.hardConflictCount},
            "soft_score" = ${solverResult.stats.softScore},
            "diagnostics" = ${JSON.stringify({ bottlenecks: solverResult.bottlenecks, stats: solverResult.stats })}::jsonb,
            "completed_at" = CURRENT_TIMESTAMP
        WHERE "school_id" = ${scope.schoolId}::uuid AND "id" = ${jobId}::uuid
      `;

      await tx.$executeRaw`
        UPDATE "timetables"
        SET "current_draft_version_id" = ${newVersionId}::uuid, "updated_at" = CURRENT_TIMESTAMP
        WHERE "school_id" = ${scope.schoolId}::uuid AND "id" = ${tt.id}::uuid
      `;

      const notifications = buildAcademicNotificationSeeds([
        {
          eventType:
            solverResult.status === "INFEASIBLE" ? "TIMETABLE_INFEASIBLE" : "TIMETABLE_GENERATED",
          entityId: jobId,
          branchId: tt.branch_id,
          referenceCode: `v${nextVerNumber}`,
        },
      ]);

      await recordAcademicAudit(tx, scope, {
        action: "academics.timetable_generated",
        entityType: "TimetableGenerationJob",
        entityId: jobId,
        metadata: {
          status: solverResult.status,
          scheduledSlots: solverResult.stats.scheduledSlots,
          hardConflicts: solverResult.validation.hardConflictCount,
          notificationsPrepared: notifications.length,
        },
      });
      await invalidateAcademicsWorkspaceCaches(scope.schoolId);

      return {
        jobId,
        versionId: newVersionId,
        versionNumber: nextVerNumber,
        status: solverResult.status,
        validation: solverResult.validation,
        bottlenecks: solverResult.bottlenecks,
        stats: solverResult.stats,
      };
    },
    { requireFeatureKey: "timetable" },
  );
}

/**
 * Atomic, serialized lock-protected publication of an approved timetable version.
 * Rejects publication when unresolved HARD conflicts exist or concurrent overlapping publication is active.
 */
export async function publishTimetableVersion(
  timetableId: string,
  versionId: string,
  notes?: string,
) {
  return runAcademicsTransaction(
    "timetable.publish",
    async (tx, scope) => {
      // Serialize publication per timetable row
      const ttRows = await tx.$queryRaw<
        Array<{
          id: string;
          school_id: string;
          branch_id: string;
          branch_name: string;
          academic_session_id: string;
          session_name: string;
          shift_id: string | null;
          name: string;
          school_name: string;
          effective_from: Date;
          effective_to: Date;
        }>
      >`
        SELECT t."id"::text, t."school_id"::text, t."branch_id"::text, b."name" AS "branch_name",
               t."academic_session_id"::text, s."name" AS "session_name", t."shift_id"::text,
               t."name", sc."name" AS "school_name", t."effective_from", t."effective_to"
        FROM "timetables" t
        JOIN "schools" sc ON sc."id" = t."school_id"
        JOIN "branches" b ON b."id" = t."branch_id" AND b."school_id" = t."school_id"
        JOIN "academic_sessions" s ON s."id" = t."academic_session_id" AND s."school_id" = t."school_id"
        WHERE t."school_id" = ${scope.schoolId}::uuid AND t."id" = ${timetableId}::uuid
        LIMIT 1
        FOR UPDATE OF t
      `;
      const tt = ttRows[0];
      if (!tt) throw new AcademicsServiceError("Timetable not found.", 404, "TIMETABLE_NOT_FOUND");
      assertAcademicBranchAuthorized(scope, tt.branch_id);
      await requireUnlockedAcademicSessionInTx(tx, scope.schoolId, tt.academic_session_id);

      const verRows = await tx.$queryRaw<
        Array<{ id: string; version_number: number; status: string }>
      >`
        SELECT "id"::text, "version_number", "status"::text
        FROM "timetable_versions"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "id" = ${versionId}::uuid AND "timetable_id" = ${tt.id}::uuid
        LIMIT 1
        FOR UPDATE
      `;
      const ver = verRows[0];
      if (!ver)
        throw new AcademicsServiceError("Target version not found.", 404, "VERSION_NOT_FOUND");

      // Re-run authoritative conflict validation directly before publication
      const env = await loadSolverEnvironmentInTx(
        tx,
        scope.schoolId,
        tt.branch_id,
        tt.academic_session_id,
      );
      const entries = enrichEntriesWithRequirements(
        await loadVersionEntriesInTx(tx, scope.schoolId, ver.id),
        env.requirements,
      );
      const report = validateTimetableVersion({
        entries,
        slots: env.slots,
        rooms: env.rooms,
        teachers: env.teachers,
        availabilities: env.availabilities,
        requirements: env.requirements,
        enforceCompleteness: false,
      });

      if (report.hardConflictCount > 0) {
        throw new AcademicsServiceError(
          `Cannot publish version v${ver.version_number} while ${report.hardConflictCount} hard scheduling conflict(s) remain unresolved.`,
          422,
          "HARD_CONFLICTS_EXIST",
          report.conflicts.filter((c) => c.severity === "HARD"),
        );
      }

      // Check concurrent active publication collision for other timetables on overlapping date/shift/branch
      const overlapPubs = await tx.$queryRaw<Array<{ id: string; timetable_id: string }>>`
        SELECT "id"::text, "timetable_id"::text
        FROM "timetable_publications"
        WHERE "school_id" = ${scope.schoolId}::uuid
          AND "branch_id" = ${tt.branch_id}::uuid
          AND "academic_session_id" = ${tt.academic_session_id}::uuid
          AND "timetable_id" <> ${tt.id}::uuid
          AND "is_active" = true
          AND "effective_from" <= ${tt.effective_to}::date
          AND "effective_to" >= ${tt.effective_from}::date
        LIMIT 1
      `;
      if (overlapPubs.length > 0) {
        throw new AcademicsServiceError(
          "Another active timetable publication already covers this branch and overlapping effective date range.",
          409,
          "CONCURRENT_PUBLICATION_CONFLICT",
        );
      }

      // Generate immutable VPS PDF snapshot
      const pdfRes = await generateTimetablePdf({
        schoolName: tt.school_name,
        branchName: tt.branch_name,
        sessionName: tt.session_name,
        timetableTitle: tt.name,
        versionNumber: ver.version_number,
        effectiveRange: `${tt.effective_from.toISOString().slice(0, 10)} to ${tt.effective_to.toISOString().slice(0, 10)}`,
        viewType: "BRANCH_MASTER",
        subjectTitle: `Published Master Schedule v${ver.version_number}`,
        rows: entries.map((e) => ({
          weekdayLabel: formatWeekdayShort(e.weekday),
          startTime: e.startTime,
          endTime: e.endTime,
          periodLabel: `P${e.periodOrder ?? ""}`,
          subjectLabel: e.subjectName ?? e.subjectCode ?? e.subjectId,
          sectionOrGroupLabel: e.sectionId ? "Section" : "Group",
          teacherLabel: e.primaryTeacherEmployeeId.slice(0, 8),
          roomLabel: e.classroomId ? e.classroomId.slice(0, 8) : "TBD",
        })),
        generatedAt: new Date().toISOString(),
      });

      const stored = await writeAcademicPrivateFile(tx, scope.schoolId, "timetables", pdfRes.buffer);
      const checksumSha256 = createHash("sha256").update(pdfRes.buffer).digest("hex");

      await tx.$executeRaw`
        INSERT INTO "file_assets" (
          "id", "school_id", "branch_id", "uploaded_by_user_id", "category", "visibility",
          "original_name", "storage_key", "mime_type", "size_bytes", "checksum_sha256"
        )
        VALUES (
          ${stored.fileId}::uuid, ${scope.schoolId}::uuid, ${tt.branch_id}::uuid, ${scope.actorId}::uuid,
          'ACADEMICS'::"FileCategory", 'PRIVATE'::"FileVisibility",
          ${`${tt.name}-v${ver.version_number}.pdf`}, ${stored.storageKey}, 'application/pdf',
          ${pdfRes.buffer.length}, ${checksumSha256}
        )
      `;

      // Supersede prior active publication for THIS timetable & freeze version immutably
      await tx.$executeRaw`
        UPDATE "timetable_publications"
        SET "is_active" = false, "superseded_at" = CURRENT_TIMESTAMP
        WHERE "school_id" = ${scope.schoolId}::uuid AND "timetable_id" = ${tt.id}::uuid AND "is_active" = true
      `;

      await tx.$executeRaw`
        UPDATE "timetable_versions"
        SET "status" = 'PUBLISHED'::"TimetableLifecycleStatus",
            "is_immutable" = true,
            "approved_by_user_id" = ${scope.actorId}::uuid,
            "approved_at" = COALESCE("approved_at", CURRENT_TIMESTAMP),
            "published_by_user_id" = ${scope.actorId}::uuid,
            "published_at" = CURRENT_TIMESTAMP,
            "updated_at" = CURRENT_TIMESTAMP
        WHERE "school_id" = ${scope.schoolId}::uuid AND "id" = ${ver.id}::uuid
      `;

      const publicationId = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "timetable_publications" (
          "id", "school_id", "branch_id", "academic_session_id", "timetable_id", "version_id",
          "effective_from", "effective_to", "published_by_user_id", "approved_by_user_id",
          "pdf_file_asset_id", "snapshot_hash", "notes", "is_active"
        )
        VALUES (
          ${publicationId}::uuid, ${scope.schoolId}::uuid, ${tt.branch_id}::uuid, ${tt.academic_session_id}::uuid,
          ${tt.id}::uuid, ${ver.id}::uuid, ${tt.effective_from}, ${tt.effective_to},
          ${scope.actorId}::uuid, ${scope.actorId}::uuid, ${stored.fileId}::uuid, ${pdfRes.snapshotHash},
          ${notes ?? null}, true
        )
      `;

      await tx.$executeRaw`
        UPDATE "timetables"
        SET "lifecycle_status" = 'PUBLISHED'::"TimetableLifecycleStatus",
            "published_version_id" = ${ver.id}::uuid,
            "approved_by_user_id" = ${scope.actorId}::uuid,
            "approved_at" = CURRENT_TIMESTAMP,
            "updated_at" = CURRENT_TIMESTAMP
        WHERE "school_id" = ${scope.schoolId}::uuid AND "id" = ${tt.id}::uuid
      `;

      const notifications = buildAcademicNotificationSeeds([
        {
          eventType: "TIMETABLE_PUBLISHED",
          entityId: publicationId,
          branchId: tt.branch_id,
          referenceCode: `v${ver.version_number}`,
        },
      ]);
      await recordAcademicAudit(tx, scope, {
        action: "academics.timetable_published",
        entityType: "TimetablePublication",
        entityId: publicationId,
        metadata: {
          versionNumber: ver.version_number,
          pdfAssetId: stored.fileId,
          notificationsPrepared: notifications.length,
        },
      });
      await invalidateAcademicsWorkspaceCaches(scope.schoolId);

      return {
        publicationId,
        versionId: ver.id,
        versionNumber: ver.version_number,
        pdfFileAssetId: stored.fileId,
        snapshotHash: pdfRes.snapshotHash,
      };
    },
    { requireFeatureKey: "timetable" },
  );
}

/**
 * Date-specific timetable override & validated substitute teacher assignment.
 * Preserves immutable base version entries untouched and strictly blocks unavailable/overlapping substitutes.
 */
export async function createTimetableOverrideAndSubstitute(rawInput: unknown) {
  const input = createTimetableOverrideSchema.parse(rawInput);
  return runAcademicsTransaction(
    input.substituteTeacherEmployeeId
      ? "timetable.manage_substitutions"
      : "timetable.manage_overrides",
    async (tx, scope) => {
      const entryRows = await tx.$queryRaw<
        Array<{
          id: string;
          branch_id: string;
          academic_session_id: string;
          shift_id: string;
          period_template_id: string;
          period_slot_id: string;
          weekday: number;
          start_time: string;
          end_time: string;
          start_minute: number;
          end_minute: number;
          academic_class_id: string;
          section_id: string | null;
          subject_id: string;
          primary_teacher_employee_id: string;
          classroom_id: string | null;
          effective_from: Date;
          effective_to: Date;
        }>
      >`
        SELECT "id"::text, "branch_id"::text, "academic_session_id"::text, "shift_id"::text,
               "period_template_id"::text, "period_slot_id"::text, "weekday", "start_time", "end_time",
               "start_minute", "end_minute", "academic_class_id"::text, "section_id"::text,
               "subject_id"::text, "primary_teacher_employee_id"::text, "classroom_id"::text,
               "effective_from", "effective_to"
        FROM "timetable_entries"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "id" = ${input.baseEntryId}::uuid AND "version_id" = ${input.versionId}::uuid
        LIMIT 1
      `;
      const baseEntry = entryRows[0];
      if (!baseEntry)
        throw new AcademicsServiceError("Base timetable entry not found.", 404, "ENTRY_NOT_FOUND");
      assertAcademicBranchAuthorized(scope, baseEntry.branch_id);
      await requireUnlockedAcademicSessionInTx(tx, scope.schoolId, baseEntry.academic_session_id);

      const newStartMin = input.newStartTime
        ? parseTimeToMinutes(input.newStartTime)
        : baseEntry.start_minute;
      const newEndMin = input.newEndTime
        ? parseTimeToMinutes(input.newEndTime)
        : baseEntry.end_minute;

      if (input.substituteTeacherEmployeeId) {
        const env = await loadSolverEnvironmentInTx(
          tx,
          scope.schoolId,
          baseEntry.branch_id,
          baseEntry.academic_session_id,
        );
        const versionEntries = await loadVersionEntriesInTx(tx, scope.schoolId, input.versionId);
        const weeklyCounts: Record<string, number> = {};
        for (const e of versionEntries) {
          weeklyCounts[e.primaryTeacherEmployeeId] =
            (weeklyCounts[e.primaryTeacherEmployeeId] ?? 0) + 1;
        }
        const candidates = recommendSubstituteTeachers({
          targetEntry: {
            id: baseEntry.id,
            branchId: baseEntry.branch_id,
            shiftId: baseEntry.shift_id,
            periodTemplateId: baseEntry.period_template_id,
            periodSlotId: baseEntry.period_slot_id,
            weekday: baseEntry.weekday,
            startTime: input.newStartTime ?? baseEntry.start_time,
            endTime: input.newEndTime ?? baseEntry.end_time,
            startMinute: newStartMin,
            endMinute: newEndMin,
            academicClassId: baseEntry.academic_class_id,
            sectionId: baseEntry.section_id,
            subjectId: baseEntry.subject_id,
            primaryTeacherEmployeeId: baseEntry.primary_teacher_employee_id,
            classroomId: input.newClassroomId ?? baseEntry.classroom_id,
            roomPolicy: "FIXED_HOMEROOM",
            activityType: "THEORY",
            effectiveFrom: baseEntry.effective_from.toISOString().slice(0, 10),
            effectiveTo: baseEntry.effective_to.toISOString().slice(0, 10),
            isLocked: false,
          },
          teachers: env.teachers,
          availabilities: env.availabilities,
          activeDayEntries: versionEntries.filter(
            (e) => e.weekday === baseEntry.weekday && e.id !== baseEntry.id,
          ),
          weeklyScheduledCounts: weeklyCounts,
        });
        const match = candidates.find((c) => c.employeeId === input.substituteTeacherEmployeeId);
        if (!match) {
          throw new AcademicsServiceError(
            "Substitute candidate not found among active school teachers.",
            404,
            "SUBSTITUTE_NOT_FOUND",
          );
        }
        if (match.rejectionReason) {
          throw new AcademicsServiceError(
            match.rejectionReason,
            422,
            "SUBSTITUTE_TEACHER_UNAVAILABLE",
          );
        }
      }

      const overrideId = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "timetable_overrides" (
          "id", "school_id", "branch_id", "academic_session_id", "timetable_id", "version_id",
          "base_entry_id", "override_date", "override_type",
          "new_start_time", "new_end_time", "new_start_minute", "new_end_minute",
          "new_classroom_id", "substitute_teacher_employee_id", "reason", "created_by_user_id"
        )
        VALUES (
          ${overrideId}::uuid, ${scope.schoolId}::uuid, ${baseEntry.branch_id}::uuid, ${baseEntry.academic_session_id}::uuid,
          ${input.timetableId}::uuid, ${input.versionId}::uuid, ${baseEntry.id}::uuid, ${input.overrideDate}::date,
          ${input.overrideType}, ${input.newStartTime ?? null}, ${input.newEndTime ?? null},
          ${input.newStartTime ? newStartMin : null}, ${input.newEndTime ? newEndMin : null},
          ${input.newClassroomId ?? null}::uuid, ${input.substituteTeacherEmployeeId ?? null}::uuid,
          ${input.reason}, ${scope.actorId}::uuid
        )
      `;

      let substituteAssignmentId: string | null = null;
      if (input.substituteTeacherEmployeeId) {
        substituteAssignmentId = randomUUID();
        await tx.$executeRaw`
          INSERT INTO "substitute_teacher_assignments" (
            "id", "school_id", "branch_id", "academic_session_id", "override_id", "base_entry_id",
            "substitute_date", "absent_teacher_employee_id", "substitute_teacher_employee_id",
            "subject_id", "section_id", "classroom_id", "start_time", "end_time", "start_minute", "end_minute",
            "unavailability_reason", "assigned_by_user_id"
          )
          VALUES (
            ${substituteAssignmentId}::uuid, ${scope.schoolId}::uuid, ${baseEntry.branch_id}::uuid, ${baseEntry.academic_session_id}::uuid,
            ${overrideId}::uuid, ${baseEntry.id}::uuid, ${input.overrideDate}::date, ${baseEntry.primary_teacher_employee_id}::uuid,
            ${input.substituteTeacherEmployeeId}::uuid, ${baseEntry.subject_id}::uuid, ${baseEntry.section_id ?? null}::uuid,
            ${input.newClassroomId ?? baseEntry.classroom_id ?? null}::uuid,
            ${input.newStartTime ?? baseEntry.start_time}, ${input.newEndTime ?? baseEntry.end_time},
            ${newStartMin}, ${newEndMin}, ${input.reason}, ${scope.actorId}::uuid
          )
        `;
      }

      await recordAcademicAudit(tx, scope, {
        action: substituteAssignmentId
          ? "academics.substitute_assigned"
          : "academics.timetable_override_created",
        entityType: "TimetableOverride",
        entityId: overrideId,
        metadata: { overrideType: input.overrideType, overrideDate: input.overrideDate },
      });
      await invalidateAcademicsWorkspaceCaches(scope.schoolId);
      return { overrideId, substituteAssignmentId, baseEntryPreserved: true };
    },
    { requireFeatureKey: "timetable" },
  );
}

export async function downloadTimetablePublicationPdf(publicationId: string) {
  return runAcademicsTransaction(
    "timetable.export",
    async (tx, scope) => {
      const rows = await tx.$queryRaw<
        Array<{
          id: string;
          branch_id: string;
          pdf_file_asset_id: string | null;
          storage_key: string | null;
          original_name: string | null;
        }>
      >`
        SELECT tp."id"::text, tp."branch_id"::text, tp."pdf_file_asset_id"::text,
               fa."storage_key", fa."original_name"
        FROM "timetable_publications" tp
        LEFT JOIN "file_assets" fa ON fa."id" = tp."pdf_file_asset_id" AND fa."school_id" = tp."school_id"
        WHERE tp."school_id" = ${scope.schoolId}::uuid AND tp."id" = ${publicationId}::uuid
        LIMIT 1
      `;
      const pub = rows[0];
      if (!pub || !pub.pdf_file_asset_id) {
        throw new AcademicsServiceError("Published timetable PDF not found.", 404, "PDF_NOT_FOUND");
      }
      assertAcademicBranchAuthorized(scope, pub.branch_id);

      const absPath = resolveAcademicPrivateStoragePath(
        getStorageRoot(),
        scope.schoolId,
        "timetables",
        pub.pdf_file_asset_id,
      );
      const bytes = await readFile(absPath);
      return {
        fileName: pub.original_name ?? "timetable.pdf",
        bytes,
      };
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

export async function getTimetableDetail(timetableId: string) {
  return runAcademicsTransaction(
    "timetable.view",
    async (tx, scope) => {
      const ttRows = await tx.$queryRaw<
        Array<{
          id: string;
          branch_id: string;
          branch_name: string;
          academic_session_id: string;
          session_name: string;
          code: string;
          name: string;
          effective_from: Date;
          effective_to: Date;
          lifecycle_status: string;
          current_draft_version_id: string | null;
          published_version_id: string | null;
        }>
      >`
        SELECT t."id"::text, t."branch_id"::text, b."name" AS "branch_name",
               t."academic_session_id"::text, s."name" AS "session_name",
               t."code", t."name", t."effective_from", t."effective_to",
               t."lifecycle_status"::text, t."current_draft_version_id"::text, t."published_version_id"::text
        FROM "timetables" t
        JOIN "branches" b ON b."id" = t."branch_id" AND b."school_id" = t."school_id"
        JOIN "academic_sessions" s ON s."id" = t."academic_session_id" AND s."school_id" = t."school_id"
        WHERE t."school_id" = ${scope.schoolId}::uuid AND t."id" = ${timetableId}::uuid
        LIMIT 1
      `;
      const tt = ttRows[0];
      if (!tt) throw new AcademicsServiceError("Timetable not found.", 404, "TIMETABLE_NOT_FOUND");
      assertAcademicBranchAuthorized(scope, tt.branch_id);

      const activeVersionId = tt.current_draft_version_id ?? tt.published_version_id;
      const [versions, entries, conflicts, publications, recentJobs] = await Promise.all([
        tx.$queryRaw<
          Array<{
            id: string;
            version_number: number;
            lock_version: number;
            status: string;
            hard_conflict_count: number;
            soft_conflict_count: number;
            soft_score: number;
            is_immutable: boolean;
            created_at: Date;
          }>
        >`
          SELECT "id"::text, "version_number", "lock_version", "status"::text,
                 "hard_conflict_count", "soft_conflict_count", "soft_score", "is_immutable", "created_at"
          FROM "timetable_versions"
          WHERE "school_id" = ${scope.schoolId}::uuid AND "timetable_id" = ${tt.id}::uuid
          ORDER BY "version_number" DESC
        `,
        activeVersionId
          ? loadVersionEntriesInTx(tx, scope.schoolId, activeVersionId)
          : Promise.resolve([]),
        activeVersionId
          ? tx.$queryRaw<
              Array<{
                id: string;
                severity: string;
                category: string;
                message: string;
                remediation_hint: string | null;
              }>
            >`
              SELECT "id"::text, "severity"::text, "category"::text, "message", "remediation_hint"
              FROM "timetable_conflicts"
              WHERE "school_id" = ${scope.schoolId}::uuid AND "version_id" = ${activeVersionId}::uuid
            `
          : Promise.resolve([]),
        tx.$queryRaw<
          Array<{
            id: string;
            version_id: string;
            is_active: boolean;
            created_at: Date;
            pdf_file_asset_id: string | null;
          }>
        >`
          SELECT "id"::text, "version_id"::text, "is_active", "created_at", "pdf_file_asset_id"::text
          FROM "timetable_publications"
          WHERE "school_id" = ${scope.schoolId}::uuid AND "timetable_id" = ${tt.id}::uuid
          ORDER BY "created_at" DESC
        `,
        tx.$queryRaw<
          Array<{
            id: string;
            status: string;
            progress_percent: number;
            hard_conflict_count: number;
            soft_score: number;
            diagnostics: unknown;
            created_at: Date;
          }>
        >`
          SELECT "id"::text, "status"::text, "progress_percent", "hard_conflict_count", "soft_score", "diagnostics", "created_at"
          FROM "timetable_generation_jobs"
          WHERE "school_id" = ${scope.schoolId}::uuid AND "timetable_id" = ${tt.id}::uuid
          ORDER BY "created_at" DESC
          LIMIT 10
        `,
      ]);

      return { timetable: tt, versions, entries, conflicts, publications, recentJobs };
    },
    { allowSuspendedSchoolReadOnly: true, requireFeatureKey: "timetable" },
  );
}

export async function submitOrApproveTimetableVersion(
  timetableId: string,
  versionId: string,
  targetStage: "IN_REVIEW" | "APPROVED",
) {
  const perm = targetStage === "APPROVED" ? "timetable.approve" : "timetable.update";
  return runAcademicsTransaction(
    perm,
    async (tx, scope) => {
      const updated = await tx.$queryRaw<
        Array<{ id: string; status: string; hard_conflict_count: number }>
      >`
        UPDATE "timetable_versions"
        SET "status" = ${targetStage}::"TimetableLifecycleStatus",
            "submitted_by_user_id" = COALESCE("submitted_by_user_id", ${scope.actorId}::uuid),
            "submitted_at" = COALESCE("submitted_at", CURRENT_TIMESTAMP),
            "approved_by_user_id" = CASE WHEN ${targetStage} = 'APPROVED' THEN ${scope.actorId}::uuid ELSE "approved_by_user_id" END,
            "approved_at" = CASE WHEN ${targetStage} = 'APPROVED' THEN CURRENT_TIMESTAMP ELSE "approved_at" END,
            "updated_at" = CURRENT_TIMESTAMP
        WHERE "school_id" = ${scope.schoolId}::uuid AND "id" = ${versionId}::uuid AND "timetable_id" = ${timetableId}::uuid
        RETURNING "id"::text, "status"::text, "hard_conflict_count"
      `;
      if (!updated[0])
        throw new AcademicsServiceError("Timetable version not found.", 404, "VERSION_NOT_FOUND");
      if (targetStage === "APPROVED" && updated[0].hard_conflict_count > 0) {
        throw new AcademicsServiceError(
          "Resolve all hard scheduling conflicts before approving.",
          422,
          "HARD_CONFLICTS_EXIST",
        );
      }
      return updated[0]!;
    },
    { requireFeatureKey: "timetable" },
  );
}

export async function cancelTimetableGenerationJob(jobId: string) {
  return runAcademicsTransaction(
    "timetable.generate",
    async (tx, scope) => {
      const updated = await tx.$queryRaw<Array<{ id: string; status: string }>>`
        UPDATE "timetable_generation_jobs"
        SET "cancellation_requested" = true,
            "status" = CASE WHEN "status"::text IN ('QUEUED', 'VALIDATING_INPUT', 'GENERATING') THEN 'CANCELLED'::"TimetableGenerationStatus" ELSE "status" END,
            "completed_at" = COALESCE("completed_at", CURRENT_TIMESTAMP)
        WHERE "school_id" = ${scope.schoolId}::uuid AND "id" = ${jobId}::uuid
        RETURNING "id"::text, "status"::text
      `;
      if (!updated[0])
        throw new AcademicsServiceError("Generation job not found.", 404, "JOB_NOT_FOUND");
      return updated[0]!;
    },
    { requireFeatureKey: "timetable" },
  );
}

export async function listSubstituteRecommendationsForSlot(params: {
  versionId: string;
  baseEntryId: string;
}) {
  return runAcademicsTransaction(
    "timetable.manage_substitutions",
    async (tx, scope) => {
      const entries = await loadVersionEntriesInTx(tx, scope.schoolId, params.versionId);
      const target = entries.find((e) => e.id === params.baseEntryId);
      if (!target)
        throw new AcademicsServiceError("Timetable entry not found.", 404, "ENTRY_NOT_FOUND");
      assertAcademicBranchAuthorized(scope, target.branchId);

      const sessRows = await tx.$queryRaw<Array<{ academic_session_id: string }>>`
        SELECT "academic_session_id"::text FROM "timetables" t
        JOIN "timetable_versions" tv ON tv."timetable_id" = t."id" AND tv."school_id" = t."school_id"
        WHERE t."school_id" = ${scope.schoolId}::uuid AND tv."id" = ${params.versionId}::uuid
        LIMIT 1
      `;
      const env = await loadSolverEnvironmentInTx(
        tx,
        scope.schoolId,
        target.branchId,
        sessRows[0]?.academic_session_id ?? scope.activeAcademicSessionId ?? "",
      );
      const weeklyCounts: Record<string, number> = {};
      for (const e of entries) {
        weeklyCounts[e.primaryTeacherEmployeeId] =
          (weeklyCounts[e.primaryTeacherEmployeeId] ?? 0) + 1;
      }
      return recommendSubstituteTeachers({
        targetEntry: target,
        teachers: env.teachers,
        availabilities: env.availabilities,
        activeDayEntries: entries.filter((e) => e.weekday === target.weekday && e.id !== target.id),
        weeklyScheduledCounts: weeklyCounts,
      });
    },
    { allowSuspendedSchoolReadOnly: true, requireFeatureKey: "timetable" },
  );
}

export async function getDailyTimetableSchedule(filters: { dateIso: string; branchId?: string }) {
  return runAcademicsTransaction(
    "timetable.view",
    async (tx, scope) => {
      const branchIds = getAllowedAcademicBranchFilterList(scope, filters.branchId);
      const parsedDate = new Date(`${filters.dateIso}T00:00:00Z`);
      const weekday = parsedDate.getUTCDay();

      const [entries, overrides] = await Promise.all([
        tx.$queryRaw<
          Array<{
            id: string;
            branch_id: string;
            timetable_id: string;
            version_id: string;
            start_time: string;
            end_time: string;
            subject_name: string;
            class_name: string;
            section_name: string | null;
            teacher_name: string;
            teacher_employee_id: string;
            room_code: string | null;
          }>
        >`
          SELECT te."id"::text, te."branch_id"::text, te."timetable_id"::text, te."version_id"::text,
                 te."start_time", te."end_time", sub."name" AS "subject_name", ac."name" AS "class_name",
                 cs."name" AS "section_name", emp."display_name" AS "teacher_name",
                 emp."id"::text AS "teacher_employee_id", r."code" AS "room_code"
          FROM "timetable_entries" te
          JOIN "timetable_publications" tp ON tp."version_id" = te."version_id" AND tp."school_id" = te."school_id" AND tp."is_active" = true
          JOIN "subjects" sub ON sub."id" = te."subject_id" AND sub."school_id" = te."school_id"
          JOIN "academic_classes" ac ON ac."id" = te."academic_class_id" AND ac."school_id" = te."school_id"
          LEFT JOIN "class_sections" cs ON cs."id" = te."section_id" AND cs."school_id" = te."school_id"
          JOIN "employees" emp ON emp."id" = te."primary_teacher_employee_id" AND emp."school_id" = te."school_id"
          LEFT JOIN "classrooms" r ON r."id" = te."classroom_id" AND r."school_id" = te."school_id"
          WHERE te."school_id" = ${scope.schoolId}::uuid
            AND te."weekday" = ${weekday}
            AND (${branchIds}::text[] IS NULL OR te."branch_id"::text = ANY(${branchIds}::text[]))
          ORDER BY te."start_minute" ASC
        `,
        tx.$queryRaw<
          Array<{
            id: string;
            base_entry_id: string;
            override_type: string;
            new_start_time: string | null;
            new_end_time: string | null;
            substitute_teacher_name: string | null;
            reason: string;
            status: string;
          }>
        >`
          SELECT o."id"::text, o."base_entry_id"::text, o."override_type", o."new_start_time", o."new_end_time",
                 e."display_name" AS "substitute_teacher_name", o."reason", o."status"::text
          FROM "timetable_overrides" o
          LEFT JOIN "employees" e ON e."id" = o."substitute_teacher_employee_id" AND e."school_id" = o."school_id"
          WHERE o."school_id" = ${scope.schoolId}::uuid
            AND o."override_date" = ${filters.dateIso}::date
            AND o."status" = 'ACTIVE'::"TimetableOverrideStatus"
        `,
      ]);

      const overrideMap = new Map(overrides.map((o) => [o.base_entry_id, o]));
      return {
        dateIso: filters.dateIso,
        weekday,
        slots: entries.map((e) => ({
          ...e,
          activeOverride: overrideMap.get(e.id) ?? null,
        })),
      };
    },
    {
      allowSuspendedSchoolReadOnly: true,
      requestedBranchId: filters.branchId,
      requireFeatureKey: "timetable",
    },
  );
}

/** Student self-service read of the active published timetable for the verified active enrollment. */
export async function getOwnStudentTimetable(dateIso?: string) {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) {
    throw new AcademicsServiceError(
      "A verified school membership is required.",
      401,
      "UNAUTHENTICATED",
    );
  }
  const resolvedWorkspace = await resolveSchoolWorkspaceContext({ actor });
  if (
    resolvedWorkspace.status !== "READY" ||
    resolvedWorkspace.context.schoolId !== actor.schoolId
  ) {
    throw new AcademicsServiceError(
      "Active school workspace context is unavailable.",
      403,
      "WORKSPACE_UNAVAILABLE",
    );
  }
  const workspace = resolvedWorkspace.context;
  if (!workspace.academicSessionId) {
    throw new AcademicsServiceError(
      "No academic session is selected for this workspace.",
      409,
      "ACADEMIC_SESSION_REQUIRED",
    );
  }

  const selectedDate = dateIso ?? new Date().toISOString().slice(0, 10);
  const validDate = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .safeParse(selectedDate);
  const parsedDate = new Date(`${selectedDate}T00:00:00.000Z`);
  if (
    !validDate.success ||
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== selectedDate
  ) {
    throw new AcademicsServiceError("Date must use YYYY-MM-DD format.", 400, "INVALID_DATE");
  }
  const weekday = parsedDate.getUTCDay();

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId },
    async (tx) => {
      const entitlements = await getSchoolFeatureEntitlements(tx, {
        schoolId: actor.schoolId!,
      }).catch(() => null);
      const timetableFeature = entitlements?.find((feature) => feature.key === "timetable");
      if (timetableFeature && !timetableFeature.enabled) {
        throw new AcademicsServiceError(
          "The active school subscription does not include timetables.",
          403,
          "FEATURE_NOT_ENTITLED",
        );
      }
      const link = await tx.studentAccountLink.findFirst({
        where: {
          schoolId: actor.schoolId!,
          userId: actor.userId,
          membershipId: actor.membershipId!,
          status: "ACTIVE",
        },
        select: { studentId: true },
      });
      if (!link)
        throw new AcademicsServiceError(
          "No active student identity is linked to this membership.",
          403,
          "STUDENT_LINK_REQUIRED",
        );

      const enrollment = await tx.studentEnrollment.findFirst({
        where: {
          schoolId: actor.schoolId!,
          studentId: link.studentId,
          academicSessionId: workspace.academicSessionId!,
          status: "ACTIVE",
        },
        select: { branchId: true, className: true, sectionName: true },
      });
      if (!enrollment)
        return { date: selectedDate, weekday, className: null, sectionName: null, slots: [] };

      const slots = await tx.$queryRaw<
        Array<{
          id: string;
          start_time: string;
          end_time: string;
          subject_name: string;
          teacher_name: string;
          room_code: string | null;
        }>
      >`
        SELECT te."id"::text, te."start_time", te."end_time",
               sub."name" AS "subject_name", emp."display_name" AS "teacher_name", room."code" AS "room_code"
        FROM "timetable_entries" te
        JOIN "timetable_publications" pub
          ON pub."version_id" = te."version_id" AND pub."school_id" = te."school_id" AND pub."is_active" = true
        JOIN "timetables" tt
          ON tt."id" = te."timetable_id" AND tt."school_id" = te."school_id"
        JOIN "academic_classes" ac
          ON ac."id" = te."academic_class_id" AND ac."school_id" = te."school_id"
        LEFT JOIN "class_sections" section
          ON section."id" = te."section_id" AND section."school_id" = te."school_id"
        JOIN "subjects" sub ON sub."id" = te."subject_id" AND sub."school_id" = te."school_id"
        JOIN "employees" emp ON emp."id" = te."primary_teacher_employee_id" AND emp."school_id" = te."school_id"
        LEFT JOIN "classrooms" room ON room."id" = te."classroom_id" AND room."school_id" = te."school_id"
        WHERE te."school_id" = ${actor.schoolId}::uuid
          AND te."branch_id" = ${enrollment.branchId}::uuid
          AND te."academic_session_id" = ${workspace.academicSessionId}::uuid
          AND tt."academic_session_id" = ${workspace.academicSessionId}::uuid
          AND te."weekday" = ${weekday}
          AND ac."name" = ${enrollment.className}
          AND ((${enrollment.sectionName}::text IS NULL AND te."section_id" IS NULL)
            OR (${enrollment.sectionName}::text IS NOT NULL AND (te."section_id" IS NULL OR section."name" = ${enrollment.sectionName})))
          AND te."effective_from" <= ${selectedDate}::date AND te."effective_to" >= ${selectedDate}::date
          AND tt."effective_from" <= ${selectedDate}::date AND tt."effective_to" >= ${selectedDate}::date
        ORDER BY te."start_minute" ASC
      `;
      if (!slots.length) {
        return {
          date: selectedDate,
          weekday,
          className: enrollment.className,
          sectionName: enrollment.sectionName,
          slots: [],
        };
      }

      const overrides = await tx.$queryRaw<
        Array<{
          base_entry_id: string;
          override_type: string;
          new_start_time: string | null;
          new_end_time: string | null;
          substitute_teacher_name: string | null;
          reason: string;
          status: string;
        }>
      >`
        SELECT o."base_entry_id"::text, o."override_type", o."new_start_time", o."new_end_time",
               substitute."display_name" AS "substitute_teacher_name", o."reason", o."status"::text
        FROM "timetable_overrides" o
        LEFT JOIN "employees" substitute
          ON substitute."id" = o."substitute_teacher_employee_id" AND substitute."school_id" = o."school_id"
        WHERE o."school_id" = ${actor.schoolId}::uuid
          AND o."override_date" = ${selectedDate}::date
          AND o."status" = 'ACTIVE'::"TimetableOverrideStatus"
          AND o."base_entry_id"::text = ANY(${slots.map((slot) => slot.id)}::text[])
      `;
      const overrideMap = new Map(overrides.map((override) => [override.base_entry_id, override]));
      return {
        date: selectedDate,
        weekday,
        className: enrollment.className,
        sectionName: enrollment.sectionName,
        slots: slots.map((slot) => ({ ...slot, activeOverride: overrideMap.get(slot.id) ?? null })),
      };
    },
  );
}
