import "server-only";
import { randomUUID } from "node:crypto";
import { writeAuditEvent } from "@arclivo/database/audit";
import {
  promotionExecuteSchema,
  promotionPreviewSchema,
  studentEnrollmentInputSchema,
} from "@arclivo/students";
import {
  assertBranchAuthorized,
  invalidateStudentWorkspaceCaches,
  runStudentTransaction,
  StudentServiceError,
} from "./student-auth";
import { loadAuthorizedStudentRowInTx } from "./student-core.service";

export async function assignOrUpdateStudentEnrollment(studentId: string, rawInput: unknown) {
  const parsed = studentEnrollmentInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError("Enrollment payload is invalid.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;

  const res = await runStudentTransaction(
    "students.manage_enrollment",
    async (tx, scope) => {
      assertBranchAuthorized(scope, input.branchId);
      await loadAuthorizedStudentRowInTx(tx, scope, studentId);

      const className = input.className?.trim() || "Unplaced";
      const sectionName = input.sectionName?.trim() || null;
      let rollNumber = input.rollNumber?.trim() || null;
      const enrollDate = input.enrollmentDate ?? new Date().toISOString().slice(0, 10);

      if (input.autoAssignRollNumber && !rollNumber && className !== "Unplaced") {
        const existingRolls = await tx.$queryRaw<Array<{ roll_number: string }>>`
          SELECT "roll_number"
          FROM "student_enrollments"
          WHERE "school_id" = ${scope.schoolId}::uuid
            AND "branch_id" = ${input.branchId}::uuid
            AND "academic_session_id" = ${input.academicSessionId}::uuid
            AND "class_name" = ${className}
            AND (${input.rollNumberScope} = 'CLASS' OR COALESCE("section_name", '') = ${sectionName ?? ""})
            AND "roll_number" IS NOT NULL
        `;
        const maxNumeric = existingRolls.reduce((max, r) => {
          const parsedInt = /^\d+$/.test(r.roll_number) ? Number(r.roll_number) : 0;
          return Math.max(max, parsedInt);
        }, 0);
        rollNumber = String(maxNumeric + 1).padStart(3, "0");
      }

      if (rollNumber && input.enrollmentStatus === "ACTIVE") {
        const duplicateRoll = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id"::text FROM "student_enrollments"
          WHERE "school_id" = ${scope.schoolId}::uuid
            AND "branch_id" = ${input.branchId}::uuid
            AND "academic_session_id" = ${input.academicSessionId}::uuid
            AND "class_name" = ${className}
            AND COALESCE("section_name", '') = ${sectionName ?? ""}
            AND "roll_number" = ${rollNumber}
            AND "status" = 'ACTIVE'::"StudentEnrollmentStatus"
            AND "student_id" <> ${studentId}::uuid
          LIMIT 1
        `;
        if (duplicateRoll[0]) {
          throw new StudentServiceError(
            `Roll number "${rollNumber}" is already assigned in ${className}${sectionName ? ` (${sectionName})` : ""}.`,
            409,
            "DUPLICATE_ROLL_NUMBER",
          );
        }
      }

      // Close active placement within this session while preserving history
      const priorRows = await tx.$queryRaw<Array<{ id: string; class_name: string; section_name: string | null }>>`
        SELECT "id"::text, "class_name", "section_name"
        FROM "student_enrollments"
        WHERE "school_id" = ${scope.schoolId}::uuid
          AND "student_id" = ${studentId}::uuid
          AND "academic_session_id" = ${input.academicSessionId}::uuid
          AND "status"::text IN ('ACTIVE', 'PENDING_PLACEMENT')
        LIMIT 1
      `;
      const prior = priorRows[0] ?? null;

      if (prior) {
        await tx.$executeRaw`
          UPDATE "student_enrollments"
          SET "status" = 'COMPLETED'::"StudentEnrollmentStatus",
              "completion_date" = ${enrollDate}::date,
              "updated_at" = CURRENT_TIMESTAMP
          WHERE "id" = ${prior.id}::uuid AND "school_id" = ${scope.schoolId}::uuid
        `;
      }

      const enrollmentId = randomUUID();
      const effectiveStatus = className === "Unplaced" && !input.className ? "PENDING_PLACEMENT" : input.enrollmentStatus;
      await tx.$executeRaw`
        INSERT INTO "student_enrollments" (
          "id", "school_id", "student_id", "branch_id", "academic_session_id",
          "class_name", "section_name", "roll_number", "enrollment_date", "status", "created_by_user_id"
        ) VALUES (
          ${enrollmentId}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${input.branchId}::uuid,
          ${input.academicSessionId}::uuid, ${className}, ${sectionName}, ${rollNumber},
          ${enrollDate}::date, ${effectiveStatus}::"StudentEnrollmentStatus", ${scope.actorId}::uuid
        )
      `;

      await tx.$executeRaw`
        INSERT INTO "student_enrollment_history" (
          "id", "school_id", "student_id", "enrollment_id", "action",
          "from_class", "to_class", "from_section", "to_section", "actor_user_id", "note"
        ) VALUES (
          ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${studentId}::uuid, ${enrollmentId}::uuid,
          ${prior ? "PLACEMENT_UPDATED" : "ENROLLED"},
          ${prior?.class_name ?? null}, ${className}, ${prior?.section_name ?? null}, ${sectionName},
          ${scope.actorId}::uuid, ${input.reason ?? "Academic enrollment updated"}
        )
      `;

      await tx.$executeRaw`
        UPDATE "students"
        SET "current_branch_id" = ${input.branchId}::uuid, "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
      `;

      await writeAuditEvent(
        tx,
        { schoolId: scope.schoolId, actorId: scope.actorId, actorMembershipId: scope.actorMembershipId },
        {
          action: "STUDENT_ENROLLMENT_UPDATED",
          entityType: "Student",
          entityId: studentId,
          metadata: {
            branchId: input.branchId,
            sessionId: input.academicSessionId,
            className,
            rollNumber,
          },
        },
      );

      return { enrollmentId, studentId, className, sectionName, rollNumber, status: effectiveStatus, schoolId: scope.schoolId };
    },
    { requireUnlockedSessionId: input.academicSessionId },
  );

  await invalidateStudentWorkspaceCaches(res.schoolId);
  return res;
}

export async function previewStudentPromotions(rawInput: unknown) {
  const parsed = promotionPreviewSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError("Promotion preview criteria invalid.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  if (input.sourceAcademicSessionId === input.targetAcademicSessionId) {
    throw new StudentServiceError("Target academic session must differ from source session.", 400, "SAME_SESSION_PROMOTION");
  }

  return runStudentTransaction(
    "students.promote",
    async (tx, scope) => {
      if (input.sourceBranchId) assertBranchAuthorized(scope, input.sourceBranchId);
      if (input.targetBranchId) assertBranchAuthorized(scope, input.targetBranchId);

      const candidates = await tx.$queryRaw<
        Array<{
          student_id: string;
          admission_number: string;
          preferred_display_name: string;
          branch_id: string;
          class_name: string;
          section_name: string | null;
          already_in_target: boolean;
        }>
      >`
        SELECT
          s."id"::text AS "student_id",
          s."admission_number",
          s."preferred_display_name",
          e."branch_id"::text,
          e."class_name",
          e."section_name",
          EXISTS (
            SELECT 1 FROM "student_enrollments" target_e
            WHERE target_e."student_id" = s."id"
              AND target_e."school_id" = s."school_id"
              AND target_e."academic_session_id" = ${input.targetAcademicSessionId}::uuid
              AND target_e."status"::text IN ('ACTIVE', 'PENDING_PLACEMENT')
          ) AS "already_in_target"
        FROM "student_enrollments" e
        INNER JOIN "students" s ON s."id" = e."student_id" AND s."school_id" = e."school_id"
        WHERE e."school_id" = ${scope.schoolId}::uuid
          AND e."academic_session_id" = ${input.sourceAcademicSessionId}::uuid
          AND LOWER(e."class_name") = LOWER(${input.sourceClassName})
          AND e."status"::text IN ('ACTIVE', 'PENDING_PLACEMENT')
          AND s."status"::text IN ('ACTIVE', 'ON_LEAVE')
          AND (${input.sourceBranchId ?? null}::uuid IS NULL OR e."branch_id" = ${input.sourceBranchId ?? null}::uuid)
        ORDER BY s."preferred_display_name" ASC
      `;

      return {
        sourceSessionId: input.sourceAcademicSessionId,
        targetSessionId: input.targetAcademicSessionId,
        targetClassName: input.targetClassName,
        targetSectionName: input.targetSectionName ?? null,
        candidates,
      };
    },
    { requireUnlockedSessionId: input.targetAcademicSessionId },
  );
}

export async function executeBulkStudentPromotions(rawInput: unknown) {
  const parsed = promotionExecuteSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new StudentServiceError("Promotion execution payload is invalid.", 400, "INVALID_INPUT", parsed.error.flatten());
  }
  const input = parsed.data;
  if (input.sourceAcademicSessionId === input.targetAcademicSessionId) {
    throw new StudentServiceError("Target academic session must differ from source session.", 400, "SAME_SESSION_PROMOTION");
  }

  const res = await runStudentTransaction(
    "students.promote",
    async (tx, scope) => {
      assertBranchAuthorized(scope, input.targetBranchId);
      const todayIso = new Date().toISOString().slice(0, 10);
      let promotedCount = 0;
      let retainedCount = 0;
      let graduatedCount = 0;
      let skippedDuplicateCount = 0;

      for (const item of input.decisions) {
        await loadAuthorizedStudentRowInTx(tx, scope, item.studentId);

        const existingTargetPromo = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id"::text FROM "student_promotions"
          WHERE "school_id" = ${scope.schoolId}::uuid
            AND "student_id" = ${item.studentId}::uuid
            AND "to_session_id" = ${input.targetAcademicSessionId}::uuid
          LIMIT 1
        `;
        if (existingTargetPromo[0]) {
          skippedDuplicateCount += 1;
          continue;
        }

        const priorEnr = await tx.$queryRaw<
          Array<{ id: string; class_name: string; section_name: string | null }>
        >`
          SELECT "id"::text, "class_name", "section_name"
          FROM "student_enrollments"
          WHERE "school_id" = ${scope.schoolId}::uuid
            AND "student_id" = ${item.studentId}::uuid
            AND "academic_session_id" = ${input.sourceAcademicSessionId}::uuid
            AND "status"::text IN ('ACTIVE', 'PENDING_PLACEMENT')
          ORDER BY "created_at" DESC LIMIT 1
        `;
        const src = priorEnr[0];
        const fromClass = src?.class_name ?? "Unplaced";
        const dbDecision =
          item.decision === "PROMOTE" ? "PROMOTED" : item.decision === "RETAIN" ? "RETAINED" : "GRADUATED";

        if (src) {
          await tx.$executeRaw`
            UPDATE "student_enrollments"
            SET "status" = ${dbDecision}::"StudentEnrollmentStatus", "completion_date" = ${todayIso}::date, "updated_at" = CURRENT_TIMESTAMP
            WHERE "id" = ${src.id}::uuid AND "school_id" = ${scope.schoolId}::uuid
          `;
        }

        const nextClass =
          item.decision === "RETAIN"
            ? fromClass
            : item.targetClassName?.trim() || fromClass;
        const nextSection = item.targetSectionName?.trim() || src?.section_name || null;

        await tx.$executeRaw`
          INSERT INTO "student_promotions" (
            "id", "school_id", "student_id", "from_session_id", "to_session_id",
            "from_class", "to_class", "to_section", "decision", "idempotency_key", "actor_user_id"
          ) VALUES (
            ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${item.studentId}::uuid,
            ${input.sourceAcademicSessionId}::uuid, ${input.targetAcademicSessionId}::uuid,
            ${fromClass}, ${item.decision === "GRADUATE" ? "Graduated" : nextClass}, ${nextSection},
            ${dbDecision}, ${input.idempotencyKey}, ${scope.actorId}::uuid
          )
        `;

        if (item.decision === "GRADUATE") {
          await tx.$executeRaw`
            UPDATE "students" SET "status" = 'GRADUATED'::"StudentLifecycleStatus", "updated_at" = CURRENT_TIMESTAMP
            WHERE "id" = ${item.studentId}::uuid AND "school_id" = ${scope.schoolId}::uuid
          `;
          await tx.$executeRaw`
            INSERT INTO "student_status_history" (
              "id", "school_id", "student_id", "from_status", "to_status", "effective_date", "reason", "actor_user_id"
            ) VALUES (
              ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${item.studentId}::uuid,
              'ACTIVE'::"StudentLifecycleStatus", 'GRADUATED'::"StudentLifecycleStatus",
              ${todayIso}::date, 'Academic graduation approved during session promotion', ${scope.actorId}::uuid
            )
          `;
          graduatedCount += 1;
        } else {
          const newEnrollmentId = randomUUID();
          await tx.$executeRaw`
            INSERT INTO "student_enrollments" (
              "id", "school_id", "student_id", "branch_id", "academic_session_id",
              "class_name", "section_name", "enrollment_date", "status", "created_by_user_id"
            ) VALUES (
              ${newEnrollmentId}::uuid, ${scope.schoolId}::uuid, ${item.studentId}::uuid,
              ${input.targetBranchId}::uuid, ${input.targetAcademicSessionId}::uuid,
              ${nextClass}, ${nextSection}, ${todayIso}::date, 'ACTIVE'::"StudentEnrollmentStatus", ${scope.actorId}::uuid
            )
          `;
          await tx.$executeRaw`
            INSERT INTO "student_enrollment_history" (
              "id", "school_id", "student_id", "enrollment_id", "action",
              "from_class", "to_class", "from_section", "to_section", "actor_user_id", "note"
            ) VALUES (
              ${randomUUID()}::uuid, ${scope.schoolId}::uuid, ${item.studentId}::uuid, ${newEnrollmentId}::uuid,
              ${dbDecision}, ${fromClass}, ${nextClass}, ${src?.section_name ?? null}, ${nextSection},
              ${scope.actorId}::uuid, ${`Bulk promotion batch ${input.idempotencyKey}`}
            )
          `;
          if (item.decision === "PROMOTE") promotedCount += 1;
          else retainedCount += 1;
        }
      }

      await writeAuditEvent(
        tx,
        { schoolId: scope.schoolId, actorId: scope.actorId, actorMembershipId: scope.actorMembershipId },
        {
          action: "BULK_STUDENT_PROMOTION_EXECUTED",
          entityType: "AcademicSession",
          entityId: input.targetAcademicSessionId,
          metadata: {
            promotedCount,
            retainedCount,
            graduatedCount,
            skippedDuplicateCount,
          },
        },
      );

      return {
        promotedCount,
        retainedCount,
        graduatedCount,
        skippedDuplicateCount,
        schoolId: scope.schoolId,
      };
    },
    { requireUnlockedSessionId: input.targetAcademicSessionId },
  );

  await invalidateStudentWorkspaceCaches(res.schoolId);
  return res;
}
