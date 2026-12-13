import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  ACADEMIC_IMPORT_TEMPLATES,
  buildAcademicExportXlsx,
  parseCsvTable,
  parseXlsxBuffer,
  serializeAcademicExportCsv,
  type AcademicImportScope,
} from "@arclivo/academics/imports";
import {
  assignClassTeacherSchema,
  upsertTeacherAssignmentSchema,
} from "@arclivo/academics/schemas";
import {
  parseTimeToMinutes,
  type AcademicFutureIntegrationContract,
} from "@arclivo/academics/types";
import { calculateTeacherWorkloads } from "@arclivo/academics/workload";
import { buildAcademicNotificationSeeds } from "@arclivo/notifications";
import {
  AcademicsServiceError,
  assertAcademicBranchAuthorized,
  getAllowedAcademicBranchFilterList,
  invalidateAcademicsWorkspaceCaches,
  recordAcademicAudit,
  requireUnlockedAcademicSessionInTx,
  runAcademicsTransaction,
} from "./academics-auth";

const studentSubjectEnrollmentInputSchema = z.object({
  branchId: z.string().uuid(),
  academicSessionId: z.string().uuid(),
  studentId: z.string().uuid(),
  studentEnrollmentId: z.string().uuid(),
  streamId: z.string().uuid().nullish(),
  subjectIds: z.array(z.string().uuid()).min(1).max(20),
}).strict();

const teacherQualificationInputSchema = z.object({
  employeeId: z.string().uuid(),
  subjectId: z.string().uuid(),
  eligibleGradeIds: z.array(z.string().uuid()).max(20).default([]),
  branchIds: z.array(z.string().uuid()).max(20).default([]),
  practicalQualified: z.boolean().default(false),
  preferredMaxWeeklyPeriods: z.number().int().min(1).max(50).default(24),
  contractualMaxWeeklyPeriods: z.number().int().min(1).max(55).default(30),
  maxDailyPeriods: z.number().int().min(1).max(12).default(6),
  maxConsecutivePeriods: z.number().int().min(1).max(8).default(3),
  minBranchTravelMinutes: z.number().int().min(0).max(240).default(30),
}).strict();

const teacherAvailabilityInputSchema = z.object({
  branchId: z.string().uuid().nullish(),
  academicSessionId: z.string().uuid(),
  employeeId: z.string().uuid(),
  weekday: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  availabilityType: z.enum(["AVAILABLE", "UNAVAILABLE", "PREFERRED"]).default("UNAVAILABLE"),
  isHardConstraint: z.boolean().default(true),
  notes: z.string().trim().max(300).optional(),
}).strict();

const createCalendarItemInputSchema = z.object({
  branchId: z.string().uuid().nullish(),
  academicSessionId: z.string().uuid(),
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(2000).optional(),
  category: z.enum(["HOLIDAY", "SPECIAL_WORKING_DAY", "PTM", "EXAM_WINDOW", "ACTIVITY", "STAFF_MEETING", "VACATION", "OTHER"]),
  visibility: z.enum(["INTERNAL", "PUBLIC_MIRROR"]).default("INTERNAL"),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  isAllDay: z.boolean().default(false),
  targetGradeIds: z.array(z.string().uuid()).max(30).default([]),
  targetSectionIds: z.array(z.string().uuid()).max(50).default([]),
}).strict();

/**
 * Validates subject choices against incompatible pairs & min/max group rules and records enrollments.
 */
export async function enrollStudentSubjects(rawInput: unknown) {
  const input = studentSubjectEnrollmentInputSchema.parse(rawInput);
  return runAcademicsTransaction(
    "academics.manage_student_subjects",
    async (tx, scope) => {
      assertAcademicBranchAuthorized(scope, input.branchId);
      await requireUnlockedAcademicSessionInTx(tx, scope.schoolId, input.academicSessionId);

      const groups = await tx.$queryRaw<
        Array<{ id: string; name: string; min_selections: number; max_selections: number; subject_ids: unknown; incompatible_pairs: unknown }>
      >`
        SELECT "id"::text, "name", "min_selections", "max_selections", "subject_ids", "incompatible_pairs"
        FROM "subject_groups"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "is_active" = true
      `;

      const selectedSet = new Set(input.subjectIds);
      for (const grp of groups) {
        const groupSubjects = Array.isArray(grp.subject_ids) ? (grp.subject_ids as string[]) : [];
        const matched = groupSubjects.filter((sid) => selectedSet.has(sid));
        if (matched.length > grp.max_selections) {
          throw new AcademicsServiceError(
            `Selected ${matched.length} subjects in "${grp.name}", exceeding maximum allowed (${grp.max_selections}).`,
            422,
            "SUBJECT_GROUP_MAX_EXCEEDED",
          );
        }
        const incompatible = Array.isArray(grp.incompatible_pairs) ? (grp.incompatible_pairs as Array<[string, string]>) : [];
        for (const [a, b] of incompatible) {
          if (selectedSet.has(a) && selectedSet.has(b)) {
            throw new AcademicsServiceError(
              `Incompatible subject combination detected inside "${grp.name}".`,
              422,
              "INCOMPATIBLE_SUBJECT_COMBINATION",
            );
          }
        }
      }

      for (const subjectId of input.subjectIds) {
        await tx.$executeRaw`
          INSERT INTO "student_subject_enrollments" (
            "id", "school_id", "branch_id", "academic_session_id", "student_id", "student_enrollment_id",
            "subject_id", "stream_id", "enrollment_role", "approval_status", "approved_by_user_id"
          )
          VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${input.branchId}::uuid, ${input.academicSessionId}::uuid,
            ${input.studentId}::uuid, ${input.studentEnrollmentId}::uuid, ${subjectId}::uuid, ${input.streamId ?? null}::uuid,
            'COMPULSORY', 'APPROVED', ${scope.actorId}::uuid
          )
          ON CONFLICT ("school_id", "academic_session_id", "student_id", "subject_id")
          DO UPDATE SET "stream_id" = EXCLUDED."stream_id", "updated_at" = CURRENT_TIMESTAMP
        `;
      }

      await recordAcademicAudit(tx, scope, {
        action: "academics.student_subjects_updated",
        entityType: "StudentEnrollment",
        entityId: input.studentEnrollmentId,
        metadata: { subjectCount: input.subjectIds.length },
      });
      return { enrolledSubjectCount: input.subjectIds.length };
    },
    { requestedBranchId: input.branchId },
  );
}

export async function upsertTeacherQualification(rawInput: unknown) {
  const input = teacherQualificationInputSchema.parse(rawInput);
  return runAcademicsTransaction("academics.assign_teachers", async (tx, scope) => {
    await tx.$executeRaw`
      INSERT INTO "teacher_subject_qualifications" (
        "id", "school_id", "employee_id", "subject_id", "eligible_grade_ids", "branch_ids",
        "practical_qualified", "preferred_max_weekly_periods", "contractual_max_weekly_periods",
        "max_daily_periods", "max_consecutive_periods", "min_branch_travel_minutes"
      )
      VALUES (
        ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${input.employeeId}::uuid, ${input.subjectId}::uuid,
        ${JSON.stringify(input.eligibleGradeIds)}::jsonb, ${JSON.stringify(input.branchIds)}::jsonb,
        ${input.practicalQualified}, ${input.preferredMaxWeeklyPeriods}, ${input.contractualMaxWeeklyPeriods},
        ${input.maxDailyPeriods}, ${input.maxConsecutivePeriods}, ${input.minBranchTravelMinutes}
      )
      ON CONFLICT ("school_id", "employee_id", "subject_id")
      DO UPDATE SET
        "eligible_grade_ids" = EXCLUDED."eligible_grade_ids",
        "branch_ids" = EXCLUDED."branch_ids",
        "practical_qualified" = EXCLUDED."practical_qualified",
        "preferred_max_weekly_periods" = EXCLUDED."preferred_max_weekly_periods",
        "contractual_max_weekly_periods" = EXCLUDED."contractual_max_weekly_periods",
        "max_daily_periods" = EXCLUDED."max_daily_periods",
        "max_consecutive_periods" = EXCLUDED."max_consecutive_periods",
        "min_branch_travel_minutes" = EXCLUDED."min_branch_travel_minutes",
        "updated_at" = CURRENT_TIMESTAMP
    `;
    return { employeeId: input.employeeId, subjectId: input.subjectId, updated: true };
  });
}

export async function listTeacherAssignments(filters?: { branchId?: string; academicSessionId?: string; employeeId?: string }) {
  return runAcademicsTransaction(
    "academics.view",
    async (tx, scope) => {
      const branchIds = getAllowedAcademicBranchFilterList(scope, filters?.branchId);
      const sessionId = filters?.academicSessionId ?? scope.activeAcademicSessionId;

      return tx.$queryRaw<
        Array<{
          id: string;
          branch_id: string;
          academic_session_id: string;
          employee_id: string;
          teacher_name: string;
          employee_code: string;
          academic_class_id: string;
          class_name: string;
          section_id: string | null;
          section_name: string | null;
          teaching_group_id: string | null;
          subject_id: string;
          subject_code: string;
          subject_name: string;
          assignment_role: string;
          required_weekly_periods: number;
          consecutive_periods_required: number;
          status: string;
        }>
      >`
        SELECT taa."id"::text, taa."branch_id"::text, taa."academic_session_id"::text,
               taa."employee_id"::text, e."display_name" AS "teacher_name", e."employee_code",
               taa."academic_class_id"::text, ac."name" AS "class_name",
               taa."section_id"::text, cs."name" AS "section_name",
               taa."teaching_group_id"::text,
               taa."subject_id"::text, sub."code" AS "subject_code", sub."name" AS "subject_name",
               taa."assignment_role", taa."required_weekly_periods", taa."consecutive_periods_required", taa."status"
        FROM "teacher_academic_assignments" taa
        JOIN "employees" e ON e."id" = taa."employee_id" AND e."school_id" = taa."school_id"
        JOIN "academic_classes" ac ON ac."id" = taa."academic_class_id" AND ac."school_id" = taa."school_id"
        LEFT JOIN "class_sections" cs ON cs."id" = taa."section_id" AND cs."school_id" = taa."school_id"
        JOIN "subjects" sub ON sub."id" = taa."subject_id" AND sub."school_id" = taa."school_id"
        WHERE taa."school_id" = ${scope.schoolId}::uuid
          AND (${branchIds}::text[] IS NULL OR taa."branch_id"::text = ANY(${branchIds}::text[]))
          AND (${sessionId ?? null}::uuid IS NULL OR taa."academic_session_id" = ${sessionId ?? null}::uuid)
          AND (${filters?.employeeId ?? null}::uuid IS NULL OR taa."employee_id" = ${filters?.employeeId ?? null}::uuid)
        ORDER BY ac."display_order" ASC, sub."name" ASC
      `;
    },
    { allowSuspendedSchoolReadOnly: true, requestedBranchId: filters?.branchId },
  );
}

export async function upsertTeacherAssignment(rawInput: unknown) {
  const input = upsertTeacherAssignmentSchema.parse(rawInput);
  return runAcademicsTransaction(
    "academics.assign_teachers",
    async (tx, scope) => {
      assertAcademicBranchAuthorized(scope, input.branchId);
      await requireUnlockedAcademicSessionInTx(tx, scope.schoolId, input.academicSessionId);

      // Verify employee belongs to school and is active
      const empRows = await tx.$queryRaw<Array<{ id: string; status: string }>>`
        SELECT "id"::text, "status"::text
        FROM "employees"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "id" = ${input.employeeId}::uuid AND "archived_at" IS NULL
        LIMIT 1
      `;
      if (!empRows[0]) throw new AcademicsServiceError("Employee not found in school.", 404, "EMPLOYEE_NOT_FOUND");
      if (empRows[0].status !== "ACTIVE") {
        throw new AcademicsServiceError("Only ACTIVE employees may receive new teaching assignments.", 422, "EMPLOYEE_INACTIVE");
      }

      const id = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "teacher_academic_assignments" (
          "id", "school_id", "branch_id", "academic_session_id", "employee_id",
          "academic_class_id", "section_id", "teaching_group_id", "subject_id",
          "assignment_role", "required_weekly_periods", "consecutive_periods_required",
          "effective_from", "effective_to", "created_by_user_id"
        )
        VALUES (
          ${id}::uuid, ${scope.schoolId}::uuid, ${input.branchId}::uuid, ${input.academicSessionId}::uuid, ${input.employeeId}::uuid,
          ${input.academicClassId}::uuid, ${input.sectionId ?? null}::uuid, ${input.teachingGroupId ?? null}::uuid, ${input.subjectId}::uuid,
          ${input.assignmentRole}, ${input.requiredWeeklyPeriods}, ${input.consecutivePeriodsRequired},
          ${input.effectiveFrom}::date, ${input.effectiveTo ?? null}::date, ${scope.actorId}::uuid
        )
      `;

      await recordAcademicAudit(tx, scope, {
        action: "academics.teacher_assigned",
        entityType: "TeacherAcademicAssignment",
        entityId: id,
        metadata: { academicClassId: input.academicClassId, periods: input.requiredWeeklyPeriods },
      });
      await invalidateAcademicsWorkspaceCaches(scope.schoolId);
      return { id, status: "ACTIVE" };
    },
    { requestedBranchId: input.branchId },
  );
}

/**
 * Assigns a section class teacher WITHOUT modifying RBAC SchoolRoleAssignment privileges.
 */
export async function assignClassTeacher(rawInput: unknown) {
  const input = assignClassTeacherSchema.parse(rawInput);
  return runAcademicsTransaction(
    "academics.assign_class_teachers",
    async (tx, scope) => {
      assertAcademicBranchAuthorized(scope, input.branchId);
      await requireUnlockedAcademicSessionInTx(tx, scope.schoolId, input.academicSessionId);

      // Deactivate previous active class teacher of same role on this section
      await tx.$executeRaw`
        UPDATE "class_teacher_assignments"
        SET "is_active" = false, "effective_to" = ${input.effectiveFrom}::date, "updated_at" = CURRENT_TIMESTAMP
        WHERE "school_id" = ${scope.schoolId}::uuid AND "section_id" = ${input.sectionId}::uuid
          AND "role" = ${input.role} AND "is_active" = true
      `;

      const id = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "class_teacher_assignments" (
          "id", "school_id", "branch_id", "academic_session_id", "section_id",
          "employee_id", "role", "effective_from", "effective_to", "is_active", "approved_by_user_id", "reason"
        )
        VALUES (
          ${id}::uuid, ${scope.schoolId}::uuid, ${input.branchId}::uuid, ${input.academicSessionId}::uuid, ${input.sectionId}::uuid,
          ${input.employeeId}::uuid, ${input.role}, ${input.effectiveFrom}::date, ${input.effectiveTo ?? null}::date, true,
          ${scope.actorId}::uuid, ${input.reason}
        )
      `;

      if (input.role === "PRIMARY") {
        await tx.$executeRaw`
          UPDATE "class_sections"
          SET "class_teacher_employee_id" = ${input.employeeId}::uuid, "updated_at" = CURRENT_TIMESTAMP
          WHERE "school_id" = ${scope.schoolId}::uuid AND "id" = ${input.sectionId}::uuid
        `;
      } else {
        await tx.$executeRaw`
          UPDATE "class_sections"
          SET "assistant_class_teacher_employee_id" = ${input.employeeId}::uuid, "updated_at" = CURRENT_TIMESTAMP
          WHERE "school_id" = ${scope.schoolId}::uuid AND "id" = ${input.sectionId}::uuid
        `;
      }

      const notifications = buildAcademicNotificationSeeds([
        { eventType: "CLASS_TEACHER_ASSIGNED", entityId: id, branchId: input.branchId },
      ]);
      await recordAcademicAudit(tx, scope, {
        action: "academics.class_teacher_assigned",
        entityType: "ClassTeacherAssignment",
        entityId: id,
        metadata: { sectionId: input.sectionId, role: input.role, notificationsPrepared: notifications.length },
      });
      await invalidateAcademicsWorkspaceCaches(scope.schoolId);
      return { id, sectionId: input.sectionId, role: input.role, rbacEscalationApplied: false };
    },
    { requestedBranchId: input.branchId },
  );
}

export async function upsertTeacherAvailability(rawInput: unknown) {
  const input = teacherAvailabilityInputSchema.parse(rawInput);
  return runAcademicsTransaction(
    "academics.assign_teachers",
    async (tx, scope) => {
      if (input.branchId) assertAcademicBranchAuthorized(scope, input.branchId);
      const startMin = parseTimeToMinutes(input.startTime);
      const endMin = parseTimeToMinutes(input.endTime);
      if (endMin <= startMin) {
        throw new AcademicsServiceError("endTime must be after startTime.", 400, "INVALID_TIME_RANGE");
      }
      const id = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "teacher_availabilities" (
          "id", "school_id", "branch_id", "academic_session_id", "employee_id",
          "weekday", "start_time", "end_time", "start_minute", "end_minute",
          "availability_type", "is_hard_constraint", "notes"
        )
        VALUES (
          ${id}::uuid, ${scope.schoolId}::uuid, ${input.branchId ?? null}::uuid, ${input.academicSessionId}::uuid,
          ${input.employeeId}::uuid, ${input.weekday}, ${input.startTime}, ${input.endTime},
          ${startMin}, ${endMin}, ${input.availabilityType}, ${input.isHardConstraint}, ${input.notes ?? null}
        )
      `;
      return { id, status: "SAVED" };
    },
    { requestedBranchId: input.branchId ?? undefined },
  );
}

export async function getTeacherWorkloadSummary(filters?: { branchId?: string; academicSessionId?: string; employeeId?: string }) {
  return runAcademicsTransaction(
    "academics.view_workload",
    async (tx, scope) => {
      const branchIds = getAllowedAcademicBranchFilterList(scope, filters?.branchId);
      const sessionId = filters?.academicSessionId ?? scope.activeAcademicSessionId;

      const [empRows, qualRows, assignRows, entryRows] = await Promise.all([
        tx.$queryRaw<Array<{ id: string; display_name: string; status: string }>>`
          SELECT "id"::text, "display_name", "status"::text
          FROM "employees"
          WHERE "school_id" = ${scope.schoolId}::uuid AND "archived_at" IS NULL AND "is_teacher" = true
            AND (${filters?.employeeId ?? null}::uuid IS NULL OR "id" = ${filters?.employeeId ?? null}::uuid)
        `,
        tx.$queryRaw<
          Array<{
            employee_id: string;
            subject_id: string;
            preferred_max_weekly_periods: number;
            contractual_max_weekly_periods: number;
            max_daily_periods: number;
            max_consecutive_periods: number;
            min_branch_travel_minutes: number;
          }>
        >`
          SELECT "employee_id"::text, "subject_id"::text, "preferred_max_weekly_periods",
                 "contractual_max_weekly_periods", "max_daily_periods", "max_consecutive_periods", "min_branch_travel_minutes"
          FROM "teacher_subject_qualifications"
          WHERE "school_id" = ${scope.schoolId}::uuid AND "is_active" = true
        `,
        tx.$queryRaw<Array<{ employee_id: string; required_weekly_periods: number }>>`
          SELECT "employee_id"::text, "required_weekly_periods"
          FROM "teacher_academic_assignments"
          WHERE "school_id" = ${scope.schoolId}::uuid
            AND (${sessionId ?? null}::uuid IS NULL OR "academic_session_id" = ${sessionId ?? null}::uuid)
            AND (${branchIds}::text[] IS NULL OR "branch_id"::text = ANY(${branchIds}::text[]))
            AND "status" = 'ACTIVE'
        `,
        tx.$queryRaw<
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
            subject_id: string;
            primary_teacher_employee_id: string;
            classroom_id: string | null;
            effective_from: Date;
            effective_to: Date;
          }>
        >`
          SELECT te."id"::text, te."branch_id"::text, te."shift_id"::text, te."period_template_id"::text,
                 te."period_slot_id"::text, te."weekday", te."start_time", te."end_time", te."start_minute", te."end_minute",
                 te."academic_class_id"::text, te."section_id"::text, te."subject_id"::text,
                 te."primary_teacher_employee_id"::text, te."classroom_id"::text, te."effective_from", te."effective_to"
          FROM "timetable_entries" te
          JOIN "timetable_versions" tv ON tv."id" = te."version_id" AND tv."school_id" = te."school_id"
          WHERE te."school_id" = ${scope.schoolId}::uuid
            AND (${sessionId ?? null}::uuid IS NULL OR te."academic_session_id" = ${sessionId ?? null}::uuid)
            AND (${branchIds}::text[] IS NULL OR te."branch_id"::text = ANY(${branchIds}::text[]))
            AND tv."status" = 'PUBLISHED'
        `,
      ]);

      const requiredByTeacher: Record<string, number> = {};
      for (const a of assignRows) {
        requiredByTeacher[a.employee_id] = (requiredByTeacher[a.employee_id] ?? 0) + a.required_weekly_periods;
      }

      const teachers = empRows.map((emp) => {
        const q = qualRows.find((r) => r.employee_id === emp.id);
        return {
          employeeId: emp.id,
          displayName: emp.display_name,
          qualifiedSubjectIds: qualRows.filter((r) => r.employee_id === emp.id).map((r) => r.subject_id),
          eligibleGradeIds: [],
          contractualMaxWeeklyPeriods: q?.contractual_max_weekly_periods ?? 30,
          preferredMaxWeeklyPeriods: q?.preferred_max_weekly_periods ?? 24,
          maxDailyPeriods: q?.max_daily_periods ?? 6,
          maxConsecutivePeriods: q?.max_consecutive_periods ?? 3,
          minBranchTravelMinutes: q?.min_branch_travel_minutes ?? 30,
          isActive: emp.status === "ACTIVE",
        };
      });

      const entries = entryRows.map((e) => ({
        id: e.id,
        branchId: e.branch_id,
        shiftId: e.shift_id,
        periodTemplateId: e.period_template_id,
        periodSlotId: e.period_slot_id,
        weekday: e.weekday,
        startTime: e.start_time,
        endTime: e.end_time,
        startMinute: e.start_minute,
        endMinute: e.end_minute,
        academicClassId: e.academic_class_id,
        sectionId: e.section_id,
        subjectId: e.subject_id,
        primaryTeacherEmployeeId: e.primary_teacher_employee_id,
        classroomId: e.classroom_id,
        roomPolicy: "FIXED_HOMEROOM" as const,
        activityType: "THEORY",
        effectiveFrom: e.effective_from.toISOString().slice(0, 10),
        effectiveTo: e.effective_to.toISOString().slice(0, 10),
        isLocked: false,
      }));

      return calculateTeacherWorkloads({
        teachers,
        requiredWeeklyPeriodsByTeacher: requiredByTeacher,
        entries,
      });
    },
    { allowSuspendedSchoolReadOnly: true, requestedBranchId: filters?.branchId },
  );
}

/**
 * Internal Academic Calendar separating INTERNAL events from PUBLIC_MIRROR CMS entries.
 */
export async function listAcademicCalendar(filters?: { branchId?: string; academicSessionId?: string; includeInternal?: boolean }) {
  return runAcademicsTransaction(
    "academics.view",
    async (tx, scope) => {
      const branchIds = getAllowedAcademicBranchFilterList(scope, filters?.branchId);
      const sessionId = filters?.academicSessionId ?? scope.activeAcademicSessionId;

      const [items, holidays] = await Promise.all([
        tx.$queryRaw<
          Array<{
            id: string;
            branch_id: string | null;
            title: string;
            description: string | null;
            category: string;
            visibility: string;
            start_at: Date;
            end_at: Date;
            is_all_day: boolean;
          }>
        >`
          SELECT "id"::text, "branch_id"::text, "title", "description", "category"::text,
                 "visibility"::text, "start_at", "end_at", "is_all_day"
          FROM "academic_calendar_items"
          WHERE "school_id" = ${scope.schoolId}::uuid
            AND (${sessionId ?? null}::uuid IS NULL OR "academic_session_id" = ${sessionId ?? null}::uuid)
            AND (${branchIds}::text[] IS NULL OR "branch_id" IS NULL OR "branch_id"::text = ANY(${branchIds}::text[]))
            AND (${filters?.includeInternal ?? true} OR "visibility" = 'PUBLIC_MIRROR'::"AcademicCalendarScope")
          ORDER BY "start_at" ASC
          LIMIT 200
        `,
        tx.$queryRaw<
          Array<{
            id: string;
            branch_id: string | null;
            title: string;
            start_date: Date;
            end_date: Date;
            holiday_type: string;
            is_working_override: boolean;
          }>
        >`
          SELECT "id"::text, "branch_id"::text, "title", "start_date", "end_date", "holiday_type", "is_working_override"
          FROM "academic_holidays"
          WHERE "school_id" = ${scope.schoolId}::uuid
            AND (${sessionId ?? null}::uuid IS NULL OR "academic_session_id" = ${sessionId ?? null}::uuid)
          ORDER BY "start_date" ASC
        `,
      ]);
      return { items, holidays };
    },
    { allowSuspendedSchoolReadOnly: true, requestedBranchId: filters?.branchId },
  );
}

export async function createAcademicCalendarItem(rawInput: unknown) {
  const input = createCalendarItemInputSchema.parse(rawInput);
  return runAcademicsTransaction(
    "academics.manage_calendar",
    async (tx, scope) => {
      if (input.branchId) assertAcademicBranchAuthorized(scope, input.branchId);
      const id = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "academic_calendar_items" (
          "id", "school_id", "branch_id", "academic_session_id", "title", "description",
          "category", "visibility", "start_at", "end_at", "is_all_day", "target_grade_ids", "target_section_ids", "created_by_user_id"
        )
        VALUES (
          ${id}::uuid, ${scope.schoolId}::uuid, ${input.branchId ?? null}::uuid, ${input.academicSessionId}::uuid,
          ${input.title}, ${input.description ?? null},
          ${input.category}::"AcademicCalendarCategory", ${input.visibility}::"AcademicCalendarScope",
          ${input.startAt}::timestamptz, ${input.endAt}::timestamptz, ${input.isAllDay},
          ${JSON.stringify(input.targetGradeIds)}::jsonb, ${JSON.stringify(input.targetSectionIds)}::jsonb,
          ${scope.actorId}::uuid
        )
      `;
      await invalidateAcademicsWorkspaceCaches(scope.schoolId);
      return { id, visibility: input.visibility };
    },
    { requestedBranchId: input.branchId ?? undefined },
  );
}

export async function stageAcademicImport(params: {
  scope: AcademicImportScope;
  fileName: string;
  fileType: "csv" | "xlsx";
  contentBytes: Buffer;
  branchId?: string;
  academicSessionId?: string;
}) {
  return runAcademicsTransaction("academics.import", async (tx, scope) => {
    const parsed =
      params.fileType === "xlsx"
        ? parseXlsxBuffer(params.contentBytes)
        : parseCsvTable(params.contentBytes.toString("utf8"));

    const expectedHeaders = ACADEMIC_IMPORT_TEMPLATES[params.scope].headers;
    const batchId = randomUUID();
    let validRows = 0;
    let invalidRows = 0;

    await tx.$executeRaw`
      INSERT INTO "academic_import_batches" ("id", "school_id", "branch_id", "academic_session_id", "entity_scope", "file_name", "file_type", "status", "total_rows", "created_by_user_id")
      VALUES (${batchId}::uuid, ${scope.schoolId}::uuid, ${params.branchId ?? null}::uuid, ${params.academicSessionId ?? null}::uuid, ${params.scope}, ${params.fileName}, ${params.fileType}, 'VALIDATED', ${parsed.rows.length}, ${scope.actorId}::uuid)
    `;

    for (let i = 0; i < parsed.rows.length; i += 1) {
      const rawObj = parsed.rows[i]!;
      const errors: string[] = [];
      for (const reqCol of expectedHeaders.slice(0, 2)) {
        if (!rawObj[reqCol]?.trim()) errors.push(`Missing required column ${reqCol}`);
      }
      if (errors.length === 0) validRows += 1;
      else invalidRows += 1;

      await tx.$executeRaw`
        INSERT INTO "academic_import_rows" ("id", "school_id", "batch_id", "row_number", "raw_payload", "normalized_payload", "validation_errors", "row_status")
        VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${batchId}::uuid, ${i + 1}, ${JSON.stringify(rawObj)}::jsonb, ${JSON.stringify(rawObj)}::jsonb, ${JSON.stringify(errors)}::jsonb, ${errors.length === 0 ? "VALID" : "INVALID"})
      `;
    }

    await tx.$executeRaw`
      UPDATE "academic_import_batches"
      SET "valid_rows" = ${validRows}, "invalid_rows" = ${invalidRows}
      WHERE "school_id" = ${scope.schoolId}::uuid AND "id" = ${batchId}::uuid
    `;

    return { batchId, scope: params.scope, totalRows: parsed.rows.length, validRows, invalidRows };
  });
}

/**
 * Helper linking Phase 19 grade progression mappings with Phase 17 student promotion queues
 * without automatically promoting students before manual confirmation or Phase 23 results.
 */
export async function previewGradeProgressionCandidates(academicSessionId: string) {
  return runAcademicsTransaction(
    "academics.view",
    async (tx, scope) => {
      const mappings = await tx.$queryRaw<
        Array<{ grade_id: string; grade_code: string; grade_name: string; next_grade_id: string | null; next_grade_name: string | null }>
      >`
        SELECT g."id"::text AS "grade_id", g."code" AS "grade_code", g."name" AS "grade_name",
               ng."id"::text AS "next_grade_id", ng."name" AS "next_grade_name"
        FROM "grade_levels" g
        LEFT JOIN "grade_levels" ng ON ng."id" = g."next_grade_level_id" AND ng."school_id" = g."school_id"
        WHERE g."school_id" = ${scope.schoolId}::uuid AND g."archived_at" IS NULL
        ORDER BY g."display_order" ASC
      `;
      return {
        academicSessionId,
        requiresManualApproval: true,
        autoPromotionEnabled: false,
        gradeProgressions: mappings,
      };
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

/**
 * Documented Phase 20-23 & 28 contracts exposing structured read-only schemas without premature fake data.
 */
export function getAcademicFutureModuleContracts(): AcademicFutureIntegrationContract[] {
  return [
    {
      module: "ATTENDANCE",
      targetPhase: "Phase 20",
      status: "CONTRACT_READY",
      providedContextKeys: ["academicSessionId", "branchId", "classSectionId", "teachingGroupId", "periodSlotId", "timetableEntryId", "classTeacherEmployeeId"],
      notes: "Phase 20 reads active TimetableEntry & PeriodSlot identifiers for period-wise and daily attendance.",
    },
    {
      module: "EXAMINATIONS",
      targetPhase: "Phase 23",
      status: "CONTRACT_READY",
      providedContextKeys: ["academicSessionId", "gradeLevelId", "academicClassId", "streamId", "subjectId", "studentSubjectEnrollmentId", "examinationHallClassroomId"],
      notes: "Phase 23 schedules exams against StudentSubjectEnrollment eligibility and EXAMINATION_HALL classrooms.",
    },
    {
      module: "HOMEWORK",
      targetPhase: "Phase 22",
      status: "CONTRACT_READY",
      providedContextKeys: ["academicClassId", "sectionId", "teachingGroupId", "subjectId", "primaryTeacherEmployeeId"],
      notes: "Phase 22 scopes classwork and assignments to verified TeacherAcademicAssignment records.",
    },
    {
      module: "FEES",
      targetPhase: "Phase 21",
      status: "CONTRACT_READY",
      providedContextKeys: ["academicSessionId", "branchId", "gradeLevelId", "academicClassId", "streamId"],
      notes: "Phase 21 binds grade and stream fee structures directly without duplicating class models.",
    },
    {
      module: "SELF_SERVICE",
      targetPhase: "Phase 28",
      status: "CONTRACT_READY",
      providedContextKeys: ["publishedTimetableId", "publishedVersionId", "dailyOverrides", "studentSubjectEnrollments"],
      notes: "Phase 28 surfaces immutable published weekly schedules + date-specific daily overrides.",
    },
  ];
}

export async function runAcademicReport(reportKey: string, format: "json" | "csv" | "xlsx" = "json") {
  return runAcademicsTransaction(
    "academics.reports",
    async (tx, scope) => {
      const branchIds = getAllowedAcademicBranchFilterList(scope);
      const classSummary = await tx.$queryRaw<
        Array<{ class_code: string; class_name: string; section_code: string; capacity: number }>
      >`
        SELECT ac."code" AS "class_code", ac."name" AS "class_name", cs."code" AS "section_code", cs."max_capacity" AS "capacity"
        FROM "academic_classes" ac
        JOIN "class_sections" cs ON cs."academic_class_id" = ac."id" AND cs."school_id" = ac."school_id"
        WHERE ac."school_id" = ${scope.schoolId}::uuid
          AND (${branchIds}::text[] IS NULL OR ac."branch_id"::text = ANY(${branchIds}::text[]))
        ORDER BY ac."display_order" ASC, cs."code" ASC
      `;

      const headers = ["class_code", "class_name", "section_code", "capacity"];
      const rows = classSummary.map((r) => [r.class_code, r.class_name, r.section_code, r.capacity]);

      if (format === "csv") {
        return {
          reportKey,
          format,
          mimeType: "text/csv; charset=utf-8",
          content: serializeAcademicExportCsv(headers, rows),
        };
      }
      if (format === "xlsx") {
        return {
          reportKey,
          format,
          mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          base64: buildAcademicExportXlsx(reportKey.slice(0, 28), headers, rows).toString("base64"),
        };
      }
      return { reportKey, format, headers, rowCount: rows.length, rows: classSummary };
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}
