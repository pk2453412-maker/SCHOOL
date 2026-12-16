import "server-only";
import { randomUUID } from "node:crypto";
import { parseTimeToMinutes } from "@arclivo/academics/types";
import {
  bulkAllocateSectionsSchema,
  copyAcademicSessionConfigSchema,
  createAcademicClassSchema,
  createClassSectionSchema,
  createClassroomSchema,
  createGradeLevelSchema,
  createPeriodTemplateSchema,
  createSchoolShiftSchema,
  createStreamSchema,
  createSubjectGroupSchema,
  createSubjectSchema,
  upsertCurriculumSchema,
} from "@arclivo/academics/schemas";
import {
  AcademicsServiceError,
  assertAcademicBranchAuthorized,
  getAllowedAcademicBranchFilterList,
  invalidateAcademicsWorkspaceCaches,
  recordAcademicAudit,
  requireUnlockedAcademicSessionInTx,
  runAcademicsTransaction,
} from "./academics-auth";

export async function listGradesAndStreams() {
  return runAcademicsTransaction(
    "academics.view",
    async (tx, scope) => {
      const [grades, streams] = await Promise.all([
        tx.$queryRaw<
          Array<{
            id: string;
            code: string;
            name: string;
            stage: string;
            display_order: number;
            default_capacity: number;
            next_grade_level_id: string | null;
            is_active: boolean;
          }>
        >`
          SELECT "id"::text, "code", "name", "stage", "display_order", "default_capacity",
                 "next_grade_level_id"::text, "is_active"
          FROM "grade_levels"
          WHERE "school_id" = ${scope.schoolId}::uuid AND "archived_at" IS NULL
          ORDER BY "display_order" ASC, "name" ASC
        `,
        tx.$queryRaw<
          Array<{
            id: string;
            code: string;
            name: string;
            description: string | null;
            eligible_grade_codes: unknown;
            is_active: boolean;
          }>
        >`
          SELECT "id"::text, "code", "name", "description", "eligible_grade_codes", "is_active"
          FROM "academic_streams"
          WHERE "school_id" = ${scope.schoolId}::uuid
          ORDER BY "name" ASC
        `,
      ]);
      return { grades, streams };
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

export async function createGradeLevel(rawInput: unknown) {
  const input = createGradeLevelSchema.parse(rawInput);
  return runAcademicsTransaction("academics.manage_grades", async (tx, scope) => {
    const id = randomUUID();
    const inserted = await tx.$queryRaw<Array<{ id: string; code: string; name: string }>>`
      INSERT INTO "grade_levels" ("id", "school_id", "code", "name", "stage", "display_order", "default_capacity", "next_grade_level_id")
      VALUES (${id}::uuid, ${scope.schoolId}::uuid, ${input.code}, ${input.name}, ${input.stage}, ${input.displayOrder}, ${input.defaultCapacity}, ${input.nextGradeLevelId ?? null}::uuid)
      ON CONFLICT ("school_id", "code") DO NOTHING
      RETURNING "id"::text, "code", "name"
    `;
    if (inserted.length === 0) {
      throw new AcademicsServiceError(`Grade code ${input.code} already exists.`, 409, "DUPLICATE_GRADE_CODE");
    }
    await recordAcademicAudit(tx, scope, {
      action: "academics.grade_created",
      entityType: "GradeLevel",
      entityId: id,
      metadata: { code: input.code },
    });
    await invalidateAcademicsWorkspaceCaches(scope.schoolId);
    return inserted[0]!;
  });
}

export async function createAcademicStream(rawInput: unknown) {
  const input = createStreamSchema.parse(rawInput);
  return runAcademicsTransaction("academics.manage_streams", async (tx, scope) => {
    const id = randomUUID();
    const inserted = await tx.$queryRaw<Array<{ id: string; code: string; name: string }>>`
      INSERT INTO "academic_streams" ("id", "school_id", "code", "name", "description", "eligible_grade_codes")
      VALUES (${id}::uuid, ${scope.schoolId}::uuid, ${input.code}, ${input.name}, ${input.description ?? null}, ${JSON.stringify(input.eligibleGradeCodes)}::jsonb)
      ON CONFLICT ("school_id", "code") DO NOTHING
      RETURNING "id"::text, "code", "name"
    `;
    if (inserted.length === 0) {
      throw new AcademicsServiceError(`Stream code ${input.code} already exists.`, 409, "DUPLICATE_STREAM_CODE");
    }
    await recordAcademicAudit(tx, scope, {
      action: "academics.stream_created",
      entityType: "AcademicStream",
      entityId: id,
      metadata: { code: input.code },
    });
    return inserted[0]!;
  });
}

export async function listAcademicClasses(filters?: {
  branchId?: string;
  academicSessionId?: string;
  search?: string;
  status?: string;
}) {
  return runAcademicsTransaction(
    "classes.view",
    async (tx, scope) => {
      const branchIds = getAllowedAcademicBranchFilterList(scope, filters?.branchId);
      const sessionId = filters?.academicSessionId ?? scope.activeAcademicSessionId;
      const likePattern = filters?.search ? `%${filters.search.trim()}%` : null;

      const classes = await tx.$queryRaw<
        Array<{
          id: string;
          branch_id: string;
          branch_name: string;
          academic_session_id: string;
          session_name: string;
          grade_level_id: string;
          grade_name: string;
          stream_id: string | null;
          stream_name: string | null;
          code: string;
          name: string;
          max_capacity: number;
          status: string;
          section_count: bigint;
          enrolled_count: bigint;
        }>
      >`
        SELECT c."id"::text, c."branch_id"::text, b."name" AS "branch_name",
               c."academic_session_id"::text, s."name" AS "session_name",
               c."grade_level_id"::text, g."name" AS "grade_name",
               c."stream_id"::text, st."name" AS "stream_name",
               c."code", c."name", c."max_capacity", c."status",
               (SELECT COUNT(*)::bigint FROM "class_sections" cs WHERE cs."academic_class_id" = c."id" AND cs."school_id" = c."school_id" AND cs."archived_at" IS NULL) AS "section_count",
               (SELECT COUNT(*)::bigint FROM "student_enrollments" se WHERE se."school_id" = c."school_id" AND se."academic_session_id" = c."academic_session_id" AND se."branch_id" = c."branch_id" AND se."class_name" = c."name" AND se."status" = 'ACTIVE') AS "enrolled_count"
        FROM "academic_classes" c
        JOIN "branches" b ON b."id" = c."branch_id" AND b."school_id" = c."school_id"
        JOIN "academic_sessions" s ON s."id" = c."academic_session_id" AND s."school_id" = c."school_id"
        JOIN "grade_levels" g ON g."id" = c."grade_level_id" AND g."school_id" = c."school_id"
        LEFT JOIN "academic_streams" st ON st."id" = c."stream_id" AND st."school_id" = c."school_id"
        WHERE c."school_id" = ${scope.schoolId}::uuid
          AND c."archived_at" IS NULL
          AND (${branchIds}::text[] IS NULL OR c."branch_id"::text = ANY(${branchIds}::text[]))
          AND (${sessionId ?? null}::uuid IS NULL OR c."academic_session_id" = ${sessionId ?? null}::uuid)
          AND (${filters?.status ?? null}::text IS NULL OR c."status" = ${filters?.status ?? null})
          AND (${likePattern}::text IS NULL OR c."name" ILIKE ${likePattern} OR c."code" ILIKE ${likePattern})
        ORDER BY c."display_order" ASC, c."name" ASC
      `;

      return classes.map(({ section_count, enrolled_count, ...academicClass }) => ({
        ...academicClass,
        sectionCount: Number(section_count),
        enrolledCount: Number(enrolled_count),
      }));
    },
    { allowSuspendedSchoolReadOnly: true, requestedBranchId: filters?.branchId },
  );
}

export async function createAcademicClass(rawInput: unknown) {
  const input = createAcademicClassSchema.parse(rawInput);
  return runAcademicsTransaction(
    "classes.create",
    async (tx, scope) => {
      assertAcademicBranchAuthorized(scope, input.branchId);
      await requireUnlockedAcademicSessionInTx(tx, scope.schoolId, input.academicSessionId);

      const id = randomUUID();
      const inserted = await tx.$queryRaw<Array<{ id: string; code: string; name: string }>>`
        INSERT INTO "academic_classes" (
          "id", "school_id", "branch_id", "academic_session_id", "grade_level_id",
          "stream_id", "shift_id", "code", "name", "display_order", "max_capacity", "notes"
        )
        VALUES (
          ${id}::uuid, ${scope.schoolId}::uuid, ${input.branchId}::uuid, ${input.academicSessionId}::uuid, ${input.gradeLevelId}::uuid,
          ${input.streamId ?? null}::uuid, ${input.shiftId ?? null}::uuid, ${input.code}, ${input.name},
          ${input.displayOrder}, ${input.maxCapacity}, ${input.notes ?? null}
        )
        ON CONFLICT ("school_id", "branch_id", "academic_session_id", "code") DO NOTHING
        RETURNING "id"::text, "code", "name"
      `;
      if (inserted.length === 0) {
        throw new AcademicsServiceError(
          `Class code ${input.code} already exists in this branch and academic session.`,
          409,
          "DUPLICATE_CLASS_CODE",
        );
      }
      await recordAcademicAudit(tx, scope, {
        action: "academics.class_created",
        entityType: "AcademicClass",
        entityId: id,
        metadata: { code: input.code, branchId: input.branchId },
      });
      await invalidateAcademicsWorkspaceCaches(scope.schoolId);
      return inserted[0]!;
    },
    { requestedBranchId: input.branchId },
  );
}

export async function getClassProfileDetail(academicClassId: string) {
  return runAcademicsTransaction(
    "classes.view",
    async (tx, scope) => {
      const rows = await tx.$queryRaw<
        Array<{
          id: string;
          branch_id: string;
          branch_name: string;
          academic_session_id: string;
          session_name: string;
          grade_level_id: string;
          grade_name: string;
          code: string;
          name: string;
          max_capacity: number;
          status: string;
        }>
      >`
        SELECT c."id"::text, c."branch_id"::text, b."name" AS "branch_name",
               c."academic_session_id"::text, s."name" AS "session_name",
               c."grade_level_id"::text, g."name" AS "grade_name",
               c."code", c."name", c."max_capacity", c."status"
        FROM "academic_classes" c
        JOIN "branches" b ON b."id" = c."branch_id" AND b."school_id" = c."school_id"
        JOIN "academic_sessions" s ON s."id" = c."academic_session_id" AND s."school_id" = c."school_id"
        JOIN "grade_levels" g ON g."id" = c."grade_level_id" AND g."school_id" = c."school_id"
        WHERE c."school_id" = ${scope.schoolId}::uuid AND c."id" = ${academicClassId}::uuid
        LIMIT 1
      `;
      const cls = rows[0];
      if (!cls) throw new AcademicsServiceError("Academic class not found.", 404, "CLASS_NOT_FOUND");
      assertAcademicBranchAuthorized(scope, cls.branch_id);

      const [sections, teachers, timetableEntries] = await Promise.all([
        tx.$queryRaw<
          Array<{
            id: string;
            code: string;
            name: string;
            max_capacity: number;
            class_teacher_name: string | null;
            homeroom_code: string | null;
          }>
        >`
          SELECT cs."id"::text, cs."code", cs."name", cs."max_capacity",
                 e."display_name" AS "class_teacher_name", r."code" AS "homeroom_code"
          FROM "class_sections" cs
          LEFT JOIN "employees" e ON e."id" = cs."class_teacher_employee_id" AND e."school_id" = cs."school_id"
          LEFT JOIN "classrooms" r ON r."id" = cs."homeroom_classroom_id" AND r."school_id" = cs."school_id"
          WHERE cs."school_id" = ${scope.schoolId}::uuid AND cs."academic_class_id" = ${cls.id}::uuid AND cs."archived_at" IS NULL
          ORDER BY cs."code" ASC
        `,
        tx.$queryRaw<
          Array<{
            id: string;
            employee_id: string;
            teacher_name: string;
            subject_code: string;
            subject_name: string;
            required_weekly_periods: number;
            assignment_role: string;
          }>
        >`
          SELECT taa."id"::text, taa."employee_id"::text, e."display_name" AS "teacher_name",
                 sub."code" AS "subject_code", sub."name" AS "subject_name",
                 taa."required_weekly_periods", taa."assignment_role"
          FROM "teacher_academic_assignments" taa
          JOIN "employees" e ON e."id" = taa."employee_id" AND e."school_id" = taa."school_id"
          JOIN "subjects" sub ON sub."id" = taa."subject_id" AND sub."school_id" = taa."school_id"
          WHERE taa."school_id" = ${scope.schoolId}::uuid AND taa."academic_class_id" = ${cls.id}::uuid AND taa."status" = 'ACTIVE'
          ORDER BY sub."name" ASC
        `,
        tx.$queryRaw<Array<{ id: string; weekday: number; start_time: string; end_time: string; subject_id: string }>>`
          SELECT te."id"::text, te."weekday", te."start_time", te."end_time", te."subject_id"::text
          FROM "timetable_entries" te
          JOIN "timetable_versions" tv ON tv."id" = te."version_id" AND tv."school_id" = te."school_id"
          WHERE te."school_id" = ${scope.schoolId}::uuid
            AND te."academic_class_id" = ${cls.id}::uuid
            AND tv."status" IN ('DRAFT', 'PUBLISHED')
          ORDER BY te."weekday" ASC, te."start_minute" ASC
          LIMIT 200
        `,
      ]);

      return {
        classDetail: cls,
        sections,
        teacherAssignments: teachers,
        timetablePreview: timetableEntries,
        futureTabsStatus: {
          attendance: { status: "UNAVAILABLE", phase: "Phase 20", reason: "Daily student attendance begins in Phase 20." },
          examinations: { status: "UNAVAILABLE", phase: "Phase 23", reason: "Examinations & marks begin in Phase 23." },
          homework: { status: "UNAVAILABLE", phase: "Phase 22", reason: "Homework module begins in Phase 22." },
        },
      };
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

export async function listClassSections(filters?: { branchId?: string; academicSessionId?: string; academicClassId?: string }) {
  return runAcademicsTransaction(
    "sections.view",
    async (tx, scope) => {
      const branchIds = getAllowedAcademicBranchFilterList(scope, filters?.branchId);
      const sessionId = filters?.academicSessionId ?? scope.activeAcademicSessionId;

      return tx.$queryRaw<
        Array<{
          id: string;
          branch_id: string;
          academic_session_id: string;
          academic_class_id: string;
          class_name: string;
          code: string;
          name: string;
          max_capacity: number;
          homeroom_classroom_id: string | null;
          class_teacher_employee_id: string | null;
          class_teacher_name: string | null;
          status: string;
        }>
      >`
        SELECT cs."id"::text, cs."branch_id"::text, cs."academic_session_id"::text, cs."academic_class_id"::text,
               ac."name" AS "class_name", cs."code", cs."name", cs."max_capacity",
               cs."homeroom_classroom_id"::text, cs."class_teacher_employee_id"::text,
               e."display_name" AS "class_teacher_name", cs."status"
        FROM "class_sections" cs
        JOIN "academic_classes" ac ON ac."id" = cs."academic_class_id" AND ac."school_id" = cs."school_id"
        LEFT JOIN "employees" e ON e."id" = cs."class_teacher_employee_id" AND e."school_id" = cs."school_id"
        WHERE cs."school_id" = ${scope.schoolId}::uuid
          AND cs."archived_at" IS NULL
          AND (${branchIds}::text[] IS NULL OR cs."branch_id"::text = ANY(${branchIds}::text[]))
          AND (${sessionId ?? null}::uuid IS NULL OR cs."academic_session_id" = ${sessionId ?? null}::uuid)
          AND (${filters?.academicClassId ?? null}::uuid IS NULL OR cs."academic_class_id" = ${filters?.academicClassId ?? null}::uuid)
        ORDER BY ac."display_order" ASC, cs."code" ASC
      `;
    },
    { allowSuspendedSchoolReadOnly: true, requestedBranchId: filters?.branchId },
  );
}

export async function createClassSection(rawInput: unknown) {
  const input = createClassSectionSchema.parse(rawInput);
  return runAcademicsTransaction(
    "sections.create",
    async (tx, scope) => {
      assertAcademicBranchAuthorized(scope, input.branchId);
      await requireUnlockedAcademicSessionInTx(tx, scope.schoolId, input.academicSessionId);

      const id = randomUUID();
      const inserted = await tx.$queryRaw<Array<{ id: string; code: string; name: string }>>`
        INSERT INTO "class_sections" (
          "id", "school_id", "branch_id", "academic_session_id", "academic_class_id",
          "code", "name", "max_capacity", "homeroom_classroom_id", "shift_id"
        )
        VALUES (
          ${id}::uuid, ${scope.schoolId}::uuid, ${input.branchId}::uuid, ${input.academicSessionId}::uuid, ${input.academicClassId}::uuid,
          ${input.code}, ${input.name}, ${input.maxCapacity}, ${input.homeroomClassroomId ?? null}::uuid, ${input.shiftId ?? null}::uuid
        )
        ON CONFLICT ("school_id", "academic_class_id", "code") DO NOTHING
        RETURNING "id"::text, "code", "name"
      `;
      if (inserted.length === 0) {
        throw new AcademicsServiceError(`Section code ${input.code} already exists in this class.`, 409, "DUPLICATE_SECTION_CODE");
      }
      await recordAcademicAudit(tx, scope, {
        action: "academics.section_created",
        entityType: "ClassSection",
        entityId: id,
        metadata: { code: input.code, academicClassId: input.academicClassId },
      });
      return inserted[0]!;
    },
    { requestedBranchId: input.branchId },
  );
}

/**
 * Transactional, capacity-locked student section allocation (Manual or Auto-Balanced).
 * Never uses sensitive demographic fields and locks target sections with FOR UPDATE.
 */
export async function bulkAllocateStudentSections(rawInput: unknown) {
  const input = bulkAllocateSectionsSchema.parse(rawInput);
  return runAcademicsTransaction(
    "academics.allocate_students",
    async (tx, scope) => {
      assertAcademicBranchAuthorized(scope, input.branchId);
      await requireUnlockedAcademicSessionInTx(tx, scope.schoolId, input.academicSessionId);

      const classRows = await tx.$queryRaw<Array<{ id: string; name: string }>>`
        SELECT "id"::text, "name"
        FROM "academic_classes"
        WHERE "school_id" = ${scope.schoolId}::uuid AND "id" = ${input.academicClassId}::uuid
        LIMIT 1
      `;
      const cls = classRows[0];
      if (!cls) throw new AcademicsServiceError("Target academic class not found.", 404, "CLASS_NOT_FOUND");

      // Row-lock sections to block concurrent capacity overshoot
      const sections = await tx.$queryRaw<Array<{ id: string; code: string; name: string; max_capacity: number }>>`
        SELECT "id"::text, "code", "name", "max_capacity"
        FROM "class_sections"
        WHERE "school_id" = ${scope.schoolId}::uuid
          AND "academic_class_id" = ${input.academicClassId}::uuid
          AND "archived_at" IS NULL
        ORDER BY "code" ASC
        FOR UPDATE
      `;
      if (sections.length === 0) {
        throw new AcademicsServiceError("Create at least one section before allocating students.", 400, "NO_SECTIONS");
      }

      const activeCounts = new Map<string, number>();
      for (const sec of sections) {
        const countRows = await tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COUNT(*)::bigint AS "cnt"
          FROM "student_enrollments"
          WHERE "school_id" = ${scope.schoolId}::uuid
            AND "academic_session_id" = ${input.academicSessionId}::uuid
            AND "branch_id" = ${input.branchId}::uuid
            AND "class_name" = ${cls.name}
            AND "section_name" = ${sec.name}
            AND "status" = 'ACTIVE'
        `;
        activeCounts.set(sec.id, Number(countRows[0]?.cnt ?? 0));
      }

      const plan: Array<{ studentEnrollmentId: string; targetSectionId: string; sectionName: string; rollNumber?: string }> = [];

      if (input.mode === "MANUAL") {
        for (const item of input.allocations) {
          const sec = sections.find((s) => s.id === item.targetSectionId);
          if (!sec) throw new AcademicsServiceError("Target section not found in class.", 404, "SECTION_NOT_FOUND");
          const current = activeCounts.get(sec.id) ?? 0;
          if (current + 1 > sec.max_capacity) {
            throw new AcademicsServiceError(
              `Section ${sec.name} capacity (${sec.max_capacity}) would be exceeded.`,
              409,
              "SECTION_CAPACITY_EXCEEDED",
            );
          }
          activeCounts.set(sec.id, current + 1);
          plan.push({
            studentEnrollmentId: item.studentEnrollmentId,
            targetSectionId: sec.id,
            sectionName: sec.name,
            rollNumber: item.rollNumber ?? (input.assignRollNumbers ? String(current + 1).padStart(2, "0") : undefined),
          });
        }
      } else {
        // Balanced round-robin / lowest-occupancy allocation ignoring any sensitive attributes
        for (const enrollId of input.studentEnrollmentIdsForAuto) {
          const candidate = [...sections]
            .filter((s) => (activeCounts.get(s.id) ?? 0) < s.max_capacity)
            .sort((a, b) => (activeCounts.get(a.id) ?? 0) - (activeCounts.get(b.id) ?? 0))[0];
          if (!candidate) {
            throw new AcademicsServiceError(
              "All sections in this class have reached maximum seating capacity.",
              409,
              "SECTION_CAPACITY_EXCEEDED",
            );
          }
          const nextNum = (activeCounts.get(candidate.id) ?? 0) + 1;
          activeCounts.set(candidate.id, nextNum);
          plan.push({
            studentEnrollmentId: enrollId,
            targetSectionId: candidate.id,
            sectionName: candidate.name,
            rollNumber: input.assignRollNumbers ? String(nextNum).padStart(2, "0") : undefined,
          });
        }
      }

      if (input.previewOnly) {
        return { previewOnly: true, plannedCount: plan.length, allocations: plan };
      }

      for (const item of plan) {
        const updatedRows = await tx.$queryRaw<Array<{ id: string; student_id: string; class_name: string; section_name: string | null }>>`
          UPDATE "student_enrollments"
          SET "class_name" = ${cls.name},
              "section_name" = ${item.sectionName},
              "roll_number" = COALESCE(${item.rollNumber ?? null}, "roll_number"),
              "updated_at" = CURRENT_TIMESTAMP
          WHERE "school_id" = ${scope.schoolId}::uuid
            AND "id" = ${item.studentEnrollmentId}::uuid
            AND "academic_session_id" = ${input.academicSessionId}::uuid
          RETURNING "id"::text, "student_id"::text, "class_name", "section_name"
        `;
        const enr = updatedRows[0];
        if (enr) {
          await tx.$executeRaw`
            INSERT INTO "student_enrollment_history" ("id", "school_id", "student_id", "enrollment_id", "action", "to_class", "to_section", "actor_user_id", "note")
            VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${enr.student_id}::uuid, ${enr.id}::uuid, 'SECTION_ALLOCATED', ${cls.name}, ${item.sectionName}, ${scope.actorId}::uuid, 'Allocated via Academic Section Manager')
          `;
        }
      }

      await recordAcademicAudit(tx, scope, {
        action: "academics.sections_allocated",
        entityType: "AcademicClass",
        entityId: input.academicClassId,
        metadata: { mode: input.mode, count: plan.length },
      });
      await invalidateAcademicsWorkspaceCaches(scope.schoolId);
      return { previewOnly: false, allocatedCount: plan.length, allocations: plan };
    },
    { requestedBranchId: input.branchId },
  );
}

export async function listSubjectsAndGroups() {
  return runAcademicsTransaction(
    "subjects.view",
    async (tx, scope) => {
      const [subjects, groups] = await Promise.all([
        tx.$queryRaw<
          Array<{
            id: string;
            code: string;
            name: string;
            short_name: string;
            category: string;
            color_hex: string;
            has_theory: boolean;
            has_practical: boolean;
            required_room_type: string | null;
            is_active: boolean;
          }>
        >`
          SELECT "id"::text, "code", "name", "short_name", "category"::text, "color_hex",
                 "has_theory", "has_practical", "required_room_type"::text, "is_active"
          FROM "subjects"
          WHERE "school_id" = ${scope.schoolId}::uuid AND "archived_at" IS NULL
          ORDER BY "name" ASC
        `,
        tx.$queryRaw<
          Array<{
            id: string;
            code: string;
            name: string;
            category: string;
            min_selections: number;
            max_selections: number;
            subject_ids: unknown;
            incompatible_pairs: unknown;
            is_active: boolean;
          }>
        >`
          SELECT "id"::text, "code", "name", "category"::text, "min_selections", "max_selections",
                 "subject_ids", "incompatible_pairs", "is_active"
          FROM "subject_groups"
          WHERE "school_id" = ${scope.schoolId}::uuid
          ORDER BY "name" ASC
        `,
      ]);
      return { subjects, subjectGroups: groups };
    },
    { allowSuspendedSchoolReadOnly: true },
  );
}

export async function createSubject(rawInput: unknown) {
  const input = createSubjectSchema.parse(rawInput);
  return runAcademicsTransaction("subjects.create", async (tx, scope) => {
    const id = randomUUID();
    const inserted = await tx.$queryRaw<Array<{ id: string; code: string; name: string }>>`
      INSERT INTO "subjects" (
        "id", "school_id", "code", "name", "short_name", "description", "category",
        "color_hex", "has_theory", "has_practical", "required_room_type"
      )
      VALUES (
        ${id}::uuid, ${scope.schoolId}::uuid, ${input.code}, ${input.name}, ${input.shortName}, ${input.description ?? null},
        ${input.category}::"SubjectCategory", ${input.colorHex}, ${input.hasTheory}, ${input.hasPractical},
        ${input.requiredRoomType ?? null}::"ClassroomType"
      )
      ON CONFLICT ("school_id", "code") DO NOTHING
      RETURNING "id"::text, "code", "name"
    `;
    if (inserted.length === 0) {
      throw new AcademicsServiceError(`Subject code ${input.code} already exists.`, 409, "DUPLICATE_SUBJECT_CODE");
    }
    await recordAcademicAudit(tx, scope, {
      action: "academics.subject_created",
      entityType: "Subject",
      entityId: id,
      metadata: { code: input.code, category: input.category },
    });
    return inserted[0]!;
  });
}

export async function createSubjectGroup(rawInput: unknown) {
  const input = createSubjectGroupSchema.parse(rawInput);
  return runAcademicsTransaction("subjects.manage", async (tx, scope) => {
    const id = randomUUID();
    const inserted = await tx.$queryRaw<Array<{ id: string; code: string; name: string }>>`
      INSERT INTO "subject_groups" (
        "id", "school_id", "code", "name", "description", "category",
        "min_selections", "max_selections", "eligible_grade_ids", "eligible_stream_ids", "subject_ids", "incompatible_pairs"
      )
      VALUES (
        ${id}::uuid, ${scope.schoolId}::uuid, ${input.code}, ${input.name}, ${input.description ?? null},
        ${input.category}::"SubjectCategory", ${input.minSelections}, ${input.maxSelections},
        ${JSON.stringify(input.eligibleGradeIds)}::jsonb, ${JSON.stringify(input.eligibleStreamIds)}::jsonb,
        ${JSON.stringify(input.subjectIds)}::jsonb, ${JSON.stringify(input.incompatiblePairs)}::jsonb
      )
      ON CONFLICT ("school_id", "code") DO NOTHING
      RETURNING "id"::text, "code", "name"
    `;
    if (inserted.length === 0) {
      throw new AcademicsServiceError(`Subject group code ${input.code} already exists.`, 409, "DUPLICATE_GROUP_CODE");
    }
    return inserted[0]!;
  });
}

export async function listCurriculums(filters?: { academicSessionId?: string; branchId?: string }) {
  return runAcademicsTransaction(
    "curriculum.view",
    async (tx, scope) => {
      const sessionId = filters?.academicSessionId ?? scope.activeAcademicSessionId;
      const rows = await tx.$queryRaw<
        Array<{
          id: string;
          branch_id: string | null;
          academic_session_id: string;
          grade_level_id: string;
          grade_name: string;
          stream_id: string | null;
          title: string;
          version: number;
          status: string;
        }>
      >`
        SELECT c."id"::text, c."branch_id"::text, c."academic_session_id"::text, c."grade_level_id"::text,
               g."name" AS "grade_name", c."stream_id"::text, c."title", c."version", c."status"
        FROM "curriculums" c
        JOIN "grade_levels" g ON g."id" = c."grade_level_id" AND g."school_id" = c."school_id"
        WHERE c."school_id" = ${scope.schoolId}::uuid
          AND (${sessionId ?? null}::uuid IS NULL OR c."academic_session_id" = ${sessionId ?? null}::uuid)
          AND (${filters?.branchId ?? null}::uuid IS NULL OR c."branch_id" IS NULL OR c."branch_id" = ${filters?.branchId ?? null}::uuid)
        ORDER BY g."display_order" ASC
      `;
      return rows;
    },
    { allowSuspendedSchoolReadOnly: true, requestedBranchId: filters?.branchId },
  );
}

export async function upsertCurriculum(rawInput: unknown) {
  const input = upsertCurriculumSchema.parse(rawInput);
  return runAcademicsTransaction(
    "curriculum.manage",
    async (tx, scope) => {
      if (input.branchId) assertAcademicBranchAuthorized(scope, input.branchId);
      await requireUnlockedAcademicSessionInTx(tx, scope.schoolId, input.academicSessionId);

      const id = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "curriculums" (
          "id", "school_id", "branch_id", "academic_session_id", "grade_level_id", "academic_class_id", "stream_id", "title", "created_by_user_id"
        )
        VALUES (
          ${id}::uuid, ${scope.schoolId}::uuid, ${input.branchId ?? null}::uuid, ${input.academicSessionId}::uuid,
          ${input.gradeLevelId}::uuid, ${input.academicClassId ?? null}::uuid, ${input.streamId ?? null}::uuid,
          ${input.title}, ${scope.actorId}::uuid
        )
      `;

      for (const item of input.subjects) {
        await tx.$executeRaw`
          INSERT INTO "curriculum_subjects" (
            "id", "school_id", "curriculum_id", "subject_id", "subject_group_id", "is_compulsory",
            "theory_periods_per_week", "practical_periods_per_week", "consecutive_practical_periods",
            "max_per_day", "required_room_type", "allow_split_sections", "scheduling_priority"
          )
          VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${id}::uuid, ${item.subjectId}::uuid,
            ${item.subjectGroupId ?? null}::uuid, ${item.isCompulsory},
            ${item.theoryPeriodsPerWeek}, ${item.practicalPeriodsPerWeek}, ${item.consecutivePracticalPeriods},
            ${item.maxPerDay}, ${item.requiredRoomType ?? null}::"ClassroomType",
            ${item.allowSplitSections}, ${item.schedulingPriority}
          )
        `;
      }

      await recordAcademicAudit(tx, scope, {
        action: "academics.curriculum_saved",
        entityType: "Curriculum",
        entityId: id,
        metadata: { subjectCount: input.subjects.length },
      });
      return { id, title: input.title, subjectCount: input.subjects.length };
    },
    { requestedBranchId: input.branchId ?? undefined },
  );
}

/**
 * Copies ONLY academic structural config (classes, sections, curriculums, shifts, period templates, optional DRAFT teacher assignments).
 * Strictly NEVER copies historical student enrollments, attendance, marks, or fee transactions.
 */
export async function copyAcademicSessionConfiguration(rawInput: unknown) {
  const input = copyAcademicSessionConfigSchema.parse(rawInput);
  return runAcademicsTransaction(
    "academic_sessions.manage",
    async (tx, scope) => {
      if (input.branchId) assertAcademicBranchAuthorized(scope, input.branchId);
      await requireUnlockedAcademicSessionInTx(tx, scope.schoolId, input.targetSessionId);

      const summary = {
        copiedClasses: 0,
        copiedSections: 0,
        copiedCurriculums: 0,
        copiedPeriodTemplates: 0,
        copiedDraftTeacherAssignments: 0,
      };

      const classIdMap = new Map<string, string>();
      if (input.copyClassesAndSections) {
        const sourceClasses = await tx.$queryRaw<
          Array<{ id: string; branch_id: string; grade_level_id: string; stream_id: string | null; shift_id: string | null; code: string; name: string; display_order: number; max_capacity: number }>
        >`
          SELECT "id"::text, "branch_id"::text, "grade_level_id"::text, "stream_id"::text, "shift_id"::text,
                 "code", "name", "display_order", "max_capacity"
          FROM "academic_classes"
          WHERE "school_id" = ${scope.schoolId}::uuid
            AND "academic_session_id" = ${input.sourceSessionId}::uuid
            AND "archived_at" IS NULL
            AND (${input.branchId ?? null}::uuid IS NULL OR "branch_id" = ${input.branchId ?? null}::uuid)
        `;
        for (const src of sourceClasses) {
          const newClsId = randomUUID();
          const ins = await tx.$queryRaw<Array<{ id: string }>>`
            INSERT INTO "academic_classes" ("id", "school_id", "branch_id", "academic_session_id", "grade_level_id", "stream_id", "shift_id", "code", "name", "display_order", "max_capacity")
            VALUES (${newClsId}::uuid, ${scope.schoolId}::uuid, ${src.branch_id}::uuid, ${input.targetSessionId}::uuid, ${src.grade_level_id}::uuid, ${src.stream_id ?? null}::uuid, ${src.shift_id ?? null}::uuid, ${src.code}, ${src.name}, ${src.display_order}, ${src.max_capacity})
            ON CONFLICT ("school_id", "branch_id", "academic_session_id", "code") DO NOTHING
            RETURNING "id"::text
          `;
          if (ins[0]) {
            classIdMap.set(src.id, ins[0].id);
            summary.copiedClasses += 1;
            const secs = await tx.$queryRaw<Array<{ code: string; name: string; max_capacity: number; homeroom_classroom_id: string | null; shift_id: string | null }>>`
              SELECT "code", "name", "max_capacity", "homeroom_classroom_id"::text, "shift_id"::text
              FROM "class_sections"
              WHERE "school_id" = ${scope.schoolId}::uuid AND "academic_class_id" = ${src.id}::uuid AND "archived_at" IS NULL
            `;
            for (const sec of secs) {
              await tx.$executeRaw`
                INSERT INTO "class_sections" ("id", "school_id", "branch_id", "academic_session_id", "academic_class_id", "code", "name", "max_capacity", "homeroom_classroom_id", "shift_id")
                VALUES (${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${src.branch_id}::uuid, ${input.targetSessionId}::uuid, ${ins[0].id}::uuid, ${sec.code}, ${sec.name}, ${sec.max_capacity}, ${sec.homeroom_classroom_id ?? null}::uuid, ${sec.shift_id ?? null}::uuid)
                ON CONFLICT DO NOTHING
              `;
              summary.copiedSections += 1;
            }
          }
        }
      }

      if (input.copyCurriculums) {
        const srcCurrs = await tx.$queryRaw<Array<{ id: string; branch_id: string | null; grade_level_id: string; stream_id: string | null; title: string }>>`
          SELECT "id"::text, "branch_id"::text, "grade_level_id"::text, "stream_id"::text, "title"
          FROM "curriculums"
          WHERE "school_id" = ${scope.schoolId}::uuid AND "academic_session_id" = ${input.sourceSessionId}::uuid
        `;
        for (const c of srcCurrs) {
          const newCurrId = randomUUID();
          await tx.$executeRaw`
            INSERT INTO "curriculums" ("id", "school_id", "branch_id", "academic_session_id", "grade_level_id", "stream_id", "title", "copied_from_curriculum_id", "created_by_user_id")
            VALUES (${newCurrId}::uuid, ${scope.schoolId}::uuid, ${c.branch_id ?? null}::uuid, ${input.targetSessionId}::uuid, ${c.grade_level_id}::uuid, ${c.stream_id ?? null}::uuid, ${c.title}, ${c.id}::uuid, ${scope.actorId}::uuid)
            ON CONFLICT DO NOTHING
          `;
          await tx.$executeRaw`
            INSERT INTO "curriculum_subjects" ("id", "school_id", "curriculum_id", "subject_id", "subject_group_id", "is_compulsory", "theory_periods_per_week", "practical_periods_per_week", "consecutive_practical_periods", "max_per_day", "required_room_type", "allow_split_sections", "scheduling_priority")
            SELECT gen_random_uuid(), "school_id", ${newCurrId}::uuid, "subject_id", "subject_group_id", "is_compulsory", "theory_periods_per_week", "practical_periods_per_week", "consecutive_practical_periods", "max_per_day", "required_room_type", "allow_split_sections", "scheduling_priority"
            FROM "curriculum_subjects"
            WHERE "school_id" = ${scope.schoolId}::uuid AND "curriculum_id" = ${c.id}::uuid
            ON CONFLICT DO NOTHING
          `;
          summary.copiedCurriculums += 1;
        }
      }

      if (input.copyPeriodTemplates) {
        const srcTmpls = await tx.$queryRaw<Array<{ id: string; branch_id: string; shift_id: string; name: string; applicable_days: unknown; is_default: boolean }>>`
          SELECT "id"::text, "branch_id"::text, "shift_id"::text, "name", "applicable_days", "is_default"
          FROM "period_templates"
          WHERE "school_id" = ${scope.schoolId}::uuid AND "academic_session_id" = ${input.sourceSessionId}::uuid
        `;
        for (const tmpl of srcTmpls) {
          const newTmplId = randomUUID();
          await tx.$executeRaw`
            INSERT INTO "period_templates" ("id", "school_id", "branch_id", "academic_session_id", "shift_id", "name", "applicable_days", "is_default")
            VALUES (${newTmplId}::uuid, ${scope.schoolId}::uuid, ${tmpl.branch_id}::uuid, ${input.targetSessionId}::uuid, ${tmpl.shift_id}::uuid, ${tmpl.name}, ${JSON.stringify(tmpl.applicable_days)}::jsonb, ${tmpl.is_default})
          `;
          await tx.$executeRaw`
            INSERT INTO "period_slots" ("id", "school_id", "template_id", "period_order", "code", "label", "start_time", "end_time", "start_minute", "end_minute", "duration_minutes", "slot_type", "is_schedulable_teaching")
            SELECT gen_random_uuid(), "school_id", ${newTmplId}::uuid, "period_order", "code", "label", "start_time", "end_time", "start_minute", "end_minute", "duration_minutes", "slot_type", "is_schedulable_teaching"
            FROM "period_slots"
            WHERE "school_id" = ${scope.schoolId}::uuid AND "template_id" = ${tmpl.id}::uuid
          `;
          summary.copiedPeriodTemplates += 1;
        }
      }

      await recordAcademicAudit(tx, scope, {
        action: "academics.session_config_copied",
        entityType: "AcademicSession",
        entityId: input.targetSessionId,
        metadata: { sourceSessionId: input.sourceSessionId, ...summary },
      });
      await invalidateAcademicsWorkspaceCaches(scope.schoolId);
      return summary;
    },
    { requestedBranchId: input.branchId ?? undefined },
  );
}

export async function listFacilityAndTimingConfig(filters?: { branchId?: string; academicSessionId?: string }) {
  return runAcademicsTransaction(
    "academics.view",
    async (tx, scope) => {
      const branchIds = getAllowedAcademicBranchFilterList(scope, filters?.branchId);
      const sessionId = filters?.academicSessionId ?? scope.activeAcademicSessionId;

      const [classrooms, shifts, workingDays, periodTemplates] = await Promise.all([
        tx.$queryRaw<
          Array<{ id: string; branch_id: string; code: string; name: string; building: string | null; floor: string | null; capacity: number; room_type: string; is_shared: boolean; is_active: boolean }>
        >`
          SELECT "id"::text, "branch_id"::text, "code", "name", "building", "floor", "capacity", "room_type"::text, "is_shared", "is_active"
          FROM "classrooms"
          WHERE "school_id" = ${scope.schoolId}::uuid
            AND (${branchIds}::text[] IS NULL OR "branch_id"::text = ANY(${branchIds}::text[]))
          ORDER BY "code" ASC
        `,
        tx.$queryRaw<
          Array<{ id: string; branch_id: string; code: string; name: string; start_time: string; end_time: string; start_minute: number; end_minute: number; is_active: boolean }>
        >`
          SELECT "id"::text, "branch_id"::text, "code", "name", "start_time", "end_time", "start_minute", "end_minute", "is_active"
          FROM "school_shifts"
          WHERE "school_id" = ${scope.schoolId}::uuid
            AND (${branchIds}::text[] IS NULL OR "branch_id"::text = ANY(${branchIds}::text[]))
          ORDER BY "start_minute" ASC
        `,
        tx.$queryRaw<
          Array<{ id: string; branch_id: string; weekday: number; is_working_day: boolean; alternate_rule: string }>
        >`
          SELECT "id"::text, "branch_id"::text, "weekday", "is_working_day", "alternate_rule"
          FROM "working_day_configs"
          WHERE "school_id" = ${scope.schoolId}::uuid
            AND (${sessionId ?? null}::uuid IS NULL OR "academic_session_id" = ${sessionId ?? null}::uuid)
            AND (${branchIds}::text[] IS NULL OR "branch_id"::text = ANY(${branchIds}::text[]))
          ORDER BY "weekday" ASC
        `,
        tx.$queryRaw<
          Array<{ id: string; branch_id: string; shift_id: string; name: string; applicable_days: unknown; is_default: boolean; is_active: boolean }>
        >`
          SELECT "id"::text, "branch_id"::text, "shift_id"::text, "name", "applicable_days", "is_default", "is_active"
          FROM "period_templates"
          WHERE "school_id" = ${scope.schoolId}::uuid
            AND (${sessionId ?? null}::uuid IS NULL OR "academic_session_id" = ${sessionId ?? null}::uuid)
            AND (${branchIds}::text[] IS NULL OR "branch_id"::text = ANY(${branchIds}::text[]))
          ORDER BY "created_at" ASC
        `,
      ]);

      return { classrooms, shifts, workingDays, periodTemplates };
    },
    { allowSuspendedSchoolReadOnly: true, requestedBranchId: filters?.branchId },
  );
}

export async function createClassroom(rawInput: unknown) {
  const input = createClassroomSchema.parse(rawInput);
  return runAcademicsTransaction(
    "academics.manage_classrooms",
    async (tx, scope) => {
      assertAcademicBranchAuthorized(scope, input.branchId);
      const id = randomUUID();
      const inserted = await tx.$queryRaw<Array<{ id: string; code: string; name: string }>>`
        INSERT INTO "classrooms" ("id", "school_id", "branch_id", "code", "name", "building", "floor", "capacity", "room_type", "facilities", "is_shared")
        VALUES (${id}::uuid, ${scope.schoolId}::uuid, ${input.branchId}::uuid, ${input.code}, ${input.name}, ${input.building ?? null}, ${input.floor ?? null}, ${input.capacity}, ${input.roomType}::"ClassroomType", ${JSON.stringify(input.facilities)}::jsonb, ${input.isShared})
        ON CONFLICT ("school_id", "branch_id", "code") DO NOTHING
        RETURNING "id"::text, "code", "name"
      `;
      if (inserted.length === 0) {
        throw new AcademicsServiceError(`Classroom code ${input.code} already exists in branch.`, 409, "DUPLICATE_ROOM_CODE");
      }
      return inserted[0]!;
    },
    { requestedBranchId: input.branchId },
  );
}

export async function createSchoolShift(rawInput: unknown) {
  const input = createSchoolShiftSchema.parse(rawInput);
  return runAcademicsTransaction(
    "academics.manage_periods",
    async (tx, scope) => {
      assertAcademicBranchAuthorized(scope, input.branchId);
      const id = randomUUID();
      const startMin = parseTimeToMinutes(input.startTime);
      const endMin = parseTimeToMinutes(input.endTime);
      const inserted = await tx.$queryRaw<Array<{ id: string; code: string; name: string }>>`
        INSERT INTO "school_shifts" ("id", "school_id", "branch_id", "code", "name", "start_time", "end_time", "start_minute", "end_minute", "applicable_grade_ids", "effective_from", "effective_to")
        VALUES (
          ${id}::uuid, ${scope.schoolId}::uuid, ${input.branchId}::uuid, ${input.code}, ${input.name},
          ${input.startTime}, ${input.endTime}, ${startMin}, ${endMin},
          ${JSON.stringify(input.applicableGradeIds)}::jsonb,
          COALESCE(${input.effectiveFrom ?? null}::date, CURRENT_DATE), ${input.effectiveTo ?? null}::date
        )
        ON CONFLICT ("school_id", "branch_id", "code") DO NOTHING
        RETURNING "id"::text, "code", "name"
      `;
      if (inserted.length === 0) {
        throw new AcademicsServiceError(`Shift code ${input.code} already exists in branch.`, 409, "DUPLICATE_SHIFT_CODE");
      }
      return inserted[0]!;
    },
    { requestedBranchId: input.branchId },
  );
}

export async function createPeriodTemplate(rawInput: unknown) {
  const input = createPeriodTemplateSchema.parse(rawInput);
  return runAcademicsTransaction(
    "academics.manage_periods",
    async (tx, scope) => {
      assertAcademicBranchAuthorized(scope, input.branchId);
      await requireUnlockedAcademicSessionInTx(tx, scope.schoolId, input.academicSessionId);

      const templateId = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "period_templates" ("id", "school_id", "branch_id", "academic_session_id", "shift_id", "name", "applicable_days", "is_default")
        VALUES (
          ${templateId}::uuid, ${scope.schoolId}::uuid, ${input.branchId}::uuid, ${input.academicSessionId}::uuid,
          ${input.shiftId}::uuid, ${input.name}, ${JSON.stringify(input.applicableDays)}::jsonb, ${input.isDefault}
        )
      `;

      for (const slot of input.slots) {
        const startMin = parseTimeToMinutes(slot.startTime);
        const endMin = parseTimeToMinutes(slot.endTime);
        const isTeaching = slot.slotType === "TEACHING";
        await tx.$executeRaw`
          INSERT INTO "period_slots" (
            "id", "school_id", "template_id", "period_order", "code", "label",
            "start_time", "end_time", "start_minute", "end_minute", "duration_minutes", "slot_type", "is_schedulable_teaching"
          )
          VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${templateId}::uuid, ${slot.periodOrder}, ${slot.code}, ${slot.label},
            ${slot.startTime}, ${slot.endTime}, ${startMin}, ${endMin}, ${endMin - startMin},
            ${slot.slotType}::"PeriodSlotType", ${isTeaching}
          )
        `;
      }

      await recordAcademicAudit(tx, scope, {
        action: "academics.period_template_created",
        entityType: "PeriodTemplate",
        entityId: templateId,
        metadata: { slotCount: input.slots.length },
      });
      return { id: templateId, name: input.name, slotCount: input.slots.length };
    },
    { requestedBranchId: input.branchId },
  );
}
