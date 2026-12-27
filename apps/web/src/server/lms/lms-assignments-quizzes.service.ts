import "server-only";
import {
  isStudentInAssignmentAudience,
  studentAssignmentDeadline,
  validateAssignmentLifecycleTransition,
} from "@arclivo/lms/assignments";
import { canTransitionAssignmentStatus } from "@arclivo/lms/policies";
import {
  computeQuizAttemptDeadline,
  gradeQuizObjectiveQuestion,
  isQuizDeadlineExpired,
} from "@arclivo/lms/attempts";
import {
  sanitizeTeacherFeedback,
  convertScoreToAssessmentComponent,
  validateAssignmentMarks,
} from "@arclivo/lms/grading";
import { sanitizeLmsRichText } from "@arclivo/lms/lessons";
import {
  buildNextQuestionVersionNumber,
  canTeacherViewBankQuestion,
} from "@arclivo/lms/question-bank";
import {
  canRevealQuizAnswers,
  deterministicShuffle,
  stripQuizAnswerKeys,
} from "@arclivo/lms/quizzes";
import {
  computeRubricTotalMarksHundredths,
  fromHundredths,
  toHundredths,
  validateRubricTotals,
} from "@arclivo/lms/rubrics";
import {
  createAssignmentSchema,
  createQuestionSchema,
  createQuizSchema,
  gradeSubmissionSchema,
  internalAssessmentLinkSchema,
  quizAutosaveSchema,
  rubricInputSchema,
  submitAssignmentSchema,
} from "@arclivo/lms/schemas";
import { requiresDigitalSubmission } from "@arclivo/lms/homework";
import { buildSubmissionRevision, SubmissionValidationError } from "@arclivo/lms/submissions";
import { nextTenantNumber } from "@arclivo/database/numbering";
import { z } from "zod";
import { enqueueCommunicationOutboxEventInTx } from "@/server/communication/outbox-writer";
import {
  assertLmsBranchAuthorized,
  assertTeacherAssignedToLmsScope,
  getTeacherAssignedScopesInTx,
  invalidateLmsCaches,
  LmsServiceError,
  recordLmsAudit,
  requireUnlockedLmsSession,
  runLmsTransaction,
} from "./lms-auth";

export async function listAssignments(
  filters?: { assignmentType?: string; isDailyHomework?: boolean },
  options?: { forcePersonalAccess?: "STUDENT" | "GUARDIAN"; selectedStudentId?: string; includeOwnResponse?: boolean },
) {
  const parsedSelectedStudentId =
    options?.selectedStudentId === undefined
      ? undefined
      : z.string().uuid().safeParse(options.selectedStudentId);
  if (parsedSelectedStudentId && !parsedSelectedStudentId.success)
    throw new LmsServiceError("Child selection is invalid.", 400, "INVALID_STUDENT_ID");
  if (parsedSelectedStudentId && options?.forcePersonalAccess !== "GUARDIAN")
    throw new LmsServiceError(
      "Child selection is available only in the guardian workspace.",
      400,
      "GUARDIAN_WORKSPACE_REQUIRED",
    );

  return runLmsTransaction(
    ["homework.view", "school.lms.view"],
    async (tx, scope) => {
      if (parsedSelectedStudentId?.success && scope.accessMode !== "LINKED_GUARDIAN")
        throw new LmsServiceError(
          "Child selection requires an active guardian workspace.",
          403,
          "GUARDIAN_WORKSPACE_REQUIRED",
        );
      if (scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN") {
        const linkedStudentIds =
          scope.accessMode === "SELF_STUDENT"
            ? scope.selfStudentId
              ? [scope.selfStudentId]
              : []
            : scope.linkedStudentIds;
        if (
          parsedSelectedStudentId?.success &&
          !linkedStudentIds.includes(parsedSelectedStudentId.data)
        )
          throw new LmsServiceError(
            "This child is not available through an active guardian academic relationship.",
            404,
            "GUARDIAN_RELATIONSHIP_NOT_FOUND",
          );
        const studentIds = parsedSelectedStudentId?.success
          ? [parsedSelectedStudentId.data]
          : linkedStudentIds;
        if (!studentIds.length) return [];

        const enrollments = await tx.studentEnrollment.findMany({
          where: {
            schoolId: scope.schoolId,
            studentId: { in: studentIds },
            status: "ACTIVE",
            ...(scope.activeAcademicSessionId
              ? { academicSessionId: scope.activeAcademicSessionId }
              : {}),
          },
          select: {
            studentId: true,
            branchId: true,
            academicSessionId: true,
            className: true,
            sectionName: true,
          },
          take: 100,
        });
        if (!enrollments.length) return [];

        const classes = await tx.academicClass.findMany({
          where: {
            schoolId: scope.schoolId,
            OR: enrollments.map((enrollment) => ({
              branchId: enrollment.branchId,
              academicSessionId: enrollment.academicSessionId,
              name: enrollment.className,
            })),
          },
          select: { id: true, branchId: true, academicSessionId: true, name: true },
          take: 200,
        });
        const mappedEnrollments = enrollments.flatMap((enrollment) => {
          const matches = classes.filter(
            (academicClass) =>
              academicClass.branchId === enrollment.branchId &&
              academicClass.academicSessionId === enrollment.academicSessionId &&
              academicClass.name === enrollment.className,
          );
          // The enrollment model stores its class name, so fail closed if it cannot
          // be mapped to exactly one authoritative class record.
          return matches.length === 1 ? [{ ...enrollment, academicClassId: matches[0]!.id }] : [];
        });
        if (!mappedEnrollments.length) return [];

        const classrooms = await tx.digitalClassroom.findMany({
          where: {
            schoolId: scope.schoolId,
            isActive: true,
            OR: mappedEnrollments.map((enrollment) => ({
              branchId: enrollment.branchId,
              academicSessionId: enrollment.academicSessionId,
              academicClassId: enrollment.academicClassId,
            })),
          },
          select: {
            id: true,
            branchId: true,
            academicSessionId: true,
            academicClassId: true,
            classSection: { select: { name: true } },
          },
          take: 200,
        });
        const eligibleEnrollments = mappedEnrollments.filter((enrollment) =>
          classrooms.some(
            (classroom) =>
              classroom.branchId === enrollment.branchId &&
              classroom.academicSessionId === enrollment.academicSessionId &&
              classroom.academicClassId === enrollment.academicClassId &&
              (!classroom.classSection || classroom.classSection.name === enrollment.sectionName),
          ),
        );
        if (!eligibleEnrollments.length) return [];

        const includeResponse = scope.accessMode === "SELF_STUDENT" && options?.includeOwnResponse === true;
        const rows = await tx.assignment.findMany({
          where: {
            schoolId: scope.schoolId,
            status: "PUBLISHED",
            AND: [{ OR: [{ availableFrom: null }, { availableFrom: { lte: new Date() } }] }],
            ...(filters?.assignmentType
              ? { assignmentType: filters.assignmentType as "HOMEWORK" }
              : {}),
            ...(filters?.isDailyHomework !== undefined
              ? { isDailyHomework: filters.isDailyHomework }
              : {}),
            OR: eligibleEnrollments.map((enrollment) => ({
              branchId: enrollment.branchId,
              academicSessionId: enrollment.academicSessionId,
              academicClassId: enrollment.academicClassId,
            })),
          },
          include: {
            school: { select: { defaultTimezone: true } },
            subject: { select: { id: true, name: true, code: true } },
            academicClass: { select: { id: true, name: true } },
            attachments: includeResponse && { select: { id: true, label: true, fileAssetId: true } },
            audiences: {
              select: { audienceType: true, targetId: true, studentIdsJson: true, extendedDueAt: true },
            },
            submissions: {
              where: { studentId: { in: studentIds } },
              include: {
                student: { select: { preferredDisplayName: true } },
                revisions: includeResponse && {
                  orderBy: { revisionNumber: "desc" },
                  take: 1,
                  select: { attachmentIds: true },
                },
                grade: true,
                feedbacks: { where: { isPublished: true }, orderBy: { createdAt: "desc" } },
              },
            },
          },
          orderBy: [{ dueAt: "asc" }],
          take: 100,
        });

        return rows.flatMap((assignment) => {
          const classroom = classrooms.find((item) => item.id === assignment.classroomId);
          if (
            !classroom ||
            classroom.branchId !== assignment.branchId ||
            classroom.academicSessionId !== assignment.academicSessionId ||
            classroom.academicClassId !== assignment.academicClassId
          )
            return [];
          const audienceStudentIds = eligibleEnrollments
            .filter(
              (enrollment) =>
                enrollment.branchId === assignment.branchId &&
                enrollment.academicSessionId === assignment.academicSessionId &&
                enrollment.academicClassId === assignment.academicClassId &&
                (!classroom.classSection || classroom.classSection.name === enrollment.sectionName),
            )
            .map((enrollment) => enrollment.studentId);
          if (!audienceStudentIds.length) return [];

          const authorizedAudienceStudentIds = audienceStudentIds.filter((studentId) =>
            isStudentInAssignmentAudience({
              classroomId: assignment.classroomId,
              studentId,
              audiences: assignment.audiences,
            }),
          );
          if (!authorizedAudienceStudentIds.length) return [];
          const selectedStudent = scope.accessMode === "SELF_STUDENT"
            ? scope.selfStudentId
            : parsedSelectedStudentId?.success ? parsedSelectedStudentId.data : null;
          const dueAt = selectedStudent
            ? studentAssignmentDeadline(assignment, selectedStudent)
            : assignment.dueAt;

          return [
            {
              id: assignment.id,
              title: assignment.title,
              instructions: assignment.instructions,
              assignmentType: assignment.assignmentType,
              isDailyHomework: assignment.isDailyHomework,
              submissionMode: assignment.submissionMode,
              ...(scope.accessMode === "SELF_STUDENT"
                ? {
                    schoolTimezone: assignment.school.defaultTimezone,
                    ...(includeResponse ? { attachments: assignment.attachments ?? [] } : {}),
                    gracePeriodMinutes: assignment.gracePeriodMinutes,
                    canSubmit: scope.permissions.has("school.lms.assignments.submit") ||
                      scope.scopedPermissions.has("school.lms.assignments.submit"),
                  }
                : {}),
              dueAt,
              availableFrom: assignment.availableFrom,
              maxMarks: assignment.maxMarks,
              allowLateSubmission: assignment.allowLateSubmission,
              allowResubmission: assignment.allowResubmission,
              subject: assignment.subject,
              academicClass: assignment.academicClass,
              submissions: assignment.submissions
                .filter((submission) => authorizedAudienceStudentIds.includes(submission.studentId))
                .map((submission) => ({
                  id: submission.id,
                  status: submission.status,
                  submittedAt: submission.submittedAt,
                  ...(includeResponse && submission.studentId === scope.selfStudentId
                    ? {
                        updatedAt: submission.updatedAt,
                        revisionNumber: submission.revisionNumber,
                        textResponse: submission.textResponse,
                        externalRefUrl: submission.externalRefUrl,
                        attachments: z.array(z.string().uuid())
                          .safeParse(submission.revisions?.[0]?.attachmentIds).data
                          ?.map((fileAssetId) => ({ fileAssetId })) ?? [],
                      }
                    : {}),
                  ...(scope.accessMode === "LINKED_GUARDIAN"
                    ? { student: submission.student }
                    : {}),
                  grade:
                    submission.grade?.gradeStatus === "PUBLISHED"
                      ? {
                          obtainedMarks: submission.grade.obtainedMarks,
                          maxMarksSnapshot: submission.grade.maxMarksSnapshot,
                          letterGrade: submission.grade.letterGrade,
                        }
                      : null,
                  feedbacks: submission.feedbacks.map((feedback) => ({
                    id: feedback.id,
                    feedbackText: feedback.feedbackText,
                    createdAt: feedback.createdAt,
                  })),
                })),
            },
          ];
        });
      }

      if (scope.accessMode === "TEACHER_ASSIGNED") {
        if (!scope.employeeId) return [];
        const teacherAssignments = await tx.teacherAcademicAssignment.findMany({
          where: {
            schoolId: scope.schoolId,
            employeeId: scope.employeeId,
            status: "ACTIVE",
            ...(scope.activeAcademicSessionId
              ? { academicSessionId: scope.activeAcademicSessionId }
              : {}),
            ...(scope.activeBranchId ? { branchId: scope.activeBranchId } : {}),
          },
          select: {
            branchId: true,
            academicSessionId: true,
            academicClassId: true,
            sectionId: true,
            subjectId: true,
          },
          take: 200,
        });
        if (!teacherAssignments.length) return [];

        const teacherRows = await tx.assignment.findMany({
          where: {
            schoolId: scope.schoolId,
            ...(filters?.assignmentType
              ? { assignmentType: filters.assignmentType as "HOMEWORK" }
              : {}),
            ...(filters?.isDailyHomework !== undefined
              ? { isDailyHomework: filters.isDailyHomework }
              : {}),
            OR: teacherAssignments.map((assignment) => ({
              branchId: assignment.branchId,
              academicSessionId: assignment.academicSessionId,
              academicClassId: assignment.academicClassId,
              subjectId: assignment.subjectId,
            })),
          },
          include: {
            subject: { select: { id: true, name: true, code: true } },
            academicClass: { select: { id: true, name: true } },
            classroom: { select: { classSectionId: true } },
            rubric: { include: { criteria: { orderBy: { displayOrder: "asc" } } } },
            _count: { select: { submissions: true } },
          },
          orderBy: [{ dueAt: "asc" }],
          take: 100,
        });
        return teacherRows.filter((assignment) =>
          teacherAssignments.some(
            (teacherAssignment) =>
              teacherAssignment.branchId === assignment.branchId &&
              teacherAssignment.academicSessionId === assignment.academicSessionId &&
              teacherAssignment.academicClassId === assignment.academicClassId &&
              teacherAssignment.subjectId === assignment.subjectId &&
              (!teacherAssignment.sectionId ||
                teacherAssignment.sectionId === assignment.classroom?.classSectionId),
          ),
        );
      }

      const rows = await tx.assignment.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(!scope.hasSchoolWideAccess
            ? {
                branchId: scope.activeBranchId
                  ? scope.activeBranchId
                  : { in: scope.authorizedBranchIds },
              }
            : {}),
          ...(filters?.assignmentType
            ? { assignmentType: filters.assignmentType as "HOMEWORK" }
            : {}),
          ...(filters?.isDailyHomework !== undefined
            ? { isDailyHomework: filters.isDailyHomework }
            : {}),
        },
        include: {
          subject: { select: { id: true, name: true, code: true } },
          academicClass: { select: { id: true, name: true } },
          rubric: { include: { criteria: { orderBy: { displayOrder: "asc" } } } },
          attachments: {
            include: {
              fileAsset: {
                select: { id: true, originalFilename: true, mimeType: true, sizeBytes: true },
              },
            },
          },
          ...(scope.selfStudentId
            ? {
                submissions: {
                  where: { studentId: scope.selfStudentId },
                  include: {
                    attachments: {
                      include: {
                        fileAsset: {
                          select: { id: true, originalFilename: true, mimeType: true, sizeBytes: true },
                        },
                      },
                    },
                    grade: true,
                    feedbacks: {
                      where: { isPublished: true },
                      include: {
                        fileAsset: {
                          select: { id: true, originalFilename: true, mimeType: true, sizeBytes: true },
                        },
                      },
                      orderBy: { createdAt: "desc" },
                    },
                  },
                },
              }
            : {
                _count: { select: { submissions: true } },
              }),
        },
        orderBy: [{ dueAt: "asc" }],
        take: 100,
      });
      const accessModeStr: string = scope.accessMode;
      if (accessModeStr === "SELF_STUDENT" || accessModeStr === "LINKED_GUARDIAN") {
        return rows.map((row) => {
          const rowWithSubs = row as unknown as {
            submissions?: Array<{ grade?: { gradeStatus?: string; isFeedbackPublished?: boolean } | null }>;
          };
          return {
            ...row,
            submissions: Array.isArray(rowWithSubs.submissions)
              ? rowWithSubs.submissions.map((sub) => ({
                  ...sub,
                  grade:
                    sub.grade && (sub.grade.gradeStatus === "PUBLISHED" || sub.grade.isFeedbackPublished)
                      ? sub.grade
                      : null,
                }))
              : [],
          };
        });
      }
      return rows;
    },
    options?.forcePersonalAccess
      ? {
          forcePersonalAccess: options.forcePersonalAccess,
          allowSelfStudentAccess: options.forcePersonalAccess === "STUDENT",
          allowLinkedGuardianAccess: options.forcePersonalAccess === "GUARDIAN",
        }
      : {
          allowTeacherAssignedScope: true,
          allowSelfStudentAccess: true,
          allowLinkedGuardianAccess: true,
        },
  );
}

export function listOwnStudentAssignments(includeOwnResponse = false) {
  return listAssignments(undefined, { forcePersonalAccess: "STUDENT", includeOwnResponse });
}

export function listVerifiedGuardianAssignments(studentId?: string) {
  return listAssignments(undefined, {
    forcePersonalAccess: "GUARDIAN",
    selectedStudentId: studentId,
  });
}

export async function createAssignmentOrHomework(rawInput: unknown) {
  const input = createAssignmentSchema.parse(rawInput);
  const perm =
    input.assignmentType === "HOMEWORK"
      ? ["homework.create", "school.lms.homework.create"]
      : ["school.lms.assignments.create"];
  return runLmsTransaction(
    perm,
    async (tx, scope) => {
      if (input.status === "PUBLISHED") {
        const publishPermission =
          input.assignmentType === "HOMEWORK"
            ? ["homework.publish", "school.lms.homework.publish"]
            : [];
        if (
          publishPermission.length === 0 ||
          !publishPermission.some(
            (permission) =>
              scope.permissions.has(permission) || scope.scopedPermissions.has(permission),
          )
        ) {
          throw new LmsServiceError(
            "Publishing this assignment requires a separate publish permission.",
            403,
            "PUBLISH_PERMISSION_REQUIRED",
          );
        }
      }

      const branchId = scope.activeBranchId ?? scope.authorizedBranchIds[0];
      if (!branchId) throw new LmsServiceError("Branch context required.", 400, "BRANCH_REQUIRED");
      assertLmsBranchAuthorized(scope, branchId);
      await requireUnlockedLmsSession(tx, scope.schoolId, input.academicSessionId);

      const classroom = await tx.digitalClassroom.findFirst({
        where: { id: input.digitalClassroomId, schoolId: scope.schoolId },
      });
      if (!classroom)
        throw new LmsServiceError("Digital classroom not found.", 404, "CLASSROOM_NOT_FOUND");
      assertLmsBranchAuthorized(scope, classroom.branchId);
      await assertTeacherAssignedToLmsScope(tx, scope, {
        academicSessionId: input.academicSessionId,
        academicClassId: classroom.academicClassId,
        classSectionId: classroom.classSectionId,
        subjectId: input.subjectId,
      });

      let sourceInstructions = input.instructions;
      if (input.copyFromAssignmentId) {
        const prev = await tx.assignment.findFirst({
          where: { id: input.copyFromAssignmentId, schoolId: scope.schoolId },
        });
        if (prev && !input.instructions.trim()) sourceInstructions = prev.instructions;
      }

      const cleanTitle = sanitizeLmsRichText(input.title).slice(0, 180);
      const cleanInstructions = sanitizeLmsRichText(sourceInstructions).slice(0, 20000);
      const created = await tx.assignment.create({
        data: {
          schoolId: scope.schoolId,
          branchId: classroom.branchId,
          academicSessionId: input.academicSessionId,
          classroomId: classroom.id,
          academicClassId: classroom.academicClassId,
          teachingGroupId: classroom.teachingGroupId,
          subjectId: input.subjectId,
          rubricId: input.rubricId ?? null,
          createdByEmployeeId: scope.employeeId ?? null,
          assignmentType: input.assignmentType,
          isDailyHomework: input.assignmentType === "HOMEWORK",
          title: cleanTitle,
          instructions: cleanInstructions,
          submissionMode: input.submissionMode,
          isGroupSubmission: input.isGroupSubmission,
          maxMarks: input.maxMarks,
          assignedDate: new Date(input.assignedAtIso),
          availableFrom: input.availableFromIso ? new Date(input.availableFromIso) : null,
          dueAt: new Date(input.dueAtIso),
          allowLateSubmission: input.allowLateSubmission,
          gracePeriodMinutes: input.gracePeriodMinutes,
          allowResubmission: input.allowResubmission,
          feedbackVisible: input.publishFeedbackImmediately,
          status: input.status,
          publishedAt: input.status === "PUBLISHED" ? new Date() : null,
        },
      });
      await tx.assignmentVersion.create({
        data: {
          schoolId: scope.schoolId,
          assignmentId: created.id,
          versionNumber: 1,
          title: cleanTitle,
          instructions: cleanInstructions,
          dueAt: new Date(input.dueAtIso),
          maxMarks: input.maxMarks,
          createdById: scope.actorId,
        },
      });
      await tx.assignmentAudience.create({
        data: {
          schoolId: scope.schoolId,
          assignmentId: created.id,
          audienceType: input.audienceStudentIds.length > 0 ? "SELECTED_STUDENTS" : "CLASSROOM",
          targetId: classroom.id,
          studentIdsJson: input.audienceStudentIds,
        },
      });
      await recordLmsAudit(tx, scope, {
        action: "lms.assignment.created",
        entityType: "Assignment",
        entityId: created.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return created;
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function publishHomeworkAssignment(assignmentId: string) {
  return runLmsTransaction(
    ["homework.publish", "school.lms.homework.publish"],
    async (tx, scope) => {
      const assignment = await tx.assignment.findFirst({
        where: { id: assignmentId, schoolId: scope.schoolId },
        include: { classroom: { select: { classSectionId: true } } },
      });
      if (!assignment) {
        throw new LmsServiceError("Homework assignment not found.", 404, "NOT_FOUND");
      }
      if (assignment.assignmentType !== "HOMEWORK") {
        throw new LmsServiceError(
          "Only homework assignments can be published through this workflow.",
          409,
          "INVALID_ASSIGNMENT_TYPE",
        );
      }
      assertLmsBranchAuthorized(scope, assignment.branchId);
      await requireUnlockedLmsSession(tx, scope.schoolId, assignment.academicSessionId);
      await assertTeacherAssignedToLmsScope(tx, scope, {
        academicSessionId: assignment.academicSessionId,
        academicClassId: assignment.academicClassId,
        classSectionId: assignment.classroom?.classSectionId,
        subjectId: assignment.subjectId,
      });

      if (assignment.status === "PUBLISHED") return assignment;
      if (assignment.status !== "DRAFT" && assignment.status !== "SCHEDULED") {
        throw new LmsServiceError(
          "Only draft or scheduled homework can be published through this workflow.",
          409,
          "INVALID_ASSIGNMENT_TRANSITION",
        );
      }
      if (!canTransitionAssignmentStatus(assignment.status, "PUBLISHED")) {
        throw new LmsServiceError(
          `Homework cannot be published from ${assignment.status}.`,
          409,
          "INVALID_ASSIGNMENT_TRANSITION",
        );
      }

      const publishedAt = new Date();
      const result = await tx.assignment.updateMany({
        where: {
          id: assignment.id,
          schoolId: scope.schoolId,
          status: assignment.status,
        },
        data: { status: "PUBLISHED", publishedAt },
      });
      if (result.count !== 1) {
        throw new LmsServiceError(
          "Homework changed while it was being published. Reload and retry.",
          409,
          "ASSIGNMENT_CONFLICT",
        );
      }

      const updated = await tx.assignment.findFirstOrThrow({
        where: { id: assignment.id, schoolId: scope.schoolId },
      });
      await recordLmsAudit(tx, scope, {
        action: "lms.assignment.published",
        entityType: "Assignment",
        entityId: updated.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return updated;
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function transitionAssignmentLifecycle(
  assignmentId: string,
  body: {
    action: "PUBLISH" | "CLOSE" | "CANCEL" | "ARCHIVE" | "EXTEND_DEADLINE";
    dueAtIso?: string;
  },
) {
  return runLmsTransaction(
    ["school.lms.assignments.create", "school.lms.homework.publish", "homework.update"],
    async (tx, scope) => {
      const existing = await tx.assignment.findFirst({
        where: { id: assignmentId, schoolId: scope.schoolId },
      });
      if (!existing) throw new LmsServiceError("Assignment not found.", 404, "NOT_FOUND");
      await assertTeacherAssignedToLmsScope(tx, scope, {
        academicSessionId: existing.academicSessionId,
        academicClassId: existing.academicClassId,
        subjectId: existing.subjectId,
      });

      if (body.action === "EXTEND_DEADLINE") {
        if (!body.dueAtIso)
          throw new LmsServiceError("Extended due date is required.", 400, "DUE_DATE_REQUIRED");
        const updated = await tx.assignment.update({
          where: { id_schoolId: { id: existing.id, schoolId: scope.schoolId } },
          data: {
            dueAt: new Date(body.dueAtIso),
            currentVersionNumber: existing.currentVersionNumber + 1,
          },
        });
        await tx.assignmentVersion.create({
          data: {
            schoolId: scope.schoolId,
            assignmentId: existing.id,
            versionNumber: updated.currentVersionNumber,
            title: existing.title,
            instructions: existing.instructions,
            dueAt: updated.dueAt,
            maxMarks: existing.maxMarks,
            changeSummary: "Authorized deadline extension",
            createdById: scope.actorId,
          },
        });
        await recordLmsAudit(tx, scope, {
          action: "lms.assignment.deadline_extended",
          entityType: "Assignment",
          entityId: updated.id,
        });
        return updated;
      }

      const targetMap = {
        PUBLISH: "PUBLISHED",
        CLOSE: "CLOSED",
        CANCEL: "CANCELLED",
        ARCHIVE: "ARCHIVED",
      } as const;
      const nextStatus = targetMap[body.action];
      validateAssignmentLifecycleTransition(existing.status, nextStatus);
      const updated = await tx.assignment.update({
        where: { id_schoolId: { id: existing.id, schoolId: scope.schoolId } },
        data: {
          status: nextStatus,
          publishedAt: nextStatus === "PUBLISHED" ? new Date() : existing.publishedAt,
        },
      });
      if (nextStatus === "PUBLISHED") {
        await enqueueCommunicationOutboxEventInTx(tx, {
          schoolId: scope.schoolId,
          branchId: existing.branchId,
          aggregateType: "Assignment",
          aggregateId: updated.id,
          eventName: updated.isDailyHomework
            ? "lms.homework.published"
            : "lms.assignment.published",
          idempotencyKey: `lms:pub:${updated.id}:${updated.currentVersionNumber}`,
          payload: {
            assignmentId: updated.id,
            homework_title: updated.title,
            assignment_title: updated.title,
            isAssignmentPublished: true,
          },
        });
      }
      await recordLmsAudit(tx, scope, {
        action: `lms.assignment.${nextStatus.toLowerCase()}`,
        entityType: "Assignment",
        entityId: updated.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return updated;
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function submitStudentAssignment(assignmentId: string, rawInput: unknown) {
  const input = submitAssignmentSchema.parse(rawInput);
  return runLmsTransaction(
    ["school.lms.assignments.submit"],
    async (tx, scope) => {
      if (!scope.selfStudentId) {
        throw new LmsServiceError(
          "Only authenticated enrolled students can submit assignments.",
          403,
          "STUDENT_SESSION_REQUIRED",
        );
      }
      const assignment = await tx.assignment.findFirst({
        where: { id: assignmentId, schoolId: scope.schoolId },
        include: {
          audiences: { select: { audienceType: true, targetId: true, studentIdsJson: true, extendedDueAt: true } },
        },
      });
      if (
        !assignment ||
        assignment.status !== "PUBLISHED" ||
        (scope.activeAcademicSessionId &&
          assignment.academicSessionId !== scope.activeAcademicSessionId)
      ) {
        throw new LmsServiceError(
          "Assignment is unavailable or closed for submissions.",
          404,
          "ASSIGNMENT_UNAVAILABLE",
        );
      }
      const enrollment = await tx.studentEnrollment.findFirst({
        where: {
          schoolId: scope.schoolId,
          studentId: scope.selfStudentId!,
          academicSessionId: assignment.academicSessionId,
          branchId: assignment.branchId,
          status: "ACTIVE",
        },
        select: { id: true, className: true, sectionName: true },
      });
      if (!enrollment)
        throw new LmsServiceError(
          "Student has no active enrollment in this session.",
          403,
          "ENROLLMENT_REQUIRED",
        );

      const [academicClass, classroom] = await Promise.all([
        tx.academicClass.findFirst({
          where: {
            id: assignment.academicClassId,
            schoolId: scope.schoolId,
            branchId: assignment.branchId,
            academicSessionId: assignment.academicSessionId,
            name: enrollment.className,
          },
          select: { id: true },
        }),
        assignment.classroomId
          ? tx.digitalClassroom.findFirst({
              where: {
                id: assignment.classroomId,
                schoolId: scope.schoolId,
                branchId: assignment.branchId,
                academicSessionId: assignment.academicSessionId,
                academicClassId: assignment.academicClassId,
                isActive: true,
              },
              include: { classSection: { select: { name: true } } },
            })
          : null,
      ]);
      const inTargetSection =
        !!academicClass &&
        !!classroom &&
        (!classroom.classSection || classroom.classSection.name === enrollment.sectionName);
      const hasAudience =
        inTargetSection &&
        isStudentInAssignmentAudience({
          classroomId: classroom?.id ?? null,
          studentId: scope.selfStudentId,
          audiences: assignment.audiences,
        });
      if (!hasAudience)
        throw new LmsServiceError(
          "This assignment is not addressed to your active class.",
          403,
          "ASSIGNMENT_AUDIENCE_FORBIDDEN",
        );
      if (assignment.availableFrom && assignment.availableFrom > new Date())
        throw new LmsServiceError(
          "This assignment is not available yet.",
          409,
          "ASSIGNMENT_NOT_AVAILABLE",
        );

      if (!requiresDigitalSubmission(assignment.submissionMode)) {
        throw new LmsServiceError("This assignment does not accept online submissions.", 409, "SUBMISSION_OFFLINE");
      }

      // Idempotent duplicate protection
      const existingByIdem = await tx.assignmentSubmission.findFirst({
        where: { schoolId: scope.schoolId, idempotencyKey: input.submissionIdempotencyKey },
      });
      if (existingByIdem) {
        if (
          existingByIdem.studentId !== scope.selfStudentId ||
          existingByIdem.assignmentId !== assignment.id
        )
          throw new LmsServiceError(
            "Submission idempotency key is already in use.",
            409,
            "IDEMPOTENCY_CONFLICT",
          );
        return existingByIdem;
      }

      const currentSub = await tx.assignmentSubmission.findFirst({
        where: {
          schoolId: scope.schoolId,
          assignmentId: assignment.id,
          studentId: scope.selfStudentId,
        },
      });

      let built: ReturnType<typeof buildSubmissionRevision>;
      try {
        built = buildSubmissionRevision({
          action: input.action,
          previousRevisionNumber: currentSub?.revisionNumber ?? 0,
          currentStatus: currentSub?.status ?? "NOT_STARTED",
          responseText: input.responseText,
          externalRefUrl: input.externalRefUrl,
          attachmentAssetIds: input.attachmentAssetIds,
          now: new Date(),
          dueAt: studentAssignmentDeadline(assignment, scope.selfStudentId),
          gracePeriodMinutes: assignment.gracePeriodMinutes,
          allowLateSubmission: assignment.allowLateSubmission,
          allowResubmission: assignment.allowResubmission,
        });
      } catch (error) {
        if (error instanceof SubmissionValidationError) {
          throw new LmsServiceError(error.message, 422, "INVALID_SUBMISSION");
        }
        throw error;
      }

      const submission = currentSub
        ? await tx.assignmentSubmission.update({
            where: { id_schoolId: { id: currentSub.id, schoolId: scope.schoolId } },
            data: {
              idempotencyKey: input.submissionIdempotencyKey,
              status: built.nextStatus,
              textResponse: built.responseText,
              externalRefUrl: built.externalRefUrl,
              revisionNumber: built.revisionNumber,
              submittedAt: built.submittedAt ?? currentSub.submittedAt,
              isLate: built.isLate,
            },
          })
        : await tx.assignmentSubmission.create({
            data: {
              schoolId: scope.schoolId,
              assignmentId: assignment.id,
              studentId: scope.selfStudentId,
              studentEnrollmentId: enrollment.id,
              idempotencyKey: input.submissionIdempotencyKey,
              status: built.nextStatus,
              textResponse: built.responseText,
              externalRefUrl: built.externalRefUrl,
              revisionNumber: built.revisionNumber,
              submittedAt: built.submittedAt,
              isLate: built.isLate,
            },
          });

      await tx.submissionRevision.create({
        data: {
          schoolId: scope.schoolId,
          submissionId: submission.id,
          revisionNumber: built.revisionNumber,
          textResponse: built.responseText,
          attachmentIds: built.attachmentAssetIds,
          statusAtSave: built.nextStatus,
        },
      });
      await recordLmsAudit(tx, scope, {
        action: `lms.submission.${built.nextStatus.toLowerCase()}`,
        entityType: "AssignmentSubmission",
        entityId: submission.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return submission;
    },
    { allowSelfStudentAccess: true, forcePersonalAccess: "STUDENT" },
  );
}

export async function listSubmissionsForAssignment(assignmentId?: string) {
  return runLmsTransaction(
    ["school.lms.assignments.review", "homework.review", "school.lms.view"],
    async (tx, scope) => {
      const teacherAssignments =
        scope.accessMode === "TEACHER_ASSIGNED" && scope.employeeId
          ? await tx.teacherAcademicAssignment.findMany({
              where: {
                schoolId: scope.schoolId,
                employeeId: scope.employeeId,
                status: "ACTIVE",
                ...(scope.activeAcademicSessionId
                  ? { academicSessionId: scope.activeAcademicSessionId }
                  : {}),
                ...(scope.activeBranchId ? { branchId: scope.activeBranchId } : {}),
              },
              select: {
                branchId: true,
                academicSessionId: true,
                academicClassId: true,
                sectionId: true,
                subjectId: true,
              },
              take: 200,
            })
          : [];
      if (scope.accessMode === "TEACHER_ASSIGNED" && !teacherAssignments.length) return [];

      const rows = await tx.assignmentSubmission.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(assignmentId ? { assignmentId } : {}),
          ...(scope.accessMode === "TEACHER_ASSIGNED"
            ? {
                assignment: {
                  is: {
                    OR: teacherAssignments.map((assignment) => ({
                      branchId: assignment.branchId,
                      academicSessionId: assignment.academicSessionId,
                      academicClassId: assignment.academicClassId,
                      subjectId: assignment.subjectId,
                    })),
                  },
                },
              }
            : !scope.hasSchoolWideAccess
              ? {
                  assignment: {
                    is: {
                      branchId: scope.activeBranchId
                        ? scope.activeBranchId
                        : { in: scope.authorizedBranchIds },
                    },
                  },
                }
              : {}),
        },
        include: {
          assignment: {
            select: {
              id: true,
              title: true,
              maxMarks: true,
              assignmentType: true,
              dueAt: true,
              branchId: true,
              academicSessionId: true,
              academicClassId: true,
              subjectId: true,
              classroom: { select: { classSectionId: true } },
            },
          },
          student: { select: { id: true, firstName: true, lastName: true, admissionNumber: true } },
          attachments: {
            include: {
              fileAsset: { select: { id: true, originalFilename: true, mimeType: true } },
            },
          },
          revisions: { orderBy: { revisionNumber: "desc" } },
          grade: true,
          feedbacks:
            scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN"
              ? { where: { isPublished: true }, orderBy: { createdAt: "desc" } }
              : { orderBy: { createdAt: "desc" } },
        },
        orderBy: [{ updatedAt: "desc" }],
        take: 150,
      });
      if (scope.accessMode !== "TEACHER_ASSIGNED") return rows;
      return rows.filter((submission) =>
        teacherAssignments.some(
          (assignment) =>
            assignment.branchId === submission.assignment.branchId &&
            assignment.academicSessionId === submission.assignment.academicSessionId &&
            assignment.academicClassId === submission.assignment.academicClassId &&
            assignment.subjectId === submission.assignment.subjectId &&
            (!assignment.sectionId ||
              assignment.sectionId === submission.assignment.classroom?.classSectionId),
        ),
      );
    },
    {
      allowTeacherAssignedScope: true,
    },
  );
}

export async function gradeOrReviewSubmission(submissionId: string, rawInput: unknown) {
  const input = gradeSubmissionSchema.parse(rawInput);
  const perm =
    input.action === "RETURN_FOR_CORRECTION" || input.action === "MARK_REVIEWED"
      ? "school.lms.assignments.review"
      : "school.lms.assignments.grade";
  return runLmsTransaction(
    [perm],
    async (tx, scope) => {
      const submission = await tx.assignmentSubmission.findFirst({
        where: { id: submissionId, schoolId: scope.schoolId },
        include: {
          assignment: {
            include: {
              rubric: { include: { criteria: true } },
              classroom: { select: { classSectionId: true } },
            },
          },
        },
      });
      if (!submission) throw new LmsServiceError("Submission not found.", 404, "NOT_FOUND");
      assertLmsBranchAuthorized(scope, submission.assignment.branchId);
      if (
        input.action === "PUBLISH_FEEDBACK" &&
        !scope.permissions.has("school.lms.assignments.publish_feedback") &&
        !scope.scopedPermissions.has("school.lms.assignments.publish_feedback")
      ) {
        throw new LmsServiceError(
          "Publishing feedback requires a separate permission.",
          403,
          "PUBLISH_FEEDBACK_FORBIDDEN",
        );
      }
      await assertTeacherAssignedToLmsScope(tx, scope, {
        academicSessionId: submission.assignment.academicSessionId,
        academicClassId: submission.assignment.academicClassId,
        classSectionId: submission.assignment.classroom?.classSectionId,
        subjectId: submission.assignment.subjectId,
      });

      if (input.action === "MARK_REVIEWED" || input.action === "RETURN_FOR_CORRECTION") {
        const nextStatus = input.action === "RETURN_FOR_CORRECTION" ? "RETURNED" : "UNDER_REVIEW";
        const updated = await tx.assignmentSubmission.update({
          where: { id_schoolId: { id: submission.id, schoolId: scope.schoolId } },
          data: { status: nextStatus },
        });
        if (input.feedbackText) {
          await tx.assignmentFeedback.create({
            data: {
              schoolId: scope.schoolId,
              submissionId: submission.id,
              authorUserId: scope.actorId,
              feedbackText: sanitizeTeacherFeedback(input.feedbackText),
              isPublished: true,
            },
          });
        }
        return updated;
      }

      let marksHundredths: number | null = null;
      const maxMarksNum = Number(
        submission.assignment.maxMarks ?? submission.assignment.rubric?.totalMaxMarks ?? 100,
      );
      if (input.criterionScores.length > 0 && submission.assignment.rubric) {
        const criteriaMap = new Map(
          submission.assignment.rubric.criteria.map((c) => [c.id, Number(c.maxMarks)]),
        );
        marksHundredths = computeRubricTotalMarksHundredths(
          input.criterionScores.map((cs) => ({
            criterionId: cs.criterionId,
            marks: cs.marks,
            maxMarks: criteriaMap.get(cs.criterionId) ?? 0,
          })),
        );
      } else if (input.obtainedMarks !== null && input.obtainedMarks !== undefined) {
        marksHundredths = validateAssignmentMarks(input.obtainedMarks, maxMarksNum);
      }

      const publishNow = input.action === "PUBLISH_FEEDBACK";
      const existingGrade = await tx.assignmentGrade.findFirst({
        where: { schoolId: scope.schoolId, submissionId: submission.id },
      });
      const grade = existingGrade
        ? await tx.assignmentGrade.update({
            where: { id_schoolId: { id: existingGrade.id, schoolId: scope.schoolId } },
            data: {
              gradedByEmployeeId: scope.employeeId ?? existingGrade.gradedByEmployeeId,
              gradeStatus: publishNow ? "PUBLISHED" : "REVIEWED",
              obtainedMarks:
                marksHundredths !== null
                  ? fromHundredths(marksHundredths)
                  : existingGrade.obtainedMarks,
              maxMarksSnapshot: maxMarksNum,
              letterGrade: input.letterGrade ?? existingGrade.letterGrade,
              rubricScoresJson: input.criterionScores as unknown as object,
              isFeedbackPublished: publishNow ? true : existingGrade.isFeedbackPublished,
              revisionNumber: existingGrade.revisionNumber + 1,
              gradedAt: new Date(),
              publishedAt: publishNow ? new Date() : existingGrade.publishedAt,
            },
          })
        : await tx.assignmentGrade.create({
            data: {
              schoolId: scope.schoolId,
              assignmentId: submission.assignmentId,
              submissionId: submission.id,
              studentId: submission.studentId,
              gradedByEmployeeId: scope.employeeId ?? null,
              gradeStatus: publishNow ? "PUBLISHED" : "REVIEWED",
              obtainedMarks: marksHundredths !== null ? fromHundredths(marksHundredths) : null,
              maxMarksSnapshot: maxMarksNum,
              letterGrade: input.letterGrade ?? null,
              rubricScoresJson: input.criterionScores as unknown as object,
              isFeedbackPublished: publishNow,
              gradedAt: new Date(),
              publishedAt: publishNow ? new Date() : null,
            },
          });

      await tx.assignmentSubmission.update({
        where: { id_schoolId: { id: submission.id, schoolId: scope.schoolId } },
        data: { status: "GRADED" },
      });
      if (input.feedbackText) {
        await tx.assignmentFeedback.create({
          data: {
            schoolId: scope.schoolId,
            submissionId: submission.id,
            authorUserId: scope.actorId,
            feedbackText: sanitizeTeacherFeedback(input.feedbackText),
            isPublished: publishNow,
          },
        });
      }
      await recordLmsAudit(tx, scope, {
        action: `lms.submission.${publishNow ? "published_grade" : "graded"}`,
        entityType: "AssignmentGrade",
        entityId: grade.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return grade;
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function postAssignmentGradeToExamComponent(rawInput: unknown) {
  const input = internalAssessmentLinkSchema.parse(rawInput);
  return runLmsTransaction(
    ["school.lms.assignments.grade", "school.exams.marks.enter"],
    async (tx, scope) => {
      if (!input.assignmentId)
        throw new LmsServiceError(
          "Assignment ID required for internal assessment transfer.",
          400,
          "MISSING_ASSIGNMENT",
        );
      const component = await tx.assessmentComponent.findFirst({
        where: { id: input.assessmentComponentId, schoolId: scope.schoolId },
        include: { examinationSubject: true },
      });
      if (!component)
        throw new LmsServiceError(
          "Target Phase 22 examination assessment component not found.",
          404,
          "COMPONENT_NOT_FOUND",
        );

      // Refuse silently overwriting locked/approved Phase 22 examination submissions
      const lockedSubmission = await tx.marksSubmission.findFirst({
        where: {
          schoolId: scope.schoolId,
          examinationSubjectId: component.examinationSubjectId,
          componentId: component.id,
          status: { in: ["APPROVED", "LOCKED"] },
        },
      });
      if (lockedSubmission) {
        throw new LmsServiceError(
          "Target examination component marks are locked/approved. Use Phase 22 Marks Correction Workflow instead of overwriting.",
          409,
          "EXAM_MARKS_LOCKED",
        );
      }

      const grades = await tx.assignmentGrade.findMany({
        where: {
          schoolId: scope.schoolId,
          assignmentId: input.assignmentId,
          obtainedMarks: { not: null },
        },
        include: { submission: { select: { studentEnrollmentId: true } } },
      });

      let transferredCount = 0;
      const targetMaxHundredths = toHundredths(Number(component.maxMarks));

      for (const grade of grades) {
        if (grade.postedToExamEntryId) continue; // Idempotent guard per grade row

        const existingEntry = await tx.marksEntry.findFirst({
          where: {
            schoolId: scope.schoolId,
            componentId: component.id,
            studentId: grade.studentId,
          },
        });
        if (existingEntry?.isLocked) {
          throw new LmsServiceError(
            "Existing student MarksEntry is locked; cannot overwrite from LMS.",
            409,
            "EXAM_ENTRY_LOCKED",
          );
        }

        const sourceMaxHundredths = toHundredths(Number(grade.maxMarksSnapshot ?? 100));
        const obtainedHundredths = toHundredths(Number(grade.obtainedMarks ?? 0));
        const { convertedHundredths } = convertScoreToAssessmentComponent({
          obtainedMarksHundredths: obtainedHundredths,
          sourceMaxMarksHundredths: sourceMaxHundredths,
          targetComponentMaxMarksHundredths: targetMaxHundredths,
        });
        const convertedDecimal = fromHundredths(convertedHundredths);

        if (existingEntry) {
          await tx.marksEntry.update({
            where: { id_schoolId: { id: existingEntry.id, schoolId: scope.schoolId } },
            data: {
              obtainedMarks: convertedDecimal,
              revisionNumber: existingEntry.revisionNumber + 1,
              enteredByUserId: scope.actorId,
            },
          });
          await tx.marksEntryRevision.create({
            data: {
              schoolId: scope.schoolId,
              marksEntryId: existingEntry.id,
              revisionNumber: existingEntry.revisionNumber + 1,
              previousObtained: existingEntry.obtainedMarks,
              newObtained: convertedDecimal,
              previousStatus: existingEntry.attendanceStatus,
              newStatus: existingEntry.attendanceStatus,
              reason: `LMS internal assessment transfer (${input.idempotencyKey})`,
              changedByUserId: scope.actorId,
            },
          });
          await tx.assignmentGrade.update({
            where: { id_schoolId: { id: grade.id, schoolId: scope.schoolId } },
            data: { postedToExamEntryId: existingEntry.id },
          });
          transferredCount += 1;
        } else {
          const attempt =
            (await tx.studentExaminationAttempt.findFirst({
              where: {
                schoolId: scope.schoolId,
                examinationSubjectId: component.examinationSubjectId,
                studentId: grade.studentId,
              },
            })) ??
            (await tx.studentExaminationAttempt.create({
              data: {
                schoolId: scope.schoolId,
                examinationId: component.examinationSubject.examinationId,
                examinationSubjectId: component.examinationSubjectId,
                studentId: grade.studentId,
                attemptNumber: 1,
                attemptKind: "REGULAR",
              },
            }));

          const createdEntry = await tx.marksEntry.create({
            data: {
              schoolId: scope.schoolId,
              examinationId: component.examinationSubject.examinationId,
              examinationSubjectId: component.examinationSubjectId,
              componentId: component.id,
              studentId: grade.studentId,
              studentEnrollmentId: grade.submission.studentEnrollmentId,
              attemptId: attempt.id,
              maxMarksSnapshot: component.maxMarks,
              obtainedMarks: convertedDecimal,
              enteredByEmployeeId: scope.employeeId ?? null,
              enteredByUserId: scope.actorId,
            },
          });
          await tx.assignmentGrade.update({
            where: { id_schoolId: { id: grade.id, schoolId: scope.schoolId } },
            data: { postedToExamEntryId: createdEntry.id },
          });
          transferredCount += 1;
        }
      }

      await recordLmsAudit(tx, scope, {
        action: "lms.internal_assessment.posted",
        entityType: "AssessmentComponent",
        entityId: component.id,
        metadata: { transferredCount, idempotencyKey: input.idempotencyKey },
      });
      return { transferredCount, componentId: component.id };
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function listAndCreateRubric(rawInput?: unknown) {
  if (!rawInput) {
    return runLmsTransaction(
      ["school.lms.view", "school.lms.assignments.grade"],
      async (tx, scope) =>
        tx.gradingRubric.findMany({
          where: { schoolId: scope.schoolId, isActive: true },
          include: { criteria: { orderBy: { displayOrder: "asc" } } },
          orderBy: { createdAt: "desc" },
        }),
      { allowTeacherAssignedScope: true },
    );
  }
  const input = rubricInputSchema.parse(rawInput);
  const check = validateRubricTotals(input);
  if (!check.valid) {
    throw new LmsServiceError(
      "Rubric criterion marks sum must equal total maximum marks.",
      400,
      "RUBRIC_SUM_MISMATCH",
    );
  }
  return runLmsTransaction(
    ["school.lms.assignments.create", "school.lms.assignments.grade"],
    async (tx, scope) => {
      const code = await nextTenantNumber(
        tx,
        { schoolId: scope.schoolId },
        { seriesKey: "LMS_RUB", prefix: "RUB", padding: 4 },
      );
      const rubric = await tx.gradingRubric.create({
        data: {
          schoolId: scope.schoolId,
          code,
          title: sanitizeLmsRichText(input.title).slice(0, 160),
          description: input.description
            ? sanitizeLmsRichText(input.description).slice(0, 400)
            : null,
          totalMaxMarks: input.totalMaxMarks,
        },
      });
      for (let i = 0; i < input.criteria.length; i += 1) {
        const c = input.criteria[i]!;
        await tx.rubricCriterion.create({
          data: {
            schoolId: scope.schoolId,
            rubricId: rubric.id,
            title: sanitizeLmsRichText(c.title).slice(0, 120),
            description: c.description ? sanitizeLmsRichText(c.description).slice(0, 400) : null,
            maxMarks: c.maxMarks,
            performanceLevels: c.levels as unknown as object,
            displayOrder: i + 1,
          },
        });
      }
      return rubric;
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function listAndCreateQuestionBank(rawInput?: unknown) {
  if (!rawInput) {
    return runLmsTransaction(
      ["school.lms.questions.manage", "school.lms.quizzes.create"],
      async (tx, scope) => {
        const canSeeKeys =
          scope.permissions.has("school.lms.questions.view_answers") || scope.hasSchoolWideAccess;
        const questions = await tx.question.findMany({
          where: { schoolId: scope.schoolId, isActive: true },
          include: {
            bank: { select: { id: true, title: true, subjectId: true } },
            versions: {
              orderBy: { versionNumber: "desc" },
              take: 1,
              include: { options: { orderBy: { displayOrder: "asc" } } },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 150,
        });

        return questions
          .filter((q) =>
            canTeacherViewBankQuestion({
              visibility: q.visibility,
              authorUserId: q.createdByUserId ?? "",
              actorUserId: scope.actorId,
              subjectId: q.bank.subjectId,
              actorDepartmentSubjectIds: [q.bank.subjectId],
              isAcademicAdmin: scope.hasSchoolWideAccess,
            }),
          )
          .map((q) => ({
            ...q,
            versions: q.versions.map((v) => ({
              ...v,
              correctAnswerJson: canSeeKeys ? v.correctAnswerJson : null,
              explanationText: canSeeKeys ? v.explanationText : null,
              options: v.options.map((o) => ({
                ...o,
                isCorrect: canSeeKeys ? o.isCorrect : false,
              })),
            })),
          }));
      },
      { allowTeacherAssignedScope: true },
    );
  }

  const input = createQuestionSchema.parse(rawInput);
  return runLmsTransaction(
    ["school.lms.questions.manage"],
    async (tx, scope) => {
      await assertTeacherAssignedToLmsScope(tx, scope, { subjectId: input.subjectId });
      const bank = await tx.questionBank.findFirst({
        where: { id: input.questionBankId, schoolId: scope.schoolId, subjectId: input.subjectId },
      });
      if (!bank) throw new LmsServiceError("Question bank not found.", 404, "BANK_NOT_FOUND");

      const question = await tx.question.create({
        data: {
          schoolId: scope.schoolId,
          bankId: bank.id,
          questionType: input.questionType,
          difficulty: input.difficulty,
          tags: input.tags,
          visibility: input.visibility,
          activeVersionNo: buildNextQuestionVersionNumber(0),
          createdByUserId: scope.actorId,
        },
      });
      const qv = await tx.questionVersion.create({
        data: {
          schoolId: scope.schoolId,
          questionId: question.id,
          versionNumber: 1,
          promptText: sanitizeLmsRichText(input.promptText),
          imageAltText: input.imageAltText ?? null,
          maxMarks: input.maxMarks,
          negativeMarks: input.negativeMarks,
          numericTolerance: input.numericTolerance ?? null,
          correctAnswerJson: {
            acceptedTextAnswers: input.acceptedTextAnswers,
            numericCorrectAnswer: input.numericCorrectAnswer ?? null,
            matchingPairs: input.matchingPairs ?? null,
          },
          explanationText: input.explanation ? sanitizeLmsRichText(input.explanation) : null,
          createdByUserId: scope.actorId,
        },
      });
      for (let i = 0; i < input.options.length; i += 1) {
        const opt = input.options[i]!;
        await tx.questionOption.create({
          data: {
            schoolId: scope.schoolId,
            questionVersionId: qv.id,
            optionCode: opt.key,
            optionText: sanitizeLmsRichText(opt.text),
            isCorrect: opt.isCorrect,
            displayOrder: i + 1,
          },
        });
      }
      await recordLmsAudit(tx, scope, {
        action: "lms.question.created",
        entityType: "Question",
        entityId: question.id,
      });
      return { question, version: qv };
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function listAndManageQuizzes(rawCreate?: unknown) {
  if (!rawCreate) {
    return runLmsTransaction(
      ["school.lms.view"],
      async (tx, scope) => {
        const onlyPublished =
          scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN";
        const teacherScopes =
          scope.accessMode === "TEACHER_ASSIGNED"
            ? await getTeacherAssignedScopesInTx(tx, scope)
            : null;
        if (teacherScopes && teacherScopes.length === 0) return [];

        return tx.quiz.findMany({
          where: {
            schoolId: scope.schoolId,
            ...(onlyPublished ? { status: "PUBLISHED" } : {}),
            ...(teacherScopes
              ? {
                  OR: teacherScopes.map((t) => ({
                    academicClassId: t.academicClassId,
                    subjectId: t.subjectId,
                  })),
                }
              : {}),
          },
          include: {
            subject: { select: { id: true, name: true, code: true } },
            academicClass: { select: { id: true, name: true } },
            ...(scope.selfStudentId
              ? {
                  attempts: {
                    where: { studentId: scope.selfStudentId },
                    include: { result: true },
                  },
                }
              : { _count: { select: { attempts: true } } }),
          },
          orderBy: [{ availableFrom: "desc" }],
          take: 100,
        });
      },
      {
        allowTeacherAssignedScope: true,
        allowSelfStudentAccess: true,
        allowLinkedGuardianAccess: true,
      },
    );
  }

  const input = createQuizSchema.parse(rawCreate);
  return runLmsTransaction(
    ["school.lms.quizzes.create"],
    async (tx, scope) => {
      const classroom = await tx.digitalClassroom.findFirst({
        where: { id: input.digitalClassroomId, schoolId: scope.schoolId },
      });
      if (!classroom) throw new LmsServiceError("Classroom not found.", 404, "CLASSROOM_NOT_FOUND");
      await requireUnlockedLmsSession(tx, scope.schoolId, input.academicSessionId);
      await assertTeacherAssignedToLmsScope(tx, scope, {
        academicSessionId: input.academicSessionId,
        academicClassId: classroom.academicClassId,
        subjectId: input.subjectId,
      });

      const versions = await tx.questionVersion.findMany({
        where: { schoolId: scope.schoolId, id: { in: input.questionVersionIds } },
      });
      if (versions.length === 0)
        throw new LmsServiceError("Select valid questions from bank.", 400, "QUESTIONS_REQUIRED");
      const totalMarks = versions.reduce((sum, v) => sum + Number(v.maxMarks), 0);
      const code = await nextTenantNumber(
        tx,
        { schoolId: scope.schoolId },
        { seriesKey: "LMS_QZ", prefix: "QZ", padding: 5 },
      );

      const quiz = await tx.quiz.create({
        data: {
          schoolId: scope.schoolId,
          branchId: classroom.branchId,
          academicSessionId: input.academicSessionId,
          classroomId: classroom.id,
          academicClassId: classroom.academicClassId,
          subjectId: input.subjectId,
          code,
          title: sanitizeLmsRichText(input.title).slice(0, 180),
          instructions: input.instructions ? sanitizeLmsRichText(input.instructions) : null,
          quizType: input.quizType,
          maxMarks: totalMarks,
          passingMarks: Number(((totalMarks * input.passPercentage) / 100).toFixed(2)),
          durationMinutes: input.durationMinutes,
          attemptLimit: input.maxAttempts,
          availableFrom: new Date(input.availableFromIso),
          availableUntil: new Date(input.availableUntilIso),
          randomizeQuestions: input.shuffleQuestions,
          randomizeOptions: input.shuffleOptions,
          releaseAnswersMode: input.feedbackReleasePolicy,
          negativeMarking: input.enableNegativeMarking,
          status: "DRAFT",
          createdByUserId: scope.actorId,
        },
      });
      const qv = await tx.quizVersion.create({
        data: { schoolId: scope.schoolId, quizId: quiz.id, versionNumber: 1, totalMarks },
      });
      for (let i = 0; i < versions.length; i += 1) {
        await tx.quizQuestion.create({
          data: {
            schoolId: scope.schoolId,
            quizVersionId: qv.id,
            questionVersionId: versions[i]!.id,
            displayOrder: i + 1,
          },
        });
      }
      await recordLmsAudit(tx, scope, {
        action: "lms.quiz.created",
        entityType: "Quiz",
        entityId: quiz.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return { quiz, version: qv };
    },
    { allowTeacherAssignedScope: true },
  );
}

/** Lists only published quizzes attached to a classroom matched to the
 * authenticated student's active enrollment. */
export async function listOwnStudentPortalQuizzes() {
  return runLmsTransaction(
    ["school.lms.view"],
    async (tx, scope) => {
      if (scope.accessMode !== "SELF_STUDENT" || !scope.selfStudentId) {
        throw new LmsServiceError("Student session required.", 403, "STUDENT_REQUIRED");
      }

      const enrollmentRows = await tx.studentEnrollment.findMany({
        where: {
          schoolId: scope.schoolId,
          studentId: scope.selfStudentId,
          status: "ACTIVE",
          ...(scope.activeAcademicSessionId
            ? { academicSessionId: scope.activeAcademicSessionId }
            : {}),
        },
        select: {
          id: true,
          branchId: true,
          academicSessionId: true,
          className: true,
          sectionName: true,
        },
        take: 20,
      });
      if (enrollmentRows.length === 0) return { quizzes: [] };

      const academicClasses = await tx.academicClass.findMany({
        where: {
          schoolId: scope.schoolId,
          branchId: { in: [...new Set(enrollmentRows.map((row) => row.branchId))] },
          academicSessionId: {
            in: [...new Set(enrollmentRows.map((row) => row.academicSessionId))],
          },
        },
        select: { id: true, branchId: true, academicSessionId: true, name: true },
        take: 200,
      });

      const mappedEnrollments = enrollmentRows.flatMap((enrollment) => {
        const matches = academicClasses.filter(
          (academicClass) =>
            academicClass.branchId === enrollment.branchId &&
            academicClass.academicSessionId === enrollment.academicSessionId &&
            academicClass.name === enrollment.className,
        );
        return matches.length === 1 ? [{ ...enrollment, academicClassId: matches[0]!.id }] : [];
      });
      if (mappedEnrollments.length === 0) return { quizzes: [] };

      const classroomRows = await tx.digitalClassroom.findMany({
        where: {
          schoolId: scope.schoolId,
          isActive: true,
          OR: mappedEnrollments.map((enrollment) => ({
            branchId: enrollment.branchId,
            academicSessionId: enrollment.academicSessionId,
            academicClassId: enrollment.academicClassId,
          })),
        },
        select: {
          id: true,
          branchId: true,
          academicSessionId: true,
          academicClassId: true,
          classSection: { select: { name: true } },
        },
        take: 200,
      });
      const eligibleClassrooms = classroomRows.filter((classroom) =>
        mappedEnrollments.some(
          (enrollment) =>
            classroom.branchId === enrollment.branchId &&
            classroom.academicSessionId === enrollment.academicSessionId &&
            classroom.academicClassId === enrollment.academicClassId &&
            (!classroom.classSection || classroom.classSection.name === enrollment.sectionName),
        ),
      );
      if (eligibleClassrooms.length === 0) return { quizzes: [] };

      const quizRows = await tx.quiz.findMany({
        where: {
          schoolId: scope.schoolId,
          status: "PUBLISHED",
          classroomId: { in: eligibleClassrooms.map((classroom) => classroom.id) },
        },
        include: {
          subject: { select: { id: true, name: true, code: true } },
          academicClass: { select: { id: true, name: true } },
          attempts: {
            where: { studentId: scope.selfStudentId },
            include: { result: true },
            orderBy: { attemptNumber: "desc" },
          },
        },
        orderBy: [{ availableFrom: "desc" }, { createdAt: "desc" }],
        take: 100,
      });

      const courseIds = [
        ...new Set(quizRows.flatMap((quiz) => (quiz.courseId ? [quiz.courseId] : []))),
      ];
      const activeCourseEnrollments =
        courseIds.length > 0
          ? await tx.courseEnrollment.findMany({
              where: {
                schoolId: scope.schoolId,
                studentId: scope.selfStudentId,
                courseId: { in: courseIds },
                status: "ACTIVE",
              },
              select: { courseId: true },
            })
          : [];
      const enrolledCourseIds = new Set(activeCourseEnrollments.map((row) => row.courseId));
      const eligibleClassroomIds = new Set(eligibleClassrooms.map((classroom) => classroom.id));

      return {
        quizzes: quizRows
          .filter(
            (quiz) =>
              quiz.classroomId !== null &&
              eligibleClassroomIds.has(quiz.classroomId) &&
              (!quiz.courseId || enrolledCourseIds.has(quiz.courseId)),
          )
          .map((quiz) => ({
            id: quiz.id,
            title: quiz.title,
            instructions: quiz.instructions,
            quizType: quiz.quizType,
            status: quiz.status,
            maxMarks: Number(quiz.maxMarks),
            durationMinutes: quiz.durationMinutes,
            attemptLimit: quiz.attemptLimit,
            availableFrom: quiz.availableFrom?.toISOString() ?? null,
            availableUntil: quiz.availableUntil?.toISOString() ?? null,
            subject: quiz.subject,
            academicClass: quiz.academicClass,
            attempts: quiz.attempts.map((attempt) => ({
              id: attempt.id,
              attemptNumber: attempt.attemptNumber,
              status: attempt.status,
              startedAt: attempt.startedAt.toISOString(),
              deadlineAt: attempt.deadlineAt.toISOString(),
              submittedAt: attempt.submittedAt?.toISOString() ?? null,
              resultPublished: attempt.result?.resultPublished ?? false,
            })),
          })),
      };
    },
    {
      allowSelfStudentAccess: true,
      forcePersonalAccess: "STUDENT",
      requireFeatureKey: "lms",
    },
  );
}

export async function publishQuiz(quizId: string) {
  return runLmsTransaction(
    ["school.lms.quizzes.publish"],
    async (tx, scope) => {
      const quiz = await tx.quiz.findFirst({ where: { id: quizId, schoolId: scope.schoolId } });
      if (!quiz) throw new LmsServiceError("Quiz not found.", 404, "NOT_FOUND");
      const version = await tx.quizVersion.findFirst({
        where: { schoolId: scope.schoolId, quizId: quiz.id },
        orderBy: { versionNumber: "desc" },
      });
      if (!version) throw new LmsServiceError("Quiz version missing.", 400, "VERSION_MISSING");
      const updated = await tx.quiz.update({
        where: { id_schoolId: { id: quiz.id, schoolId: scope.schoolId } },
        data: { status: "PUBLISHED", publishedVersionId: version.id },
      });
      await recordLmsAudit(tx, scope, {
        action: "lms.quiz.published",
        entityType: "Quiz",
        entityId: updated.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return updated;
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function startOrResumeStudentQuizAttempt(quizId: string) {
  return runLmsTransaction(
    ["school.lms.quizzes.attempt"],
    async (tx, scope) => {
      if (!scope.selfStudentId)
        throw new LmsServiceError("Student session required.", 403, "STUDENT_REQUIRED");
      const quiz = await tx.quiz.findFirst({ where: { id: quizId, schoolId: scope.schoolId } });
      if (!quiz || quiz.status !== "PUBLISHED" || !quiz.publishedVersionId) {
        throw new LmsServiceError("Published quiz unavailable.", 404, "QUIZ_UNAVAILABLE");
      }
      const now = new Date();
      if (quiz.availableFrom && now < quiz.availableFrom) {
        throw new LmsServiceError(
          "Quiz availability window has not started.",
          403,
          "QUIZ_NOT_STARTED",
        );
      }
      if (quiz.availableUntil && now > quiz.availableUntil) {
        throw new LmsServiceError(
          "Quiz availability window has closed.",
          403,
          "QUIZ_WINDOW_CLOSED",
        );
      }

      if (!quiz.classroomId) {
        throw new LmsServiceError("Quiz classroom is unavailable.", 404, "CLASSROOM_UNAVAILABLE");
      }
      const [classroom, academicClass] = await Promise.all([
        tx.digitalClassroom.findFirst({
          where: {
            id: quiz.classroomId,
            schoolId: scope.schoolId,
            branchId: quiz.branchId,
            academicSessionId: quiz.academicSessionId,
            academicClassId: quiz.academicClassId,
            isActive: true,
          },
          select: { classSection: { select: { name: true } } },
        }),
        tx.academicClass.findFirst({
          where: {
            id: quiz.academicClassId,
            schoolId: scope.schoolId,
            branchId: quiz.branchId,
            academicSessionId: quiz.academicSessionId,
          },
          select: { name: true },
        }),
      ]);
      if (!classroom || !academicClass) {
        throw new LmsServiceError("Quiz classroom is unavailable.", 404, "CLASSROOM_UNAVAILABLE");
      }
      const enrollment = await tx.studentEnrollment.findFirst({
        where: {
          schoolId: scope.schoolId,
          studentId: scope.selfStudentId,
          branchId: quiz.branchId,
          academicSessionId: quiz.academicSessionId,
          className: academicClass.name,
          ...(classroom.classSection ? { sectionName: classroom.classSection.name } : {}),
          status: "ACTIVE",
        },
        select: { id: true },
      });
      if (!enrollment) {
        throw new LmsServiceError(
          "An active enrollment in this quiz class is required.",
          403,
          "ENROLLMENT_REQUIRED",
        );
      }
      if (quiz.courseId) {
        const courseEnrollment = await tx.courseEnrollment.findFirst({
          where: {
            schoolId: scope.schoolId,
            studentId: scope.selfStudentId,
            studentEnrollmentId: enrollment.id,
            courseId: quiz.courseId,
            status: "ACTIVE",
          },
          select: { id: true },
        });
        if (!courseEnrollment) {
          throw new LmsServiceError(
            "Active course enrollment is required for this quiz.",
            403,
            "COURSE_ENROLLMENT_REQUIRED",
          );
        }
      }

      // Check existing IN_PROGRESS attempt (never resets startedAt/deadlineAt on reload!)
      let attempt = await tx.quizAttempt.findFirst({
        where: {
          schoolId: scope.schoolId,
          quizId: quiz.id,
          studentId: scope.selfStudentId,
          status: "IN_PROGRESS",
        },
        include: {
          questions: {
            orderBy: { displayOrder: "asc" },
            include: {
              questionVersion: {
                include: { question: true, options: { orderBy: { displayOrder: "asc" } } },
              },
              answer: true,
            },
          },
        },
      });

      if (!attempt) {
        const priorAttempts = await tx.quizAttempt.count({
          where: { schoolId: scope.schoolId, quizId: quiz.id, studentId: scope.selfStudentId },
        });
        if (priorAttempts >= quiz.attemptLimit) {
          throw new LmsServiceError(
            "Maximum permitted quiz attempts reached.",
            409,
            "ATTEMPT_LIMIT_REACHED",
          );
        }
        const deadlineAt = computeQuizAttemptDeadline({
          startedAt: now,
          durationMinutes: quiz.durationMinutes,
          extraTimeSeconds: 0,
          quizAvailableUntil: quiz.availableUntil ?? new Date(now.getTime() + 86_400_000),
        });

        const quizQuestions = await tx.quizQuestion.findMany({
          where: { schoolId: scope.schoolId, quizVersionId: quiz.publishedVersionId },
          orderBy: { displayOrder: "asc" },
          include: {
            questionVersion: { include: { options: { orderBy: { displayOrder: "asc" } } } },
          },
        });

        const orderedQuestions = quiz.randomizeQuestions
          ? deterministicShuffle(
              quizQuestions,
              `${quiz.id}:${scope.selfStudentId}:${priorAttempts + 1}`,
            )
          : quizQuestions;

        const createdAttempt = await tx.quizAttempt.create({
          data: {
            schoolId: scope.schoolId,
            quizId: quiz.id,
            quizVersionId: quiz.publishedVersionId,
            studentId: scope.selfStudentId,
            studentEnrollmentId: enrollment.id,
            attemptNumber: priorAttempts + 1,
            startedAt: now,
            deadlineAt,
          },
        });

        for (let i = 0; i < orderedQuestions.length; i += 1) {
          const qq = orderedQuestions[i]!;
          const optionIds = qq.questionVersion.options.map((o) => o.id);
          const orderedOptionIds = quiz.randomizeOptions
            ? deterministicShuffle(optionIds, `${createdAttempt.id}:${qq.questionVersionId}`)
            : optionIds;

          await tx.quizAttemptQuestion.create({
            data: {
              schoolId: scope.schoolId,
              attemptId: createdAttempt.id,
              questionVersionId: qq.questionVersionId,
              displayOrder: i + 1,
              optionOrderJson: orderedOptionIds,
              maxMarks: qq.marksOverride ?? qq.questionVersion.maxMarks,
            },
          });
        }

        attempt = await tx.quizAttempt.findFirstOrThrow({
          where: { id: createdAttempt.id, schoolId: scope.schoolId },
          include: {
            questions: {
              orderBy: { displayOrder: "asc" },
              include: {
                questionVersion: {
                  include: { question: true, options: { orderBy: { displayOrder: "asc" } } },
                },
                answer: true,
              },
            },
          },
        });
      }

      // CRITICAL: Strip all answer keys & explanations before sending over the network!
      const safeQuestions = stripQuizAnswerKeys(
        attempt.questions.map((aq) => {
          const optOrder = Array.isArray(aq.optionOrderJson)
            ? (aq.optionOrderJson as string[])
            : [];
          const optMap = new Map(aq.questionVersion.options.map((o) => [o.id, o]));
          const orderedOpts =
            optOrder.length > 0
              ? optOrder
                  .map((id) => optMap.get(id))
                  .filter((o): o is NonNullable<typeof o> => Boolean(o))
              : aq.questionVersion.options;
          return {
            attemptQuestionId: aq.id,
            questionVersionId: aq.questionVersionId,
            questionType: aq.questionVersion.question.questionType,
            promptText: aq.questionVersion.promptText,
            imageAltText: aq.questionVersion.imageAltText,
            marksHundredths: toHundredths(Number(aq.maxMarks)),
            displayOrder: aq.displayOrder,
            options: orderedOpts.map((o) => ({ id: o.id, optionText: o.optionText })),
          };
        }),
      );

      return {
        attemptId: attempt.id,
        quizTitle: quiz.title,
        startedAtIso: attempt.startedAt.toISOString(),
        deadlineAtIso: attempt.deadlineAt.toISOString(),
        serverNowIso: now.toISOString(),
        questions: safeQuestions,
        savedAnswers: attempt.questions.map((aq) => ({
          attemptQuestionId: aq.id,
          answerPayloadJson: aq.answer?.answerPayloadJson ?? null,
          savedAtIso: aq.answer?.savedAt.toISOString() ?? null,
        })),
      };
    },
    { allowSelfStudentAccess: true, forcePersonalAccess: "STUDENT" },
  );
}

export async function autosaveQuizAttemptAnswer(attemptId: string, rawInput: unknown) {
  const input = quizAutosaveSchema.parse(rawInput);
  return runLmsTransaction(
    ["school.lms.quizzes.attempt"],
    async (tx, scope) => {
      const attempt = await tx.quizAttempt.findFirst({
        where: { id: attemptId, schoolId: scope.schoolId },
      });
      if (!attempt || attempt.studentId !== scope.selfStudentId)
        throw new LmsServiceError("Quiz attempt not found.", 404, "NOT_FOUND");
      if (attempt.status !== "IN_PROGRESS")
        throw new LmsServiceError("Quiz attempt is already finalized.", 409, "ATTEMPT_FINALIZED");

      const now = new Date();
      if (isQuizDeadlineExpired({ now, deadlineAt: attempt.deadlineAt })) {
        throw new LmsServiceError(
          "Server-authoritative quiz deadline has expired.",
          409,
          "DEADLINE_EXPIRED",
        );
      }

      const attemptQuestion = await tx.quizAttemptQuestion.findFirst({
        where: {
          id: input.attemptQuestionId,
          schoolId: scope.schoolId,
          attemptId: attempt.id,
        },
        select: { id: true },
      });
      if (!attemptQuestion) {
        throw new LmsServiceError(
          "Quiz question is not part of this attempt.",
          404,
          "QUESTION_NOT_FOUND",
        );
      }

      const saved = await tx.quizAnswer.upsert({
        where: {
          schoolId_attemptQuestionId: {
            schoolId: scope.schoolId,
            attemptQuestionId: input.attemptQuestionId,
          },
        },
        create: {
          schoolId: scope.schoolId,
          attemptId: attempt.id,
          attemptQuestionId: input.attemptQuestionId,
          answerPayloadJson: {
            selectedOptionIds: input.selectedOptionIds,
            textResponse: input.textResponse ?? null,
            numericResponse: input.numericResponse ?? null,
          },
          savedAt: now,
        },
        update: {
          answerPayloadJson: {
            selectedOptionIds: input.selectedOptionIds,
            textResponse: input.textResponse ?? null,
            numericResponse: input.numericResponse ?? null,
          },
          savedAt: now,
        },
      });
      await tx.quizAttempt.update({
        where: { id_schoolId: { id: attempt.id, schoolId: scope.schoolId } },
        data: { lastSavedAt: now },
      });
      return {
        attemptQuestionId: saved.attemptQuestionId,
        savedAtIso: saved.savedAt.toISOString(),
      };
    },
    { allowSelfStudentAccess: true, forcePersonalAccess: "STUDENT" },
  );
}

export async function submitAndGradeQuizAttempt(attemptId: string) {
  return runLmsTransaction(
    ["school.lms.quizzes.attempt"],
    async (tx, scope) => {
      const attempt = await tx.quizAttempt.findFirst({
        where: { id: attemptId, schoolId: scope.schoolId },
        include: {
          quiz: true,
          questions: {
            include: {
              questionVersion: { include: { question: true, options: true } },
              answer: true,
            },
          },
          result: true,
        },
      });
      if (!attempt || attempt.studentId !== scope.selfStudentId)
        throw new LmsServiceError("Quiz attempt not found.", 404, "NOT_FOUND");
      if (attempt.result) {
        return {
          attemptId: attempt.id,
          status: attempt.status,
          resultPublished: attempt.result.resultPublished,
        };
      }

      const now = new Date();
      const expired = isQuizDeadlineExpired({ now, deadlineAt: attempt.deadlineAt });
      let objectiveHundredths = 0;
      let pendingManual = false;
      let maxHundredths = 0;

      for (const aq of attempt.questions) {
        const qv = aq.questionVersion;
        const maxH = toHundredths(Number(aq.maxMarks));
        maxHundredths += maxH;
        const payload = (aq.answer?.answerPayloadJson ?? {}) as {
          selectedOptionIds?: string[];
          textResponse?: string | null;
          numericResponse?: number | null;
        };
        const correctJson = (qv.correctAnswerJson ?? {}) as {
          acceptedTextAnswers?: string[];
          numericCorrectAnswer?: number | null;
          matchingPairs?: Record<string, string> | null;
        };

        const evalRes = gradeQuizObjectiveQuestion({
          question: {
            questionVersionId: qv.id,
            questionType: qv.question.questionType,
            promptText: qv.promptText,
            marksHundredths: maxH,
            negativeMarksHundredths: toHundredths(Number(qv.negativeMarks)),
            numericToleranceHundredths: qv.numericTolerance
              ? toHundredths(Number(qv.numericTolerance))
              : 0,
            correctOptionIds: qv.options.filter((o) => o.isCorrect).map((o) => o.id),
            acceptedTextAnswers: correctJson.acceptedTextAnswers ?? [],
            numericAnswerHundredths:
              correctJson.numericCorrectAnswer !== null &&
              correctJson.numericCorrectAnswer !== undefined
                ? toHundredths(correctJson.numericCorrectAnswer)
                : null,
            matchingPairs: correctJson.matchingPairs ?? null,
          },
          selectedOptionIds: payload.selectedOptionIds ?? [],
          textResponse: payload.textResponse,
          numericResponse: payload.numericResponse,
          allowPartialCredit: qv.partialCredit,
          enableNegativeMarking: attempt.quiz.negativeMarking,
        });

        if (evalRes.requiresManualReview) {
          pendingManual = true;
        } else {
          objectiveHundredths += evalRes.awardedMarksHundredths;
          if (aq.answer) {
            await tx.quizAnswer.update({
              where: { id_schoolId: { id: aq.answer.id, schoolId: scope.schoolId } },
              data: {
                isAutoGraded: true,
                awardedMarks: fromHundredths(evalRes.awardedMarksHundredths),
                gradedAt: now,
              },
            });
          }
        }
      }

      const finalTotalH = Math.max(0, objectiveHundredths);
      const percentage =
        maxHundredths > 0 ? Number(((finalTotalH / maxHundredths) * 100).toFixed(2)) : 0;
      const passed =
        !pendingManual && fromHundredths(finalTotalH) >= Number(attempt.quiz.passingMarks);

      await tx.quizAttempt.update({
        where: { id_schoolId: { id: attempt.id, schoolId: scope.schoolId } },
        data: {
          status: expired ? "TIME_EXPIRED" : pendingManual ? "SUBMITTED" : "GRADED",
          submittedAt: now,
        },
      });

      const publishImmediate =
        !pendingManual &&
        (attempt.quiz.releaseAnswersMode === "IMMEDIATE_PRACTICE" ||
          attempt.quiz.releaseAnswersMode === "AFTER_SUBMISSION");
      const result = await tx.quizResult.create({
        data: {
          schoolId: scope.schoolId,
          attemptId: attempt.id,
          studentId: attempt.studentId,
          objectiveMarks: fromHundredths(finalTotalH),
          subjectiveMarks: 0,
          totalMarks: fromHundredths(finalTotalH),
          maxMarks: fromHundredths(maxHundredths),
          percentage,
          passed,
          pendingManualReview: pendingManual,
          resultPublished: publishImmediate,
        },
      });
      await recordLmsAudit(tx, scope, {
        action: "lms.quiz.submitted",
        entityType: "QuizAttempt",
        entityId: attempt.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return {
        attemptId: attempt.id,
        status: expired ? "TIME_EXPIRED" : pendingManual ? "SUBMITTED" : "GRADED",
        resultPublished: result.resultPublished,
      };
    },
    { allowSelfStudentAccess: true, forcePersonalAccess: "STUDENT" },
  );
}

export async function getQuizResultWithReleaseGuard(attemptId: string, ownStudentOnly = false) {
  return runLmsTransaction(
    ["school.lms.quizzes.attempt", "school.lms.progress.view", "school.lms.view"],
    async (tx, scope) => {
      const attempt = await tx.quizAttempt.findFirst({
        where: { id: attemptId, schoolId: scope.schoolId },
        include: {
          quiz: true,
          result: true,
          questions: {
            orderBy: { displayOrder: "asc" },
            include: { questionVersion: { include: { options: true } }, answer: true },
          },
        },
      });
      if (!attempt) throw new LmsServiceError("Quiz attempt not found.", 404, "NOT_FOUND");
      if (scope.accessMode === "SELF_STUDENT" && attempt.studentId !== scope.selfStudentId) {
        throw new LmsServiceError(
          "Students may access only their own quiz results.",
          403,
          "FORBIDDEN",
        );
      }
      if (
        scope.accessMode === "LINKED_GUARDIAN" &&
        !scope.linkedStudentIds.includes(attempt.studentId)
      ) {
        throw new LmsServiceError("Forbidden.", 403, "FORBIDDEN");
      }
      if (scope.accessMode === "TEACHER_ASSIGNED") {
        await assertTeacherAssignedToLmsScope(tx, scope, {
          academicSessionId: attempt.quiz.academicSessionId,
          academicClassId: attempt.quiz.academicClassId,
          subjectId: attempt.quiz.subjectId,
        });
      }

      const isResultPublished = Boolean(attempt.result?.resultPublished);
      const policy =
        attempt.quiz.releaseAnswersMode === "IMMEDIATE_PRACTICE"
          ? "IMMEDIATE_PRACTICE"
          : attempt.quiz.releaseAnswersMode === "AFTER_SUBMISSION"
            ? "AFTER_SUBMISSION"
            : "AFTER_TEACHER_PUBLISH";
      const revealAnswers = canRevealQuizAnswers({
        quizType: attempt.quiz.quizType,
        feedbackReleasePolicy: policy,
        attemptStatus: attempt.status,
        isResultPublished,
      });

      return {
        attemptId: attempt.id,
        status: attempt.status,
        result: attempt.result?.resultPublished ? attempt.result : null,
        answersRevealed: revealAnswers,
        breakdown: attempt.questions.map((aq) => ({
          attemptQuestionId: aq.id,
          promptText: aq.questionVersion.promptText,
          awardedMarks: isResultPublished ? (aq.answer?.awardedMarks ?? null) : null,
          teacherComment: isResultPublished ? (aq.answer?.teacherComment ?? null) : null,
          explanationText: revealAnswers ? aq.questionVersion.explanationText : null,
          correctOptionIds: revealAnswers
            ? aq.questionVersion.options.filter((o) => o.isCorrect).map((o) => o.id)
            : null,
        })),
      };
    },
    {
      allowTeacherAssignedScope: true,
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
      ...(ownStudentOnly ? { forcePersonalAccess: "STUDENT" as const } : {}),
    },
  );
}

export async function getOwnStudentQuizResultWithReleaseGuard(attemptId: string) {
  return getQuizResultWithReleaseGuard(attemptId, true);
}
