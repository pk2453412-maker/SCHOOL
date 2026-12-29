import "server-only";
import { isStudentInAssignmentAudience } from "@arclivo/lms/assignments";
import { canTransitionContentStatus } from "@arclivo/lms/policies";
import { buildIndependentCourseCopy } from "@arclivo/lms/courses";
import { calculateSyllabusCompletion } from "@arclivo/lms/syllabus";
import {
  sanitizeExternalResourceUrl,
  sanitizeLessonBlocks,
  sanitizeLmsRichText,
} from "@arclivo/lms/lessons";
import { resolveLessonPlanNextStatus } from "@arclivo/lms/lesson-plans";
import { normalizeLearningMaterialInput } from "@arclivo/lms/resources";
import { isApprovedEducationalVideoEmbed } from "@arclivo/lms/videos";
import {
  createClassroomSchema,
  createCourseSchema,
  createLearningMaterialSchema,
  createLessonPlanSchema,
  createLessonSchema,
  createSyllabusSchema,
  lessonBlockSchema,
  updateLearningMaterialSchema,
  updateSyllabusProgressSchema,
} from "@arclivo/lms/schemas";
import { nextTenantNumber } from "@arclivo/database/numbering";
import type { Prisma } from "@arclivo/database/client";
import {
  assertLmsBranchAuthorized,
  assertTeacherAssignedToLmsScope,
  getTeacherAssignedScopesInTx,
  invalidateLmsCaches,
  LmsServiceError,
  readLmsPrivateRangeSlice,
  recordLmsAudit,
  requireUnlockedLmsSession,
  runLmsTransaction,
  saveLmsPrivateFile,
  type LmsTransactionScope,
} from "./lms-auth";

function getSchoolCalendarDate(timezone: string): Date {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    throw new LmsServiceError("School timezone could not be resolved.", 500, "INVALID_TIMEZONE");
  }
  return new Date(Date.UTC(year, month - 1, day));
}

export async function listDigitalClassrooms(filters?: {
  academicSessionId?: string;
  branchId?: string;
}) {
  return runLmsTransaction(
    ["school.lms.view", "homework.view", "study_materials.view"],
    async (tx, scope) => {
      if (scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN") {
        const targetStudentIds =
          scope.accessMode === "SELF_STUDENT"
            ? scope.selfStudentId
              ? [scope.selfStudentId]
              : []
            : scope.linkedStudentIds;
        if (!targetStudentIds.length) return [];
        const enrollments = await tx.studentEnrollment.findMany({
          where: {
            schoolId: scope.schoolId,
            studentId: { in: targetStudentIds },
            status: "ACTIVE",
            ...(scope.activeAcademicSessionId
              ? { academicSessionId: scope.activeAcademicSessionId }
              : {}),
          },
          select: {
            id: true,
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
          include: {
            subject: { select: { id: true, name: true, code: true } },
            academicClass: { select: { id: true, name: true } },
            classSection: { select: { id: true, name: true } },
          },
          orderBy: [{ title: "asc" }],
          take: 100,
        });
        return classrooms.filter((classroom) =>
          mappedEnrollments.some(
            (enrollment) =>
              enrollment.branchId === classroom.branchId &&
              enrollment.academicSessionId === classroom.academicSessionId &&
              enrollment.academicClassId === classroom.academicClassId &&
              (!classroom.classSection || classroom.classSection.name === enrollment.sectionName),
          ),
        );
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
        const classrooms = await tx.digitalClassroom.findMany({
          where: {
            schoolId: scope.schoolId,
            isActive: true,
            OR: teacherAssignments.map((assignment) => ({
              branchId: assignment.branchId,
              academicSessionId: assignment.academicSessionId,
              academicClassId: assignment.academicClassId,
              subjectId: assignment.subjectId,
              ...(assignment.sectionId ? { classSectionId: assignment.sectionId } : {}),
            })),
          },
          include: {
            subject: { select: { id: true, name: true, code: true } },
            academicClass: { select: { id: true, name: true } },
            classSection: { select: { id: true, name: true } },
          },
          orderBy: [{ title: "asc" }],
          take: 100,
        });
        return classrooms;
      }

      const requestedBranchId = filters?.branchId;
      if (
        requestedBranchId &&
        !scope.hasSchoolWideAccess &&
        !scope.authorizedBranchIds.includes(requestedBranchId)
      ) {
        throw new LmsServiceError(
          "You are not authorized for the requested school branch.",
          403,
          "BRANCH_FORBIDDEN",
        );
      }
      const branchFilter = scope.hasSchoolWideAccess
        ? requestedBranchId
          ? { branchId: requestedBranchId }
          : {}
        : {
            branchId: requestedBranchId ??
              scope.activeBranchId ?? { in: scope.authorizedBranchIds },
          };
      const sessionId = filters?.academicSessionId ?? scope.activeAcademicSessionId ?? undefined;
      const classrooms = await tx.digitalClassroom.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(sessionId ? { academicSessionId: sessionId } : {}),
          ...branchFilter,
        },
        include: {
          subject: { select: { id: true, name: true, code: true } },
          academicClass: { select: { id: true, name: true } },
          classSection: { select: { id: true, name: true } },
        },
        orderBy: [{ title: "asc" }],
        take: 100,
      });

      return classrooms;
    },
    {
      allowTeacherAssignedScope: true,
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
    },
  );
}

export async function createDigitalClassroom(rawInput: unknown) {
  const input = createClassroomSchema.parse(rawInput);
  return runLmsTransaction(
    [
      "school.lms.classrooms.manage",
      "school.lms.courses.create",
      "homework.create",
      "school.lms.homework.create",
      "school.lms.assignments.create",
    ],
    async (tx, scope) => {
      const branchId = input.branchId ?? scope.activeBranchId ?? scope.authorizedBranchIds[0];
      if (!branchId)
        throw new LmsServiceError("Branch context is required.", 400, "BRANCH_REQUIRED");
      assertLmsBranchAuthorized(scope, branchId);
      await requireUnlockedLmsSession(tx, scope.schoolId, input.academicSessionId);
      await assertTeacherAssignedToLmsScope(tx, scope, {
        academicSessionId: input.academicSessionId,
        academicClassId: input.academicClassId,
        classSectionId: input.classSectionId,
        subjectId: input.subjectId,
      });

      const academicClassId =
        input.academicClassId ??
        (
          await tx.academicClass.findFirstOrThrow({
            where: { schoolId: scope.schoolId },
            select: { id: true },
          })
        ).id;
      const existing = await tx.digitalClassroom.findFirst({
        where: {
          schoolId: scope.schoolId,
          branchId,
          academicSessionId: input.academicSessionId,
          academicClassId,
          classSectionId: input.classSectionId ?? null,
          subjectId: input.subjectId,
          isActive: true,
        },
        include: {
          subject: { select: { id: true, name: true, code: true } },
          academicClass: { select: { id: true, name: true } },
          classSection: { select: { id: true, name: true } },
        },
      });
      if (existing) return existing;

      const code = await nextTenantNumber(
        tx,
        { schoolId: scope.schoolId },
        { seriesKey: "LMS_CLR", prefix: "CLS-LMS", padding: 4 },
      );
      const created = await tx.digitalClassroom.create({
        data: {
          schoolId: scope.schoolId,
          branchId,
          academicSessionId: input.academicSessionId,
          academicClassId,
          classSectionId: input.classSectionId ?? null,
          teachingGroupId: input.teachingGroupId ?? null,
          subjectId: input.subjectId,
          primaryTeacherEmpId: scope.employeeId ?? null,
          code,
          title: sanitizeLmsRichText(input.title).slice(0, 180),
          description: input.description
            ? sanitizeLmsRichText(input.description).slice(0, 1000)
            : null,
        },
        include: {
          subject: { select: { id: true, name: true, code: true } },
          academicClass: { select: { id: true, name: true } },
          classSection: { select: { id: true, name: true } },
        },
      });
      await recordLmsAudit(tx, scope, {
        action: "lms.classroom.created",
        entityType: "DigitalClassroom",
        entityId: created.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return created;
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function listCourses(filters?: {
  academicSessionId?: string;
  status?: string;
  studentId?: string;
}) {
  return runLmsTransaction(
    ["school.lms.view", "study_materials.view"],
    async (tx, scope) => {
      const onlyPublished =
        scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN";
      const personalCourses = onlyPublished
        ? await getPersonallyEnrolledCourseScopes(tx, scope, filters?.studentId)
        : null;
      const courses = await tx.learningCourse.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(onlyPublished
            ? {
                id: { in: personalCourses?.map((course) => course.id) ?? [] },
                academicSessionId: scope.activeAcademicSessionId ?? undefined,
              }
            : filters?.academicSessionId
              ? { academicSessionId: filters.academicSessionId }
              : {}),
          ...(onlyPublished
            ? { status: "PUBLISHED" }
            : filters?.status
              ? { status: filters.status as "DRAFT" | "PUBLISHED" }
              : {}),
        },
        include: {
          subject: { select: { id: true, name: true, code: true } },
          academicClass: { select: { id: true, name: true } },
        },
        orderBy: [{ updatedAt: "desc" }],
        take: 100,
      });
      return courses;
    },
    {
      allowTeacherAssignedScope: true,
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
    },
  );
}

export async function createCourse(rawInput: unknown) {
  const input = createCourseSchema.parse(rawInput);
  return runLmsTransaction(
    ["school.lms.courses.create", "school.lms.courses.edit"],
    async (tx, scope) => {
      const branchId = scope.activeBranchId ?? scope.authorizedBranchIds[0];
      if (!branchId)
        throw new LmsServiceError("Branch context is required.", 400, "BRANCH_REQUIRED");
      assertLmsBranchAuthorized(scope, branchId);
      await requireUnlockedLmsSession(tx, scope.schoolId, input.academicSessionId);

      const classroom = input.digitalClassroomId
        ? await tx.digitalClassroom.findFirst({
            where: { id: input.digitalClassroomId, schoolId: scope.schoolId },
          })
        : await tx.digitalClassroom.findFirst({
            where: {
              schoolId: scope.schoolId,
              academicSessionId: input.academicSessionId,
              subjectId: input.subjectId,
            },
          });

      const academicClassId =
        classroom?.academicClassId ??
        (
          await tx.academicClass.findFirstOrThrow({
            where: { schoolId: scope.schoolId },
            select: { id: true },
          })
        ).id;

      await assertTeacherAssignedToLmsScope(tx, scope, {
        academicSessionId: input.academicSessionId,
        academicClassId,
        subjectId: input.subjectId,
      });

      const code = await nextTenantNumber(
        tx,
        { schoolId: scope.schoolId },
        { seriesKey: "LMS_CRS", prefix: "CRS", padding: 5 },
      );
      const course = await tx.learningCourse.create({
        data: {
          schoolId: scope.schoolId,
          branchId: classroom?.branchId ?? branchId,
          academicSessionId: input.academicSessionId,
          classroomId: classroom?.id ?? null,
          academicClassId,
          subjectId: input.subjectId,
          createdByEmployeeId: scope.employeeId ?? null,
          code,
          title: sanitizeLmsRichText(input.title).slice(0, 180),
          description: input.description
            ? sanitizeLmsRichText(input.description).slice(0, 3000)
            : null,
          objectives: input.objectives.map((o) => sanitizeLmsRichText(o)),
          status: input.status,
          publishedAt: input.status === "PUBLISHED" ? new Date() : null,
        },
      });
      await recordLmsAudit(tx, scope, {
        action: "lms.course.created",
        entityType: "LearningCourse",
        entityId: course.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return course;
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function publishOrCopyCourse(
  courseId: string,
  body: { action: "PUBLISH" | "UNPUBLISH" | "ARCHIVE" | "COPY"; targetAcademicSessionId?: string },
) {
  const perm = body.action === "COPY" ? "school.lms.courses.create" : "school.lms.courses.publish";
  return runLmsTransaction(
    [perm],
    async (tx, scope) => {
      const existing = await tx.learningCourse.findFirst({
        where: { id: courseId, schoolId: scope.schoolId },
      });
      if (!existing) throw new LmsServiceError("Learning course not found.", 404, "NOT_FOUND");
      await assertTeacherAssignedToLmsScope(tx, scope, {
        academicSessionId: existing.academicSessionId,
        academicClassId: existing.academicClassId,
        subjectId: existing.subjectId,
      });

      if (body.action === "COPY") {
        const targetSessionId =
          body.targetAcademicSessionId ??
          scope.activeAcademicSessionId ??
          existing.academicSessionId;
        await requireUnlockedLmsSession(tx, scope.schoolId, targetSessionId);
        const descriptor = buildIndependentCourseCopy({
          sourceCourseId: existing.id,
          sourceTitle: existing.title,
          targetAcademicSessionId: targetSessionId,
        });
        const newCode = await nextTenantNumber(
          tx,
          { schoolId: scope.schoolId },
          { seriesKey: "LMS_CRS", prefix: "CRS", padding: 5 },
        );
        const copied = await tx.learningCourse.create({
          data: {
            schoolId: scope.schoolId,
            branchId: existing.branchId,
            academicSessionId: targetSessionId,
            classroomId: existing.classroomId,
            academicClassId: existing.academicClassId,
            subjectId: existing.subjectId,
            createdByEmployeeId: scope.employeeId ?? existing.createdByEmployeeId,
            code: newCode,
            title: descriptor.title,
            description: existing.description,
            objectives: existing.objectives as object,
            status: "DRAFT",
          },
        });
        await recordLmsAudit(tx, scope, {
          action: "lms.course.copied",
          entityType: "LearningCourse",
          entityId: copied.id,
          metadata: { sourceCourseId: existing.id },
        });
        return copied;
      }

      const nextStatus =
        body.action === "PUBLISH"
          ? "PUBLISHED"
          : body.action === "UNPUBLISH"
            ? "UNPUBLISHED"
            : "ARCHIVED";
      if (!canTransitionContentStatus(existing.status, nextStatus)) {
        throw new LmsServiceError(
          `Cannot transition course from ${existing.status} to ${nextStatus}.`,
          409,
          "INVALID_STATE_TRANSITION",
        );
      }
      const updated = await tx.learningCourse.update({
        where: { id_schoolId: { id: existing.id, schoolId: scope.schoolId } },
        data: {
          status: nextStatus,
          publishedAt: nextStatus === "PUBLISHED" ? new Date() : existing.publishedAt,
        },
      });
      await recordLmsAudit(tx, scope, {
        action: `lms.course.${nextStatus.toLowerCase()}`,
        entityType: "LearningCourse",
        entityId: updated.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return updated;
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function listSyllabuses(academicSessionId?: string) {
  return runLmsTransaction(
    ["school.lms.view", "curriculum.view"],
    async (tx, scope) => {
      const onlyPublished =
        scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN";
      let allowedClassIds: string[] | undefined;
      if (onlyPublished) {
        const studentIds =
          scope.accessMode === "SELF_STUDENT" && scope.selfStudentId
            ? [scope.selfStudentId]
            : scope.linkedStudentIds;
        if (studentIds.length === 0) return [];
        const enrollments = await tx.studentEnrollment.findMany({
          where: { schoolId: scope.schoolId, studentId: { in: studentIds }, status: "ACTIVE" },
          select: { branchId: true, academicSessionId: true, className: true },
        });
        if (enrollments.length === 0) return [];
        const classes = await tx.academicClass.findMany({
          where: {
            schoolId: scope.schoolId,
            OR: enrollments.map((e) => ({
              academicSessionId: e.academicSessionId,
              branchId: e.branchId,
              name: e.className,
            })),
          },
          select: { id: true },
        });
        allowedClassIds = [...new Set(classes.map((c) => c.id))];
        if (allowedClassIds.length === 0) return [];
      }

      let teacherScopes: Awaited<ReturnType<typeof getTeacherAssignedScopesInTx>> = [];
      if (scope.accessMode === "TEACHER_ASSIGNED") {
        teacherScopes = await getTeacherAssignedScopesInTx(tx, scope);
        if (teacherScopes.length === 0) return [];
      }

      const syllabuses = await tx.syllabus.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(academicSessionId ? { academicSessionId } : {}),
          ...(onlyPublished ? { status: "PUBLISHED", academicClassId: { in: allowedClassIds } } : {}),
          ...(scope.accessMode === "TEACHER_ASSIGNED"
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
          versions: {
            where: { isActive: true },
            include: {
              chapters: {
                orderBy: { chapterNumber: "asc" },
                include: { topics: { orderBy: { topicOrder: "asc" } }, progressRecords: true },
              },
            },
          },
        },
        orderBy: [{ updatedAt: "desc" }],
        take: 50,
      });

      return syllabuses.map((s) => {
        const chapters = s.versions[0]?.chapters ?? [];
        const summary = calculateSyllabusCompletion(
          chapters.map((c) => {
            const p = c.progressRecords[0];
            return {
              chapterId: c.id,
              weightPoints: c.weightBps,
              completedTopicsCount: p?.completedTopics ?? 0,
              totalTopicsCount: Math.max(1, c.topics.length),
              status: p?.status ?? "NOT_STARTED",
            };
          }),
        );
        return { ...s, completionSummary: summary };
      });
    },
    {
      allowTeacherAssignedScope: true,
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
    },
  );
}

export async function createSyllabus(rawInput: unknown) {
  const input = createSyllabusSchema.parse(rawInput);
  return runLmsTransaction(
    ["school.lms.courses.create", "curriculum.manage"],
    async (tx, scope) => {
      await requireUnlockedLmsSession(tx, scope.schoolId, input.academicSessionId);
      const academicClassId =
        input.academicClassId ??
        (
          await tx.academicClass.findFirstOrThrow({
            where: { schoolId: scope.schoolId },
            select: { id: true },
          })
        ).id;
      await assertTeacherAssignedToLmsScope(tx, scope, {
        academicSessionId: input.academicSessionId,
        academicClassId,
        subjectId: input.subjectId,
      });

      const code = await nextTenantNumber(
        tx,
        { schoolId: scope.schoolId },
        { seriesKey: "LMS_SYL", prefix: "SYL", padding: 4 },
      );
      const syllabus = await tx.syllabus.create({
        data: {
          schoolId: scope.schoolId,
          branchId: scope.activeBranchId ?? null,
          academicSessionId: input.academicSessionId,
          academicClassId,
          subjectId: input.subjectId,
          code,
          title: sanitizeLmsRichText(input.title).slice(0, 180),
          status: "PUBLISHED",
        },
      });
      const version = await tx.syllabusVersion.create({
        data: {
          schoolId: scope.schoolId,
          syllabusId: syllabus.id,
          versionNumber: 1,
          isActive: true,
        },
      });
      for (const ch of input.chapters) {
        const createdChapter = await tx.syllabusChapter.create({
          data: {
            schoolId: scope.schoolId,
            syllabusVersionId: version.id,
            chapterNumber: ch.orderIndex,
            title: sanitizeLmsRichText(ch.title).slice(0, 180),
            estimatedMinutes: ch.estimatedMinutes,
            weightBps: ch.weightPoints * 100,
          },
        });
        for (const tp of ch.topics) {
          await tx.syllabusTopic.create({
            data: {
              schoolId: scope.schoolId,
              chapterId: createdChapter.id,
              topicOrder: tp.orderIndex,
              title: sanitizeLmsRichText(tp.title).slice(0, 180),
              learningOutcome: tp.learningObjectives.join("; ").slice(0, 500) || null,
            },
          });
        }
      }
      await recordLmsAudit(tx, scope, {
        action: "lms.syllabus.created",
        entityType: "Syllabus",
        entityId: syllabus.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return syllabus;
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function recordSyllabusProgress(rawInput: unknown) {
  return runLmsTransaction(
    ["school.lms.lesson_plans.manage", "curriculum.manage", "school.lms.courses.edit"],
    async (tx, scope) => {
      const input = updateSyllabusProgressSchema.parse(rawInput);
      if (!scope.employeeId) throw new LmsServiceError("Employee link required.", 403, "FORBIDDEN");
      const chapter = await tx.syllabusChapter.findFirst({
        where: { id: input.syllabusChapterId, schoolId: scope.schoolId },
        include: {
          topics: { select: { id: true } },
          syllabusVersion: {
            include: {
              syllabus: {
                select: {
                  academicSessionId: true,
                  academicClassId: true,
                  subjectId: true,
                  branchId: true,
                },
              },
            },
          },
        },
      });
      if (!chapter) {
        throw new LmsServiceError("Syllabus chapter not found.", 404, "CHAPTER_NOT_FOUND");
      }
      const sylMeta = chapter.syllabusVersion?.syllabus;
      if (sylMeta) {
        await assertLmsBranchAuthorized(scope, sylMeta.branchId);
        await assertTeacherAssignedToLmsScope(tx, scope, {
          branchId: sylMeta.branchId,
          academicSessionId: sylMeta.academicSessionId,
          academicClassId: sylMeta.academicClassId,
          subjectId: sylMeta.subjectId,
        });
      }
      const actualTotal = Math.max(1, chapter.topics?.length ?? input.totalTopicsCount);
      if (input.completedTopicsCount < 0 || input.completedTopicsCount > actualTotal) {
        throw new LmsServiceError(
          `Completed topics must be between 0 and ${actualTotal}.`,
          400,
          "INVALID_SYLLABUS_PROGRESS",
        );
      }
      const pctBps = Math.min(
        10000,
        Math.max(0, Math.round((input.completedTopicsCount / actualTotal) * 10000)),
      );
      const upserted = await tx.syllabusProgress.upsert({
        where: {
          schoolId_chapterId_teacherEmpId: {
            schoolId: scope.schoolId,
            chapterId: input.syllabusChapterId,
            teacherEmpId: scope.employeeId,
          },
        },
        create: {
          schoolId: scope.schoolId,
          chapterId: input.syllabusChapterId,
          teacherEmpId: scope.employeeId,
          status: input.status,
          completedTopics: input.completedTopicsCount,
          totalTopics: actualTotal,
          completionPctBps: pctBps,
          actualFinishedAt: input.status === "COMPLETED" ? new Date() : null,
          teachingNotes: input.notes ? sanitizeLmsRichText(input.notes).slice(0, 500) : null,
        },
        update: {
          status: input.status,
          completedTopics: input.completedTopicsCount,
          totalTopics: actualTotal,
          completionPctBps: pctBps,
          actualFinishedAt: input.status === "COMPLETED" ? new Date() : null,
          teachingNotes: input.notes ? sanitizeLmsRichText(input.notes).slice(0, 500) : null,
        },
      });
      await recordLmsAudit(tx, scope, {
        action: "lms.syllabus_progress.updated",
        entityType: "SyllabusProgress",
        entityId: upserted.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return upserted;
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function listLessons(courseId?: string, studentId?: string) {
  return runLmsTransaction(
    ["school.lms.view", "study_materials.view"],
    async (tx, scope) => {
      const onlyPublished =
        scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN";
      if (onlyPublished) {
        const enrolledCourses = await getPersonallyEnrolledCourseScopes(tx, scope, studentId);
        const enrolledCourseIds = enrolledCourses.map((course) => course.id);
        const accessibleCourseIds = courseId
          ? enrolledCourseIds.includes(courseId)
            ? [courseId]
            : []
          : enrolledCourseIds;
        if (accessibleCourseIds.length === 0) return [];

        const lessons = await tx.digitalLesson.findMany({
          where: {
            schoolId: scope.schoolId,
            courseId: { in: accessibleCourseIds },
            status: "PUBLISHED",
            publishedRevisionId: { not: null },
          },
          orderBy: [{ displayOrder: "asc" }],
          take: 100,
        });
        const revisionIds = lessons.flatMap((lesson) =>
          lesson.publishedRevisionId ? [lesson.publishedRevisionId] : [],
        );
        const revisions = revisionIds.length
          ? await tx.lessonRevision.findMany({
              where: {
                schoolId: scope.schoolId,
                id: { in: revisionIds },
                isApproved: true,
              },
            })
          : [];
        const revisionById = new Map(revisions.map((revision) => [revision.id, revision]));

        return lessons.flatMap((lesson) => {
          const revision = lesson.publishedRevisionId
            ? revisionById.get(lesson.publishedRevisionId)
            : undefined;
          if (!revision || revision.lessonId !== lesson.id) return [];

          const parsedBlocks = lessonBlockSchema.array().safeParse(revision.blocksJson);
          if (!parsedBlocks.success) {
            throw new LmsServiceError(
              "Published lesson content is invalid and cannot be displayed.",
              500,
              "INVALID_PUBLISHED_LESSON",
            );
          }

          const safeRevision = {
            ...revision,
            blocksJson: sanitizeLessonBlocks(parsedBlocks.data),
          };
          return [{ ...lesson, revisions: [safeRevision] }];
        });
      }

      return tx.digitalLesson.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(courseId ? { courseId } : {}),
        },
        include: { revisions: { orderBy: { revisionNumber: "desc" }, take: 1 } },
        orderBy: [{ displayOrder: "asc" }],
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

async function getPersonallyEnrolledCourseScopes(
  tx: Prisma.TransactionClient,
  scope: LmsTransactionScope,
  requestedStudentId?: string,
) {
  let studentIds: string[];
  if (scope.accessMode === "SELF_STUDENT") {
    if (requestedStudentId && requestedStudentId !== scope.selfStudentId) {
      throw new LmsServiceError("Requested student is not available.", 404, "STUDENT_NOT_FOUND");
    }
    studentIds = scope.selfStudentId ? [scope.selfStudentId] : [];
  } else {
    if (!requestedStudentId) {
      throw new LmsServiceError(
        "Select a verified child to access personal learning content.",
        400,
        "STUDENT_REQUIRED",
      );
    }
    if (!scope.linkedStudentIds.includes(requestedStudentId)) {
      throw new LmsServiceError("Requested student is not available.", 404, "STUDENT_NOT_FOUND");
    }
    studentIds = [requestedStudentId];
  }
  const academicSessionId = scope.activeAcademicSessionId;
  if (studentIds.length === 0 || !academicSessionId) return [];

  const enrollments = await tx.courseEnrollment.findMany({
    where: {
      schoolId: scope.schoolId,
      studentId: { in: studentIds },
      status: "ACTIVE",
      course: {
        is: {
          schoolId: scope.schoolId,
          academicSessionId,
          status: "PUBLISHED",
        },
      },
      studentEnrollment: {
        is: {
          schoolId: scope.schoolId,
          academicSessionId,
          status: "ACTIVE",
        },
      },
    },
    select: {
      course: {
        select: {
          id: true,
          branchId: true,
          subjectId: true,
          classroomId: true,
        },
      },
    },
    take: 500,
  });
  return [
    ...new Map(enrollments.map((enrollment) => [enrollment.course.id, enrollment.course])).values(),
  ];
}

// Personal resources are limited to the exact branch, subject, and classroom of active courses.
function getPersonalMaterialScopeWhere(
  courses: Array<{
    branchId: string;
    subjectId: string;
    classroomId: string | null;
  }>,
) {
  if (courses.length === 0) return { id: { in: [] as string[] } };
  return {
    OR: courses.map((course) => ({
      branchId: course.branchId,
      subjectId: course.subjectId,
      classroomId: course.classroomId,
    })),
  };
}

export async function createLesson(rawInput: unknown) {
  const input = createLessonSchema.parse(rawInput);
  return runLmsTransaction(
    ["school.lms.lessons.create"],
    async (tx, scope) => {
      const course = input.courseId
        ? await tx.learningCourse.findFirst({
            where: { id: input.courseId, schoolId: scope.schoolId },
          })
        : await tx.learningCourse.findFirst({
            where: { schoolId: scope.schoolId, subjectId: input.subjectId },
          });
      if (!course)
        throw new LmsServiceError(
          "Parent learning course is required before creating lessons.",
          404,
          "COURSE_NOT_FOUND",
        );
      await assertTeacherAssignedToLmsScope(tx, scope, {
        academicSessionId: course.academicSessionId,
        academicClassId: course.academicClassId,
        subjectId: input.subjectId,
      });

      const cleanBlocks = sanitizeLessonBlocks(input.blocks);
      const code = await nextTenantNumber(
        tx,
        { schoolId: scope.schoolId },
        { seriesKey: "LMS_LSN", prefix: "LSN", padding: 5 },
      );
      const lesson = await tx.digitalLesson.create({
        data: {
          schoolId: scope.schoolId,
          courseId: course.id,
          code,
          title: sanitizeLmsRichText(input.title).slice(0, 180),
          summary: input.summary ? sanitizeLmsRichText(input.summary).slice(0, 500) : null,
          scheduledPublishAt: input.publishAtIso ? new Date(input.publishAtIso) : null,
          createdByUserId: scope.actorId,
        },
      });
      const rev = await tx.lessonRevision.create({
        data: {
          schoolId: scope.schoolId,
          lessonId: lesson.id,
          revisionNumber: 1,
          blocksJson: cleanBlocks as unknown as object,
          authoredById: scope.actorId,
        },
      });
      await recordLmsAudit(tx, scope, {
        action: "lms.lesson.created",
        entityType: "DigitalLesson",
        entityId: lesson.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return { lesson, revision: rev };
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function publishOrTrackLesson(
  lessonId: string,
  payload: { action: "PUBLISH" | "UNPUBLISH" | "OPENED" | "COMPLETED" },
) {
  const isStudentTrack = payload.action === "OPENED" || payload.action === "COMPLETED";
  return runLmsTransaction(
    isStudentTrack
      ? ["school.lms.progress.view", "school.lms.view"]
      : ["school.lms.lessons.publish"],
    async (tx, scope) => {
      const lesson = await tx.digitalLesson.findFirst({
        where: { id: lessonId, schoolId: scope.schoolId },
        include: {
          course: {
            select: {
              academicClassId: true,
              academicSessionId: true,
              status: true,
              academicClass: { select: { name: true, code: true } },
            },
          },
        },
      });
      if (!lesson) throw new LmsServiceError("Lesson not found.", 404, "NOT_FOUND");

      if (isStudentTrack) {
        if (
          lesson.status !== "PUBLISHED" ||
          !lesson.publishedRevisionId ||
          lesson.course.status !== "PUBLISHED"
        ) {
          throw new LmsServiceError("Lesson not found.", 404, "NOT_FOUND");
        }
        if (!scope.selfStudentId)
          throw new LmsServiceError(
            "Student context required to track completion.",
            403,
            "STUDENT_REQUIRED",
          );
        const enrollment = await tx.studentEnrollment.findFirst({
          where: {
            schoolId: scope.schoolId,
            studentId: scope.selfStudentId,
            className: { in: [lesson.course.academicClass.name, lesson.course.academicClass.code] },
            academicSessionId: lesson.course.academicSessionId,
            status: "ACTIVE",
          },
          select: { id: true },
        });
        if (!enrollment)
          throw new LmsServiceError("No active student enrollment.", 403, "FORBIDDEN");
        return tx.studentLessonProgress.upsert({
          where: {
            schoolId_lessonId_studentId: {
              schoolId: scope.schoolId,
              lessonId: lesson.id,
              studentId: scope.selfStudentId,
            },
          },
          create: {
            schoolId: scope.schoolId,
            lessonId: lesson.id,
            lessonRevisionId: lesson.publishedRevisionId,
            studentId: scope.selfStudentId,
            studentEnrollmentId: enrollment.id,
            firstOpenedAt: new Date(),
            explicitCompleted: payload.action === "COMPLETED",
            completedAt: payload.action === "COMPLETED" ? new Date() : null,
          },
          update: {
            explicitCompleted: payload.action === "COMPLETED" ? true : undefined,
            completedAt: payload.action === "COMPLETED" ? new Date() : undefined,
          },
        });
      }

      const nextStatus = payload.action === "PUBLISH" ? "PUBLISHED" : "UNPUBLISHED";
      if (!canTransitionContentStatus(lesson.status, nextStatus)) {
        throw new LmsServiceError(
          `Invalid transition from ${lesson.status} to ${nextStatus}.`,
          409,
          "INVALID_STATE",
        );
      }
      const latestRev = await tx.lessonRevision.findFirst({
        where: { schoolId: scope.schoolId, lessonId: lesson.id },
        orderBy: { revisionNumber: "desc" },
      });
      if (latestRev && payload.action === "PUBLISH") {
        await tx.lessonRevision.update({
          where: { id_schoolId: { id: latestRev.id, schoolId: scope.schoolId } },
          data: { isApproved: true, approvedById: scope.actorId },
        });
      }
      const updated = await tx.digitalLesson.update({
        where: { id_schoolId: { id: lesson.id, schoolId: scope.schoolId } },
        data: {
          status: nextStatus,
          publishedRevisionId:
            nextStatus === "PUBLISHED"
              ? (latestRev?.id ?? lesson.publishedRevisionId)
              : lesson.publishedRevisionId,
          publishedAt: nextStatus === "PUBLISHED" ? new Date() : lesson.publishedAt,
        },
      });
      await recordLmsAudit(tx, scope, {
        action: `lms.lesson.${nextStatus.toLowerCase()}`,
        entityType: "DigitalLesson",
        entityId: lesson.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return updated;
    },
    { allowTeacherAssignedScope: true, allowSelfStudentAccess: isStudentTrack },
  );
}

export async function listLearningMaterials(subjectId?: string, studentId?: string) {
  return runLmsTransaction(
    ["study_materials.view", "school.lms.view"],
    async (tx, scope) => {
      const onlyPublished =
        scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN";
      const personalCourses = onlyPublished
        ? await getPersonallyEnrolledCourseScopes(tx, scope, studentId)
        : null;
      const teacherScopes =
        scope.accessMode === "TEACHER_ASSIGNED"
          ? await getTeacherAssignedScopesInTx(tx, scope)
          : null;
      if (teacherScopes && teacherScopes.length === 0) {
        return [];
      }
      const materials = await tx.learningMaterial.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(subjectId ? { subjectId } : {}),
          ...(onlyPublished
            ? {
                status: "PUBLISHED",
                ...getPersonalMaterialScopeWhere(personalCourses ?? []),
              }
            : teacherScopes
              ? {
                  OR: [
                    ...(scope.employeeId ? [{ uploadedByEmpId: scope.employeeId }] : []),
                    ...teacherScopes.map((t) => ({
                      subjectId: t.subjectId,
                      branchId: t.branchId,
                    })),
                  ],
                }
              : {}),
        },
        include: {
          subject: { select: { id: true, name: true, code: true } },
          fileAsset: {
            select: { id: true, originalFilename: true, mimeType: true, sizeBytes: true },
          },
        },
        orderBy: [{ createdAt: "desc" }],
        take: 100,
      });
      return materials.map((material) => ({
        ...material,
        externalUrl: sanitizeExternalResourceUrl(material.externalUrl),
      }));
    },
    {
      allowTeacherAssignedScope: true,
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
    },
  );
}

export async function createLearningMaterial(rawInput: unknown, fileBuffer?: Buffer | null) {
  return runLmsTransaction(
    ["study_materials.create", "school.lms.materials.manage"],
    async (tx, scope) => {
      const cleanRaw = normalizeLearningMaterialInput(createLearningMaterialSchema.parse(rawInput));
      if (
        cleanRaw.category === "EXTERNAL_LINK" &&
        cleanRaw.externalUrl &&
        cleanRaw.externalUrl.includes("embed")
      ) {
        if (
          !isApprovedEducationalVideoEmbed(cleanRaw.externalUrl) &&
          !sanitizeExternalResourceUrl(cleanRaw.externalUrl)
        ) {
          throw new LmsServiceError("Unapproved or unsafe external material URL.", 400, "UNSAFE_URL");
        }
      }
      const branchId = scope.activeBranchId ?? scope.authorizedBranchIds[0];
      if (!branchId) throw new LmsServiceError("Branch context required.", 400, "BRANCH_REQUIRED");
      assertLmsBranchAuthorized(scope, branchId);
      await assertTeacherAssignedToLmsScope(tx, scope, { subjectId: cleanRaw.subjectId });

      let fileAssetId = cleanRaw.fileAssetId ?? null;
      if (fileBuffer && fileBuffer.length > 0) {
        const stored = await saveLmsPrivateFile({
          tx,
          schoolId: scope.schoolId,
          branchId,
          bucket: cleanRaw.storageSubcategory,
          originalName: `${cleanRaw.title.replace(/[^a-z0-9._-]/gi, "_")}.bin`,
          mimeType: cleanRaw.mimeType ?? "application/pdf",
          data: fileBuffer,
          categoryKind:
            cleanRaw.category === "VIDEO"
              ? "VIDEO"
              : cleanRaw.category === "AUDIO"
                ? "AUDIO"
                : "OTHER",
        });
        fileAssetId = stored.fileAssetId;
      }

      if (!fileAssetId && !cleanRaw.externalUrl) {
        throw new LmsServiceError(
          "Attach a file or provide a valid resource link before publishing this material.",
          400,
          "MATERIAL_CONTENT_REQUIRED",
        );
      }

      const material = await tx.learningMaterial.create({
        data: {
          schoolId: scope.schoolId,
          branchId,
          classroomId: cleanRaw.digitalClassroomId ?? null,
          subjectId: cleanRaw.subjectId,
          uploadedByEmpId: scope.employeeId ?? null,
          materialKind: cleanRaw.category,
          title: cleanRaw.title,
          description: cleanRaw.description ?? null,
          fileAssetId,
          externalUrl: cleanRaw.externalUrl ?? null,
          status: "PUBLISHED",
          publishedAt: new Date(),
        },
      });
      await recordLmsAudit(tx, scope, {
        action: "lms.material.created",
        entityType: "LearningMaterial",
        entityId: material.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return material;
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function updateOrArchiveLearningMaterial(materialId: string, rawInput: unknown) {
  const input = updateLearningMaterialSchema.parse(rawInput);
  return runLmsTransaction(
    ["study_materials.update", "study_materials.archive", "school.lms.materials.manage"],
    async (tx, scope) => {
      const existing = await tx.learningMaterial.findFirst({
        where: { id: materialId, schoolId: scope.schoolId },
      });
      if (!existing) throw new LmsServiceError("Learning material not found.", 404, "NOT_FOUND");
      assertLmsBranchAuthorized(scope, existing.branchId);
      await assertTeacherAssignedToLmsScope(tx, scope, {
        branchId: existing.branchId,
        subjectId: existing.subjectId,
      });
      const updated = await tx.learningMaterial.update({
        where: { id_schoolId: { id: existing.id, schoolId: scope.schoolId } },
        data: {
          ...(input.title ? { title: sanitizeLmsRichText(input.title).slice(0, 180) } : {}),
          ...(input.description !== undefined
            ? { description: input.description ? sanitizeLmsRichText(input.description).slice(0, 1500) : null }
            : {}),
          ...(input.externalUrl !== undefined
            ? { externalUrl: input.externalUrl ? sanitizeExternalResourceUrl(input.externalUrl) : null }
            : {}),
          ...(input.fileAssetId !== undefined ? { fileAssetId: input.fileAssetId } : {}),
          ...(input.status
            ? {
                status: input.status,
                publishedAt: input.status === "PUBLISHED" ? new Date() : existing.publishedAt,
              }
            : {}),
        },
      });
      await recordLmsAudit(tx, scope, {
        action: "lms.material.updated",
        entityType: "LearningMaterial",
        entityId: updated.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return updated;
    },
    { allowTeacherAssignedScope: true },
  );
}

const TEACHER_ALLOWED_UPLOAD_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "text/plain",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "video/mp4",
  "video/webm",
  "audio/mpeg",
  "audio/wav",
  "audio/mp4",
]);

export async function uploadTeacherLmsPrivateFile(input: {
  bucket: "assignments" | "notes" | "worksheets" | "videos" | "audio";
  originalName: string;
  mimeType: string;
  data: Buffer;
}) {
  if (!TEACHER_ALLOWED_UPLOAD_MIMES.has(input.mimeType)) {
    throw new LmsServiceError(
      `Unsupported file format (${input.mimeType}). Allowed: PDF, Images, Office docs, TXT/CSV, MP4/WebM, MP3/WAV.`,
      400,
      "UNSUPPORTED_MIME_TYPE",
    );
  }
  return runLmsTransaction(
    [
      "homework.create",
      "school.lms.homework.create",
      "school.lms.assignments.create",
      "study_materials.create",
      "school.lms.materials.manage",
    ],
    async (tx, scope) => {
      const branchId = scope.activeBranchId ?? scope.authorizedBranchIds[0] ?? null;
      const categoryKind = input.mimeType.startsWith("video/")
        ? "VIDEO"
        : input.mimeType.startsWith("audio/")
          ? "AUDIO"
          : "OTHER";
      const saved = await saveLmsPrivateFile({
        tx,
        schoolId: scope.schoolId,
        branchId,
        bucket: input.bucket,
        originalName: input.originalName,
        mimeType: input.mimeType,
        data: input.data,
        categoryKind,
      });
      await recordLmsAudit(tx, scope, {
        action: "lms.file.uploaded",
        entityType: "FileAsset",
        entityId: saved.fileAssetId,
        metadata: { bucket: input.bucket, sizeBytes: input.data.length },
      });
      return {
        fileAssetId: saved.fileAssetId,
        originalName: input.originalName.slice(0, 200),
        mimeType: input.mimeType,
        sizeBytes: input.data.length,
      };
    },
    { allowTeacherAssignedScope: true },
  );
}

export async function streamAuthorizedLmsFileAsset(fileAssetId: string, rangeHeader?: string | null) {
  return runLmsTransaction(
    [
      "school.lms.view",
      "study_materials.view",
      "homework.view",
      "homework.review",
      "school.lms.assignments.review",
      "school.lms.assignments.grade",
    ],
    async (tx, scope) => {
      const asset = await tx.fileAsset.findFirst({
        where: {
          id: fileAssetId,
          schoolId: scope.schoolId,
          category: "LMS",
          lifecycleStatus: "ACTIVE",
        },
      });
      if (!asset) {
        throw new LmsServiceError("Requested private LMS file was not found.", 404, "NOT_FOUND");
      }

      if (scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN") {
        const studentIds =
          scope.accessMode === "SELF_STUDENT" && scope.selfStudentId
            ? [scope.selfStudentId]
            : scope.linkedStudentIds;
        const ownSubAtt =
          studentIds.length > 0
            ? await tx.submissionAttachment.findFirst({
                where: {
                  schoolId: scope.schoolId,
                  fileAssetId: asset.id,
                  submission: { studentId: { in: studentIds } },
                },
                select: { id: true },
              })
            : null;
        if (!ownSubAtt) {
          const ownFbAtt =
            studentIds.length > 0
              ? await tx.assignmentFeedback.findFirst({
                  where: {
                    schoolId: scope.schoolId,
                    fileAssetId: asset.id,
                    isPublished: true,
                    submission: { studentId: { in: studentIds } },
                  },
                  select: { id: true },
                })
              : null;
          let authorizedPersonalFile = Boolean(ownFbAtt);
          if (!authorizedPersonalFile) {
            const asgAtt = await tx.assignmentAttachment.findFirst({
              where: { schoolId: scope.schoolId, fileAssetId: asset.id },
              include: {
                assignment: {
                  include: {
                    classroom: { include: { classSection: { select: { name: true } } } },
                    audiences: {
                      select: { audienceType: true, targetId: true, studentIdsJson: true },
                    },
                  },
                },
              },
            });
            const targetAsg = asgAtt?.assignment;
            if (
              targetAsg &&
              targetAsg.status === "PUBLISHED" &&
              (!targetAsg.availableFrom || targetAsg.availableFrom <= new Date()) &&
              studentIds.length > 0
            ) {
              const stuEnrollments = await tx.studentEnrollment.findMany({
                where: {
                  schoolId: scope.schoolId,
                  studentId: { in: studentIds },
                  branchId: targetAsg.branchId,
                  academicSessionId: targetAsg.academicSessionId,
                  status: "ACTIVE",
                },
                select: { studentId: true, className: true, sectionName: true },
              });
              const cls = await tx.academicClass.findFirst({
                where: { id: targetAsg.academicClassId, schoolId: scope.schoolId },
                select: { name: true },
              });
              const secName = targetAsg.classroom?.classSection?.name ?? null;
              authorizedPersonalFile = stuEnrollments.some(
                (enr) =>
                  cls?.name === enr.className &&
                  (!secName || secName === enr.sectionName) &&
                  isStudentInAssignmentAudience({
                    classroomId: targetAsg.classroomId,
                    studentId: enr.studentId,
                    audiences: targetAsg.audiences,
                  }),
              );
            }
          }
          if (!authorizedPersonalFile) {
            const targetStudentId =
              scope.accessMode === "LINKED_GUARDIAN" ? studentIds[0] : undefined;
            const personalCourses =
              studentIds.length > 0
                ? await getPersonallyEnrolledCourseScopes(tx, scope, targetStudentId)
                : [];
            const mat = await tx.learningMaterial.findFirst({
              where: {
                schoolId: scope.schoolId,
                fileAssetId: asset.id,
                status: "PUBLISHED",
                ...getPersonalMaterialScopeWhere(personalCourses),
              },
              select: { id: true },
            });
            authorizedPersonalFile = Boolean(mat);
          }
          if (!authorizedPersonalFile) {
            throw new LmsServiceError(
              "You are not authorized to open this private file.",
              403,
              "FORBIDDEN",
            );
          }
        }
      } else if (scope.accessMode === "TEACHER_ASSIGNED") {
        const [asgAtt, subAtt, mat, fb] = await Promise.all([
          tx.assignmentAttachment.findFirst({
            where: { schoolId: scope.schoolId, fileAssetId: asset.id },
            include: {
              assignment: {
                include: { classroom: { select: { classSectionId: true } } },
              },
            },
          }),
          tx.submissionAttachment.findFirst({
            where: { schoolId: scope.schoolId, fileAssetId: asset.id },
            include: {
              submission: {
                include: {
                  assignment: {
                    include: { classroom: { select: { classSectionId: true } } },
                  },
                },
              },
            },
          }),
          tx.learningMaterial.findFirst({
            where: { schoolId: scope.schoolId, fileAssetId: asset.id },
          }),
          tx.assignmentFeedback.findFirst({
            where: { schoolId: scope.schoolId, fileAssetId: asset.id },
            include: {
              submission: {
                include: {
                  assignment: {
                    include: { classroom: { select: { classSectionId: true } } },
                  },
                },
              },
            },
          }),
        ]);
        const targetAssignment =
          asgAtt?.assignment ?? subAtt?.submission.assignment ?? fb?.submission.assignment ?? null;
        if (targetAssignment) {
          await assertTeacherAssignedToLmsScope(tx, scope, {
            branchId: targetAssignment.branchId,
            academicSessionId: targetAssignment.academicSessionId,
            academicClassId: targetAssignment.academicClassId,
            classSectionId: targetAssignment.classroom?.classSectionId,
            subjectId: targetAssignment.subjectId,
          });
        } else if (mat) {
          if (mat.uploadedByEmpId !== scope.employeeId) {
            await assertTeacherAssignedToLmsScope(tx, scope, {
              branchId: mat.branchId,
              subjectId: mat.subjectId,
            });
          }
        } else if (!asset.storageKey.includes("/submissions/")) {
          // Unlinked teacher upload draft belonging to this branch
          assertLmsBranchAuthorized(scope, asset.branchId);
        } else {
          // Legacy submission stored inside SubmissionRevision JSON without SubmissionAttachment row
          const legacyRevs = await tx.submissionRevision.findMany({
            where: { schoolId: scope.schoolId },
            select: { attachmentIds: true, submissionId: true },
            take: 250,
          });
          const matchRev = legacyRevs.find(
            (r) => Array.isArray(r.attachmentIds) && (r.attachmentIds as unknown[]).includes(asset.id),
          );
          if (!matchRev) {
            throw new LmsServiceError("Submission file access denied.", 403, "FORBIDDEN");
          }
          const sub = await tx.assignmentSubmission.findFirst({
            where: { id: matchRev.submissionId, schoolId: scope.schoolId },
            include: {
              assignment: { include: { classroom: { select: { classSectionId: true } } } },
            },
          });
          if (!sub) throw new LmsServiceError("Forbidden.", 403, "FORBIDDEN");
          await assertTeacherAssignedToLmsScope(tx, scope, {
            branchId: sub.assignment.branchId,
            academicSessionId: sub.assignment.academicSessionId,
            academicClassId: sub.assignment.academicClassId,
            classSectionId: sub.assignment.classroom?.classSectionId,
            subjectId: sub.assignment.subjectId,
          });
        }
      }

      const slice = await readLmsPrivateRangeSlice({
        schoolId: scope.schoolId,
        storageKey: asset.storageKey,
        rangeHeader,
      });
      return {
        ...slice,
        mimeType: asset.mimeType,
        originalFilename: asset.originalFilename,
      };
    },
    {
      allowTeacherAssignedScope: true,
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
    },
  );
}

export async function streamPrivateLmsMaterialRange(
  materialId: string,
  rangeHeader?: string | null,
  studentId?: string,
) {
  return runLmsTransaction(
    ["study_materials.view", "school.lms.view"],
    async (tx, scope) => {
      const isPersonalAccess =
        scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN";
      const personalCourses = isPersonalAccess
        ? await getPersonallyEnrolledCourseScopes(tx, scope, studentId)
        : null;
      const material = await tx.learningMaterial.findFirst({
        where: {
          id: materialId,
          schoolId: scope.schoolId,
          ...(isPersonalAccess
            ? {
                status: "PUBLISHED",
                ...getPersonalMaterialScopeWhere(personalCourses ?? []),
              }
            : {}),
        },
        include: { fileAsset: true },
      });
      if (!material || !material.fileAsset) {
        throw new LmsServiceError(
          "Requested private learning material file not found.",
          404,
          "NOT_FOUND",
        );
      }
      const slice = await readLmsPrivateRangeSlice({
        schoolId: scope.schoolId,
        storageKey: material.fileAsset.storageKey,
        rangeHeader,
      });
      return {
        ...slice,
        mimeType: material.fileAsset.mimeType,
        originalFilename: material.fileAsset.originalFilename,
      };
    },
    {
      allowTeacherAssignedScope: true,
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
    },
  );
}

export async function listLessonPlans() {
  return listLessonPlansForAccess(false);
}

export async function listTeacherLessonPlans() {
  return listLessonPlansForAccess(true);
}

export async function listTeacherLessonPlanAssignments() {
  return runLmsTransaction(
    ["school.lms.lesson_plans.manage"],
    async (tx, scope) => {
      if (!scope.employeeId) {
        throw new LmsServiceError("Teacher employee profile required.", 403, "TEACHER_REQUIRED");
      }
      const today = getSchoolCalendarDate(scope.timezone);
      const assignments = await tx.teacherAcademicAssignment.findMany({
        where: {
          schoolId: scope.schoolId,
          employeeId: scope.employeeId,
          status: "ACTIVE",
          ...(scope.activeAcademicSessionId
            ? { academicSessionId: scope.activeAcademicSessionId }
            : {}),
          ...(scope.activeBranchId ? { branchId: scope.activeBranchId } : {}),
          effectiveFrom: { lte: today },
          OR: [{ effectiveTo: null }, { effectiveTo: { gte: today } }],
        },
        select: {
          id: true,
          branchId: true,
          academicSessionId: true,
          academicClassId: true,
          sectionId: true,
          subjectId: true,
          academicClass: { select: { name: true } },
          section: { select: { name: true } },
          subject: { select: { code: true, name: true } },
          branch: { select: { name: true } },
          academicSession: { select: { name: true } },
        },
        orderBy: [
          { branch: { name: "asc" } },
          { academicClass: { name: "asc" } },
          { subject: { name: "asc" } },
        ],
        take: 201,
      });
      if (assignments.length > 200) {
        throw new LmsServiceError(
          "Too many active teaching assignments to display. Refine the selected branch or session.",
          422,
          "ASSIGNMENT_SCOPE_TOO_LARGE",
        );
      }
      return assignments;
    },
    { allowTeacherAssignedScope: true, forceTeacherAssignedScope: true },
  );
}

async function listLessonPlansForAccess(teacherOnly: boolean) {
  return runLmsTransaction(
    ["school.lms.view", "school.lms.lesson_plans.manage"],
    async (tx, scope) => {
      if (teacherOnly && !scope.employeeId) {
        throw new LmsServiceError("Teacher employee profile required.", 403, "TEACHER_REQUIRED");
      }
      if (!teacherOnly) {
        return tx.teacherLessonPlan.findMany({
          where: {
            schoolId: scope.schoolId,
            ...(scope.accessMode === "TEACHER_ASSIGNED" && scope.employeeId
              ? { employeeId: scope.employeeId }
              : {}),
          },
          include: {
            subject: { select: { id: true, name: true, code: true } },
            academicClass: { select: { id: true, name: true } },
            activities: { orderBy: { displayOrder: "asc" } },
          },
          orderBy: [{ plannedDate: "desc" }],
          take: 100,
        });
      }

      const today = getSchoolCalendarDate(scope.timezone);
      const assignments = await tx.teacherAcademicAssignment.findMany({
        where: {
          schoolId: scope.schoolId,
          employeeId: scope.employeeId!,
          branchId: {
            in: scope.activeBranchId ? [scope.activeBranchId] : scope.authorizedBranchIds,
          },
          ...(scope.activeAcademicSessionId
            ? { academicSessionId: scope.activeAcademicSessionId }
            : {}),
          status: "ACTIVE",
          effectiveFrom: { lte: today },
          OR: [{ effectiveTo: null }, { effectiveTo: { gte: today } }],
        },
        select: {
          branchId: true,
          academicSessionId: true,
          academicClassId: true,
          sectionId: true,
          subjectId: true,
          effectiveFrom: true,
          effectiveTo: true,
        },
        take: 501,
      });
      if (assignments.length > 500) {
        throw new LmsServiceError(
          "Too many active teaching assignments to safely filter lesson plans.",
          422,
          "ASSIGNMENT_SCOPE_TOO_LARGE",
        );
      }
      if (assignments.length === 0) return [];

      const plans = await tx.teacherLessonPlan.findMany({
        where: {
          schoolId: scope.schoolId,
          employeeId: scope.employeeId!,
          branchId: { in: Array.from(new Set(assignments.map((item) => item.branchId))) },
          ...(scope.activeAcademicSessionId
            ? { academicSessionId: scope.activeAcademicSessionId }
            : {}),
        },
        include: {
          subject: { select: { id: true, name: true, code: true } },
          academicClass: { select: { id: true, name: true } },
          classSection: { select: { id: true, name: true } },
          activities: { orderBy: { displayOrder: "asc" } },
        },
        orderBy: [{ plannedDate: "desc" }],
        take: 101,
      });
      if (plans.length > 100) {
        throw new LmsServiceError(
          "Too many lesson plans to display in one view. Refine the selected branch or session.",
          422,
          "LESSON_PLAN_SCOPE_TOO_LARGE",
        );
      }
      return plans.filter((plan) =>
        assignments.some(
          (assignment) =>
            assignment.branchId === plan.branchId &&
            assignment.academicSessionId === plan.academicSessionId &&
            assignment.academicClassId === plan.academicClassId &&
            assignment.subjectId === plan.subjectId &&
            (assignment.sectionId === plan.classSectionId ||
              (assignment.sectionId === null && plan.classSectionId !== null)) &&
            assignment.effectiveFrom <= plan.plannedDate &&
            (assignment.effectiveTo === null || assignment.effectiveTo >= plan.plannedDate),
        ),
      );
    },
    {
      allowTeacherAssignedScope: true,
      ...(teacherOnly ? { forceTeacherAssignedScope: true } : {}),
    },
  );
}

export async function updateTeacherLessonPlanDraft(lessonPlanId: string, rawInput: unknown) {
  const partialSchema = createLessonPlanSchema.partial();
  const input = partialSchema.parse(rawInput);
  return runLmsTransaction(
    ["school.lms.lesson_plans.manage"],
    async (tx, scope) => {
      if (!scope.employeeId) {
        throw new LmsServiceError("Teacher employee profile required.", 403, "TEACHER_REQUIRED");
      }
      const existing = await tx.teacherLessonPlan.findFirst({
        where: { id: lessonPlanId, schoolId: scope.schoolId, employeeId: scope.employeeId },
      });
      if (!existing) throw new LmsServiceError("Lesson plan not found.", 404, "NOT_FOUND");
      if (existing.status !== "DRAFT" && existing.status !== "CHANGES_REQUESTED") {
        throw new LmsServiceError(
          `Only draft or changes-requested lesson plans can be edited (current: ${existing.status}).`,
          409,
          "LESSON_PLAN_LOCKED",
        );
      }
      await assertLmsBranchAuthorized(scope, existing.branchId);
      await requireUnlockedLmsSession(tx, scope.schoolId, existing.academicSessionId);

      const nextTitle =
        input.chapterTitle && input.topicTitle
          ? `${sanitizeLmsRichText(input.chapterTitle)} — ${sanitizeLmsRichText(input.topicTitle)}`.slice(0, 180)
          : input.topicTitle
            ? sanitizeLmsRichText(input.topicTitle).slice(0, 180)
            : existing.title;

      const updated = await tx.teacherLessonPlan.update({
        where: { id_schoolId: { id: existing.id, schoolId: scope.schoolId } },
        data: {
          ...(input.plannedDateIso ? { plannedDate: new Date(input.plannedDateIso) } : {}),
          title: nextTitle,
          ...(input.objectives
            ? { objectives: input.objectives.map((o) => sanitizeLmsRichText(o)).join("\n") }
            : {}),
          ...(input.teachingMethod
            ? { teachingMethod: sanitizeLmsRichText(input.teachingMethod).slice(0, 160) }
            : {}),
          ...(input.assessmentStrategy !== undefined
            ? {
                assessmentNotes: input.assessmentStrategy
                  ? sanitizeLmsRichText(input.assessmentStrategy).slice(0, 400)
                  : null,
              }
            : {}),
          ...(input.status === "SUBMITTED" ? { status: "SUBMITTED" } : {}),
        },
        include: {
          subject: { select: { id: true, name: true, code: true } },
          academicClass: { select: { id: true, name: true } },
          classSection: { select: { id: true, name: true } },
          activities: { orderBy: { displayOrder: "asc" } },
        },
      });
      if (input.activities) {
        await tx.lessonPlanActivity.deleteMany({
          where: { schoolId: scope.schoolId, lessonPlanId: existing.id },
        });
        if (input.activities.length > 0) {
          await tx.lessonPlanActivity.createMany({
            data: input.activities.map((activity, index) => ({
              schoolId: scope.schoolId,
              lessonPlanId: existing.id,
              title: sanitizeLmsRichText(activity).slice(0, 180),
              durationMins: 15,
              displayOrder: index + 1,
            })),
          });
        }
      }
      await recordLmsAudit(tx, scope, {
        action: "lms.lesson_plan.updated",
        entityType: "TeacherLessonPlan",
        entityId: updated.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return tx.teacherLessonPlan.findFirstOrThrow({
        where: { id: updated.id, schoolId: scope.schoolId },
        include: {
          subject: { select: { id: true, name: true, code: true } },
          academicClass: { select: { id: true, name: true } },
          classSection: { select: { id: true, name: true } },
          activities: { orderBy: { displayOrder: "asc" } },
        },
      });
    },
    { allowTeacherAssignedScope: true, forceTeacherAssignedScope: true },
  );
}

export async function createOrTransitionLessonPlan(
  rawInput: unknown,
  review?: {
    lessonPlanId: string;
    action: "SUBMIT" | "REQUEST_CHANGES" | "APPROVE" | "COMPLETE" | "RESCHEDULE";
    comments?: string;
    requiresApproval?: boolean;
  },
) {
  return createOrTransitionLessonPlanForAccess(rawInput, review, false);
}

export async function createOrTransitionTeacherLessonPlan(
  rawInput: unknown,
  review?: {
    lessonPlanId: string;
    action: "SUBMIT" | "REQUEST_CHANGES" | "APPROVE" | "COMPLETE" | "RESCHEDULE";
    comments?: string;
    requiresApproval?: boolean;
  },
) {
  return createOrTransitionLessonPlanForAccess(rawInput, review, true);
}

async function createOrTransitionLessonPlanForAccess(
  rawInput: unknown,
  review:
    | {
        lessonPlanId: string;
        action: "SUBMIT" | "REQUEST_CHANGES" | "APPROVE" | "COMPLETE" | "RESCHEDULE";
        comments?: string;
        requiresApproval?: boolean;
      }
    | undefined,
  teacherOnly: boolean,
) {
  if (review) {
    const isApproval = review.action === "APPROVE" || review.action === "REQUEST_CHANGES";
    if (teacherOnly && isApproval) {
      throw new LmsServiceError(
        "Teacher lesson plans must be reviewed by an authorized approver.",
        403,
        "FORBIDDEN",
      );
    }
    return runLmsTransaction(
      [isApproval ? "school.lms.lesson_plans.approve" : "school.lms.lesson_plans.manage"],
      async (tx, scope) => {
        const plan = await tx.teacherLessonPlan.findFirst({
          where: { id: review.lessonPlanId, schoolId: scope.schoolId },
        });
        if (!plan) throw new LmsServiceError("Lesson plan not found.", 404, "NOT_FOUND");
        if (isApproval && scope.employeeId && plan.employeeId === scope.employeeId) {
          throw new LmsServiceError(
            "Lesson plan authors cannot approve or request changes on their own plans.",
            403,
            "SELF_REVIEW_FORBIDDEN",
          );
        }
        const teacherAuthorContext = teacherOnly || scope.accessMode === "TEACHER_ASSIGNED";
        if (teacherAuthorContext) {
          if (!scope.employeeId || plan.employeeId !== scope.employeeId) {
            throw new LmsServiceError("Lesson plan not found.", 404, "NOT_FOUND");
          }
          await assertLmsBranchAuthorized(scope, plan.branchId);
          await requireUnlockedLmsSession(tx, scope.schoolId, plan.academicSessionId);
          const today = getSchoolCalendarDate(scope.timezone);
          await assertTeacherAssignedToLmsScope(tx, scope, {
            branchId: plan.branchId,
            academicSessionId: plan.academicSessionId,
            academicClassId: plan.academicClassId,
            classSectionId: plan.classSectionId,
            assignmentDate: today,
            subjectId: plan.subjectId,
          });
          await assertTeacherAssignedToLmsScope(tx, scope, {
            branchId: plan.branchId,
            academicSessionId: plan.academicSessionId,
            academicClassId: plan.academicClassId,
            classSectionId: plan.classSectionId,
            assignmentDate: plan.plannedDate,
            subjectId: plan.subjectId,
          });
        }
        const nextStatus = resolveLessonPlanNextStatus({
          currentStatus: plan.status,
          requestedAction: review.action,
          approvalWorkflowEnabled: teacherAuthorContext ? true : (review.requiresApproval ?? true),
        });
        const updated = await tx.teacherLessonPlan.update({
          where: { id_schoolId: { id: plan.id, schoolId: scope.schoolId } },
          data: {
            status: nextStatus,
            reviewerComments: review.comments
              ? sanitizeLmsRichText(review.comments).slice(0, 400)
              : plan.reviewerComments,
            approvedByUserId: nextStatus === "APPROVED" ? scope.actorId : plan.approvedByUserId,
            completedAt: nextStatus === "COMPLETED" ? new Date() : plan.completedAt,
          },
        });
        await recordLmsAudit(tx, scope, {
          action: `lms.lesson_plan.${nextStatus.toLowerCase()}`,
          entityType: "TeacherLessonPlan",
          entityId: updated.id,
        });
        await invalidateLmsCaches(scope.schoolId);
        return updated;
      },
      {
        allowTeacherAssignedScope: !isApproval,
        ...(teacherOnly ? { forceTeacherAssignedScope: true } : {}),
      },
    );
  }

  return runLmsTransaction(
    ["school.lms.lesson_plans.manage"],
    async (tx, scope) => {
      const input = createLessonPlanSchema.parse(rawInput);
      if (
        teacherOnly &&
        (!input.requiresApproval ||
          (input.status !== "DRAFT" && input.status !== "SUBMITTED") ||
          !input.academicClassId)
      ) {
        throw new LmsServiceError(
          "Teacher lesson plans must be saved as drafts or submitted for review with an assigned class.",
          400,
          "INVALID_LESSON_PLAN",
        );
      }
      let branchId: string | null = scope.activeBranchId ?? scope.authorizedBranchIds[0] ?? null;
      if (!branchId && input.academicClassId) {
        const clsBranch = await tx.academicClass.findFirst({
          where: { id: input.academicClassId, schoolId: scope.schoolId },
          select: { branchId: true },
        });
        branchId = clsBranch?.branchId ?? null;
      }
      if (!branchId) throw new LmsServiceError("Branch context required.", 400, "BRANCH_REQUIRED");
      if (!scope.employeeId)
        throw new LmsServiceError("Teacher employee profile required.", 403, "TEACHER_REQUIRED");
      if (
        (teacherOnly || scope.accessMode === "TEACHER_ASSIGNED") &&
        (!scope.activeAcademicSessionId ||
          input.academicSessionId !== scope.activeAcademicSessionId)
      ) {
        throw new LmsServiceError(
          "Select an active academic session before creating a lesson plan.",
          409,
          "ACADEMIC_SESSION_MISMATCH",
        );
      }
      await requireUnlockedLmsSession(tx, scope.schoolId, input.academicSessionId);
      const academicClassId =
        input.academicClassId ??
        (
          await tx.academicClass.findFirstOrThrow({
            where: { schoolId: scope.schoolId },
            select: { id: true },
          })
        ).id;
      await assertLmsBranchAuthorized(scope, branchId);
      const plannedDate = new Date(input.plannedDateIso);
      const teacherAuthorContext = teacherOnly || scope.accessMode === "TEACHER_ASSIGNED";
      if (
        teacherAuthorContext &&
        (!input.requiresApproval ||
          (input.status !== "DRAFT" && input.status !== "SUBMITTED") ||
          !input.academicClassId)
      ) {
        throw new LmsServiceError(
          "Teacher lesson plans must be saved as drafts or submitted for review with an assigned class.",
          400,
          "INVALID_LESSON_PLAN",
        );
      }
      if (teacherAuthorContext) {
        const today = getSchoolCalendarDate(scope.timezone);
        await assertTeacherAssignedToLmsScope(tx, scope, {
          branchId,
          academicSessionId: input.academicSessionId,
          academicClassId,
          classSectionId: input.classSectionId,
          assignmentDate: today,
          subjectId: input.subjectId,
        });
      }
      await assertTeacherAssignedToLmsScope(tx, scope, {
        branchId,
        academicSessionId: input.academicSessionId,
        academicClassId,
        classSectionId: input.classSectionId,
        assignmentDate: plannedDate,
        subjectId: input.subjectId,
      });

      const created = await tx.teacherLessonPlan.create({
        data: {
          schoolId: scope.schoolId,
          branchId,
          academicSessionId: input.academicSessionId,
          employeeId: scope.employeeId,
          academicClassId,
          classSectionId: input.classSectionId ?? null,
          subjectId: input.subjectId,
          planGranularity: input.planType,
          plannedDate,
          title:
            `${sanitizeLmsRichText(input.chapterTitle)} — ${sanitizeLmsRichText(input.topicTitle)}`.slice(
              0,
              180,
            ),
          objectives: input.objectives.map((o) => sanitizeLmsRichText(o)).join("\n"),
          teachingMethod: sanitizeLmsRichText(input.teachingMethod).slice(0, 160),
          assessmentNotes: input.assessmentStrategy
            ? sanitizeLmsRichText(input.assessmentStrategy).slice(0, 400)
            : null,
          status: input.requiresApproval
            ? input.status
            : input.status === "SUBMITTED"
              ? "APPROVED"
              : input.status,
        },
      });
      if (input.activities.length > 0) {
        await tx.lessonPlanActivity.createMany({
          data: input.activities.map((activity, index) => ({
            schoolId: scope.schoolId,
            lessonPlanId: created.id,
            title: sanitizeLmsRichText(activity).slice(0, 180),
            durationMins: 15,
            displayOrder: index + 1,
          })),
        });
      }
      await recordLmsAudit(tx, scope, {
        action: "lms.lesson_plan.created",
        entityType: "TeacherLessonPlan",
        entityId: created.id,
      });
      await invalidateLmsCaches(scope.schoolId);
      return tx.teacherLessonPlan.findFirstOrThrow({
        where: { id: created.id, schoolId: scope.schoolId },
        include: { activities: { orderBy: { displayOrder: "asc" } } },
      });
    },
    {
      allowTeacherAssignedScope: true,
      ...(teacherOnly ? { forceTeacherAssignedScope: true } : {}),
    },
  );
}
