import "server-only";
import { summarizeAssignmentCohortMetrics } from "@arclivo/lms/analytics";
import { canPostInDiscussionThread, sanitizeDiscussionContent } from "@arclivo/lms/discussions";
import { calculateStudentLessonCompletion } from "@arclivo/lms/progress";
import { buildLmsTabulationCsv } from "@arclivo/lms/reports";
import { discussionModerationSchema, discussionPostSchema } from "@arclivo/lms/schemas";
import { z } from "zod";
import {
  LmsServiceError,
  recordLmsAudit,
  requireUnlockedLmsSession,
  runLmsTransaction,
  saveLmsPrivateFile,
} from "./lms-auth";

const calendarInputSchema = z
  .object({
    academicSessionId: z.string().uuid(),
    digitalClassroomId: z.string().uuid().nullable().optional(),
    entryKind: z.enum(["HOMEWORK_DUE", "ASSIGNMENT_DUE", "QUIZ_WINDOW", "LESSON_PLAN", "LIVE_SESSION"]),
    title: z.string().trim().min(2).max(180),
    startsAtIso: z.string().datetime(),
    endsAtIso: z.string().datetime(),
  })
  .strict();

export async function getLmsOverviewSummary() {
  return runLmsTransaction(
    ["school.lms.view", "homework.view", "study_materials.view"],
    async (tx, scope) => {
      const onlyPublished = scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN";
      const [
        classroomsCount,
        coursesCount,
        publishedLessonsCount,
        materialsCount,
        assignmentsCount,
        quizzesCount,
        pendingGradingCount,
        storageAgg,
      ] = await Promise.all([
        tx.digitalClassroom.count({ where: { schoolId: scope.schoolId, isActive: true } }),
        tx.learningCourse.count({
          where: { schoolId: scope.schoolId, ...(onlyPublished ? { status: "PUBLISHED" } : {}) },
        }),
        tx.digitalLesson.count({ where: { schoolId: scope.schoolId, status: "PUBLISHED" } }),
        tx.learningMaterial.count({
          where: { schoolId: scope.schoolId, ...(onlyPublished ? { status: "PUBLISHED" } : {}) },
        }),
        tx.assignment.count({
          where: { schoolId: scope.schoolId, ...(onlyPublished ? { status: "PUBLISHED" } : {}) },
        }),
        tx.quiz.count({
          where: { schoolId: scope.schoolId, ...(onlyPublished ? { status: "PUBLISHED" } : {}) },
        }),
        scope.accessMode === "SELF_STUDENT" && scope.selfStudentId
          ? tx.assignmentSubmission.count({
              where: { schoolId: scope.schoolId, studentId: scope.selfStudentId, status: { in: ["SUBMITTED", "SUBMITTED_LATE", "UNDER_REVIEW"] } },
            })
          : tx.assignmentSubmission.count({
              where: { schoolId: scope.schoolId, status: { in: ["SUBMITTED", "SUBMITTED_LATE", "RESUBMITTED", "UNDER_REVIEW"] } },
            }),
        tx.fileAsset.aggregate({
          where: { schoolId: scope.schoolId, category: "LMS", lifecycleStatus: "ACTIVE" },
          _sum: { sizeBytes: true },
        }),
      ]);

      return {
        accessMode: scope.accessMode,
        classroomsCount,
        coursesCount,
        publishedLessonsCount,
        materialsCount,
        assignmentsCount,
        quizzesCount,
        pendingGradingCount,
        lmsStorageUsedBytes: Number(storageAgg._sum.sizeBytes ?? 0n),
      };
    },
    { allowTeacherAssignedScope: true, allowSelfStudentAccess: true, allowLinkedGuardianAccess: true },
  );
}

export async function listDiscussionThreads(classroomId?: string) {
  return runLmsTransaction(
    ["school.lms.view", "school.lms.discussions.participate"],
    async (tx, scope) => {
      const isModerator = scope.permissions.has("school.lms.discussions.moderate") || scope.hasSchoolWideAccess;
      return tx.learningDiscussion.findMany({
        where: { schoolId: scope.schoolId, ...(classroomId ? { classroomId } : {}) },
        include: {
          messages: {
            where: isModerator ? undefined : { isHidden: false },
            orderBy: { createdAt: "asc" },
            take: 50,
          },
          moderationEvents: { orderBy: { createdAt: "desc" }, take: 5 },
        },
        orderBy: [{ updatedAt: "desc" }],
        take: 60,
      });
    },
    { allowTeacherAssignedScope: true, allowSelfStudentAccess: true, allowLinkedGuardianAccess: true },
  );
}

export async function createDiscussionThreadOrReply(
  rawInput: unknown,
  replyToDiscussionId?: string,
) {
  return runLmsTransaction(
    ["school.lms.discussions.participate"],
    async (tx, scope) => {
      if (scope.accessMode === "LINKED_GUARDIAN") {
        throw new LmsServiceError("Classroom discussions are restricted to enrolled students and assigned teachers.", 403, "FORBIDDEN");
      }
      const isModerator =
        scope.permissions.has("school.lms.discussions.moderate") || scope.hasSchoolWideAccess || scope.accessMode === "TEACHER_ASSIGNED";
      const branchId = scope.activeBranchId ?? scope.authorizedBranchIds[0] ?? (await tx.branch.findFirstOrThrow({ where: { schoolId: scope.schoolId }, select: { id: true } })).id;

      if (replyToDiscussionId) {
        const body = z.object({ messageBody: z.string().trim().min(1).max(5000) }).strict().parse(rawInput);
        const thread = await tx.learningDiscussion.findFirst({ where: { id: replyToDiscussionId, schoolId: scope.schoolId } });
        if (!thread) throw new LmsServiceError("Discussion thread not found.", 404, "NOT_FOUND");
        const check = canPostInDiscussionThread({
          isLocked: thread.isLocked,
          isParticipantEnrolledOrAssigned: true,
          isModerator,
        });
        if (!check.allowed) throw new LmsServiceError(check.reason ?? "Cannot post in locked thread.", 403, "THREAD_LOCKED");

        const msg = await tx.discussionMessage.create({
          data: {
            schoolId: scope.schoolId,
            discussionId: thread.id,
            authorUserId: scope.actorId,
            authorRoleHint: scope.accessMode === "SELF_STUDENT" ? "STUDENT" : "TEACHER",
            messageBody: sanitizeDiscussionContent(body.messageBody),
          },
        });
        await tx.learningDiscussion.update({
          where: { id_schoolId: { id: thread.id, schoolId: scope.schoolId } },
          data: { updatedAt: new Date() },
        });
        return msg;
      }

      const input = discussionPostSchema.parse(rawInput);
      const created = await tx.learningDiscussion.create({
        data: {
          schoolId: scope.schoolId,
          branchId,
          classroomId: input.digitalClassroomId,
          lessonId: input.lessonId ?? null,
          title: sanitizeDiscussionContent(input.title).slice(0, 180),
          createdByUserId: scope.actorId,
          isAnnouncement: isModerator ? input.isAnnouncement : false,
        },
      });
      await tx.discussionMessage.create({
        data: {
          schoolId: scope.schoolId,
          discussionId: created.id,
          authorUserId: scope.actorId,
          authorRoleHint: scope.accessMode === "SELF_STUDENT" ? "STUDENT" : "TEACHER",
          messageBody: sanitizeDiscussionContent(input.messageBody),
        },
      });
      await recordLmsAudit(tx, scope, { action: "lms.discussion.created", entityType: "LearningDiscussion", entityId: created.id });
      return created;
    },
    { allowTeacherAssignedScope: true, allowSelfStudentAccess: true },
  );
}

export async function moderateDiscussion(
  discussionId: string,
  rawInput: unknown,
  messageId?: string,
) {
  const input = discussionModerationSchema.parse(rawInput);
  return runLmsTransaction(
    ["school.lms.discussions.moderate"],
    async (tx, scope) => {
      const thread = await tx.learningDiscussion.findFirst({ where: { id: discussionId, schoolId: scope.schoolId } });
      if (!thread) throw new LmsServiceError("Discussion thread not found.", 404, "NOT_FOUND");

      if (messageId && (input.action === "HIDDEN" || input.action === "RESTORED")) {
        await tx.discussionMessage.update({
          where: { id_schoolId: { id: messageId, schoolId: scope.schoolId } },
          data: {
            isHidden: input.action !== "RESTORED",
            hiddenReason: input.action !== "RESTORED" ? sanitizeDiscussionContent(input.reason).slice(0, 300) : null,
          },
        });
      }
      if (input.action === "LOCKED" || input.action === "UNLOCKED") {
        await tx.learningDiscussion.update({
          where: { id_schoolId: { id: thread.id, schoolId: scope.schoolId } },
          data: { isLocked: input.action === "LOCKED" },
        });
      }

      const ev = await tx.discussionModerationEvent.create({
        data: {
          schoolId: scope.schoolId,
          discussionId: thread.id,
          messageId: messageId ?? null,
          action: input.action,
          reason: sanitizeDiscussionContent(input.reason).slice(0, 400),
          actorUserId: scope.actorId,
        },
      });
      await recordLmsAudit(tx, scope, {
        action: `lms.discussion.${input.action.toLowerCase()}`,
        entityType: "DiscussionModerationEvent",
        entityId: ev.id,
      });
      return ev;
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function listOrAddLearningCalendar(rawCreate?: unknown) {
  if (rawCreate) {
    const input = calendarInputSchema.parse(rawCreate);
    return runLmsTransaction(
      ["school.lms.lesson_plans.manage", "school.lms.homework.create"],
      async (tx, scope) => {
        const branchId = scope.activeBranchId ?? scope.authorizedBranchIds[0] ?? (await tx.branch.findFirstOrThrow({ where: { schoolId: scope.schoolId }, select: { id: true } })).id;
        await requireUnlockedLmsSession(tx, scope.schoolId, input.academicSessionId);
        return tx.learningCalendarEntry.create({
          data: {
            schoolId: scope.schoolId,
            branchId,
            academicSessionId: input.academicSessionId,
            classroomId: input.digitalClassroomId ?? null,
            entryKind: input.entryKind,
            title: sanitizeDiscussionContent(input.title).slice(0, 180),
            startsAt: new Date(input.startsAtIso),
            endsAt: new Date(input.endsAtIso),
          },
        });
      },
      { allowTeacherAssignedScope: true },
    );
  }

  return runLmsTransaction(
    ["school.lms.view", "homework.view"],
    async (tx, scope) => {
      return tx.learningCalendarEntry.findMany({
        where: { schoolId: scope.schoolId },
        orderBy: [{ startsAt: "asc" }],
        take: 100,
      });
    },
    { allowTeacherAssignedScope: true, allowSelfStudentAccess: true, allowLinkedGuardianAccess: true },
  );
}

export async function getLmsAnalyticsAndProgress(targetStudentId?: string) {
  return runLmsTransaction(
    ["school.lms.progress.view", "school.lms.reports.view"],
    async (tx, scope) => {
      const studentFilter =
        scope.accessMode === "SELF_STUDENT"
          ? scope.selfStudentId
          : scope.accessMode === "LINKED_GUARDIAN"
            ? targetStudentId && scope.linkedStudentIds.includes(targetStudentId)
              ? targetStudentId
              : scope.linkedStudentIds[0]
            : targetStudentId;

      const [publishedLessonsCount, lessonProgressRows, assignmentCount, submissions, syllabusProgressRows] =
        await Promise.all([
          tx.digitalLesson.count({ where: { schoolId: scope.schoolId, status: "PUBLISHED" } }),
          tx.studentLessonProgress.findMany({
            where: { schoolId: scope.schoolId, ...(studentFilter ? { studentId: studentFilter } : {}) },
          }),
          tx.assignment.count({ where: { schoolId: scope.schoolId, status: "PUBLISHED" } }),
          tx.assignmentSubmission.findMany({
            where: { schoolId: scope.schoolId, ...(studentFilter ? { studentId: studentFilter } : {}) },
          }),
          tx.syllabusProgress.findMany({ where: { schoolId: scope.schoolId } }),
        ]);

      const openedIds = lessonProgressRows.filter((p) => p.firstOpenedAt !== null).map((p) => p.lessonId);
      const completedIds = lessonProgressRows.filter((p) => p.explicitCompleted).map((p) => p.lessonId);
      const studentCompletion = calculateStudentLessonCompletion({
        openedLessonIds: openedIds,
        explicitlyCompletedLessonIds: completedIds,
        totalPublishedLessonsCount: publishedLessonsCount,
      });

      const cohort = summarizeAssignmentCohortMetrics({
        totalEligibleStudents: Math.max(submissions.length, assignmentCount > 0 ? submissions.length : 0),
        submittedCount: submissions.filter((s) => s.status !== "NOT_STARTED" && s.status !== "DRAFT").length,
        pendingGradingCount: submissions.filter((s) => ["SUBMITTED", "SUBMITTED_LATE", "RESUBMITTED", "UNDER_REVIEW"].includes(s.status)).length,
        gradedCount: submissions.filter((s) => s.status === "GRADED").length,
        lowEngagementStudentCount: lessonProgressRows.filter((p) => !p.explicitCompleted).length,
      });

      return {
        studentCompletion,
        cohort,
        syllabusChaptersTracked: syllabusProgressRows.length,
        assignmentCount,
      };
    },
    { allowTeacherAssignedScope: true, allowSelfStudentAccess: true, allowLinkedGuardianAccess: true },
  );
}

export async function exportLmsTabulationCsvReport() {
  return runLmsTransaction(
    ["school.lms.reports.export", "school.lms.reports.view"],
    async (tx, scope) => {
      const grades = await tx.assignmentGrade.findMany({
        where: { schoolId: scope.schoolId },
        include: {
          assignment: { select: { title: true, assignmentType: true, maxMarks: true } },
          submission: { select: { status: true, isLate: true, submittedAt: true } },
        },
        take: 500,
      });
      const csv = buildLmsTabulationCsv(
        ["Assignment", "Type", "StudentId", "Status", "Late", "ObtainedMarks", "MaxMarks", "Grade", "Published"],
        grades.map((g) => [
          g.assignment.title,
          g.assignment.assignmentType,
          g.studentId,
          g.submission.status,
          g.submission.isLate ? "YES" : "NO",
          g.obtainedMarks ? Number(g.obtainedMarks) : "",
          g.maxMarksSnapshot ? Number(g.maxMarksSnapshot) : "",
          g.letterGrade ?? "",
          g.isFeedbackPublished ? "YES" : "NO",
        ]),
      );
      const stored = await saveLmsPrivateFile({
        tx,
        schoolId: scope.schoolId,
        bucket: "exports",
        originalName: `lms-report-${new Date().toISOString().slice(0, 10)}.csv`,
        mimeType: "text/csv",
        data: Buffer.from(csv, "utf8"),
      });
      await tx.learningExportJob.create({
        data: {
          schoolId: scope.schoolId,
          jobKind: "LMS_TABULATION_CSV",
          idempotencyKey: `lms-exp-${Date.now()}-${scope.actorId.slice(0, 8)}`,
          status: "COMPLETED",
          outputFileId: stored.fileAssetId,
          requestedById: scope.actorId,
          completedAt: new Date(),
        },
      });
      return { csv, fileAssetId: stored.fileAssetId };
    },
    { allowTeacherAssignedScope: false },
  );
}
