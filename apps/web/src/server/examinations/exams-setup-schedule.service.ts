import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  allocateExaminationSeating,
  assertValidExamLifecycleTransition,
  countCandidatesInScheduleScope,
  createAdmitCardQrHash,
  createTermSchema,
  createExamTypeSchema,
  createExaminationSchema,
  evaluateExamCandidateEligibility,
  examScheduleEntrySchema,
  gradingScaleSchema,
  hashSnapshotObject,
  renderAdmitCardPdfBuffer,
  renderSeatingPlanPdfBuffer,
  solveExaminationSchedule,
  validateExamScheduleEntries,
  validateGradingScaleBands,
  validateInvigilatorAssignment,
  validateSubjectAssessmentComponents,
  verifyAdmitCardQrHash,
  type ExaminationLifecycleStatus,
} from "@arclivo/examinations";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { getPrismaClient } from "@arclivo/database/client";
import {
  ExaminationsServiceError,
  assertExaminationBranchAuthorized,
  assertExaminationStudentScope,
  getExaminationQrSigningSecret,
  invalidateExaminationCaches,
  nextExaminationSequenceNumber,
  readExaminationsPrivateFileByStorageKey,
  recordExaminationAudit,
  requireUnlockedExaminationSession,
  runExaminationsTransaction,
  saveExaminationsPrivateFile,
} from "./examinations-auth";

const termInputSchema = createTermSchema;
const examTypeInputSchema = createExamTypeSchema;

const scheduleSaveInputSchema = z.object({
  changeSummary: z.string().trim().max(400).optional(),
  entries: z.array(examScheduleEntrySchema).min(1),
});

const autoScheduleInputSchema = z.object({
  availableDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).min(1),
  dailySlots: z
    .array(
      z.object({
        slotLabel: z.string().trim().min(1).max(32),
        startMinute: z.number().int().min(360).max(1200),
        endMinute: z.number().int().min(420).max(1320),
      }),
    )
    .min(1),
  defaultDurationMinutes: z.number().int().min(15).max(360).default(180),
});

const invigilatorAssignSchema = z.object({
  scheduleId: z.string().uuid(),
  roomId: z.string().uuid(),
  employeeId: z.string().uuid(),
  dutyRole: z.enum(["PRIMARY", "ADDITIONAL", "SUPERVISOR", "COORDINATOR", "SUBSTITUTE"]).default("PRIMARY"),
  notes: z.string().trim().max(300).optional(),
});

const roomConfigSchema = z.object({
  classroomId: z.string().uuid(),
  examCapacity: z.number().int().min(1).max(500),
  rowsCount: z.number().int().min(1).max(50).default(5),
  columnsCount: z.number().int().min(1).max(50).default(6),
  accessibleSeats: z.number().int().min(0).max(100).default(0),
  isAvailableForExam: z.boolean().default(true),
  notes: z.string().trim().max(300).optional(),
});

export async function listAcademicTerms(filters?: { academicSessionId?: string }) {
  return runExaminationsTransaction(
    ["examinations.view", "school.exams.view", "school.results.view.own", "school.results.view.linked"],
    async (tx, scope) => {
      const sessionId = filters?.academicSessionId ?? scope.activeAcademicSessionId ?? undefined;
      return tx.academicTerm.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(sessionId ? { academicSessionId: sessionId } : {}),
        },
        include: { academicSession: { select: { id: true, name: true, isLocked: true } } },
        orderBy: [{ displayOrder: "asc" }, { startDate: "asc" }],
      });
    },
    {
      requireFeatureKey: "examinations",
      allowSuspendedSchoolReadOnly: true,
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
    },
  );
}

export async function createAcademicTerm(rawInput: unknown) {
  const input = termInputSchema.parse(rawInput);
  if (input.endDate < input.startDate) {
    throw new ExaminationsServiceError("Term end date must not precede start date.", 400, "INVALID_DATE_RANGE");
  }
  const term = await runExaminationsTransaction(
    ["examinations.manage", "school.exams.configure"],
    async (tx, scope) => {
      await requireUnlockedExaminationSession(tx, scope.schoolId, input.academicSessionId);
      const created = await tx.academicTerm.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          academicSessionId: input.academicSessionId,
          code: input.code.toUpperCase(),
          name: input.name,
          startDate: new Date(`${input.startDate}T00:00:00.000Z`),
          endDate: new Date(`${input.endDate}T00:00:00.000Z`),
          displayOrder: input.displayOrder,
          applicableGradeIds: input.applicableGradeIds as unknown as object,
          resultWeightBps: input.resultWeightBps,
          status: "ACTIVE",
        },
      });
      await recordExaminationAudit(tx, scope, {
        action: "ACADEMIC_TERM_CREATED",
        entityType: "AcademicTerm",
        entityId: created.id,
        metadata: { code: created.code, resultWeightBps: created.resultWeightBps },
      });
      return { created, schoolId: scope.schoolId };
    },
    { requireFeatureKey: "examinations" },
  );
  await invalidateExaminationCaches(term.schoolId);
  return term.created;
}

export async function listExaminationTypes() {
  return runExaminationsTransaction(
    ["examinations.view", "school.exams.view"],
    async (tx, scope) =>
      tx.examinationType.findMany({
        where: { schoolId: scope.schoolId, isActive: true },
        orderBy: { name: "asc" },
      }),
    { requireFeatureKey: "examinations", allowSuspendedSchoolReadOnly: true },
  );
}

export async function createExaminationType(rawInput: unknown) {
  const input = examTypeInputSchema.parse(rawInput);
  const res = await runExaminationsTransaction(
    ["examinations.manage", "school.exams.configure"],
    async (tx, scope) => {
      const created = await tx.examinationType.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          code: input.code.toUpperCase(),
          name: input.name,
          description: input.description ?? null,
          defaultPattern: input.defaultPattern,
          contributesToAnnual: input.contributesToAnnual,
          defaultWeightBps: input.defaultWeightBps,
          applicableGradeIds: input.applicableGradeIds as unknown as object,
          isActive: true,
        },
      });
      await recordExaminationAudit(tx, scope, {
        action: "EXAMINATION_TYPE_CREATED",
        entityType: "ExaminationType",
        entityId: created.id,
        metadata: { code: created.code },
      });
      return { created, schoolId: scope.schoolId };
    },
    { requireFeatureKey: "examinations" },
  );
  await invalidateExaminationCaches(res.schoolId);
  return res.created;
}

export async function listGradingScales() {
  return runExaminationsTransaction(
    ["examinations.view", "school.exams.view", "school.exams.grading.manage"],
    async (tx, scope) =>
      tx.gradingScale.findMany({
        where: { schoolId: scope.schoolId, isActive: true },
        include: { bands: { orderBy: { displayOrder: "asc" } } },
        orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      }),
    { requireFeatureKey: "examinations", allowSuspendedSchoolReadOnly: true },
  );
}

export async function createGradingScale(rawInput: unknown) {
  const input = gradingScaleSchema.parse(rawInput);
  try {
    validateGradingScaleBands(input.bands);
  } catch (err) {
    throw new ExaminationsServiceError((err as Error).message, 400, "INVALID_GRADING_BANDS");
  }

  const res = await runExaminationsTransaction(
    "school.exams.grading.manage",
    async (tx, scope) => {
      const code = input.code.toUpperCase();
      const latest = await tx.gradingScale.findFirst({
        where: { schoolId: scope.schoolId, code },
        orderBy: { versionNumber: "desc" },
        select: { versionNumber: true },
      });
      if (input.isDefault) {
        await tx.gradingScale.updateMany({
          where: { schoolId: scope.schoolId, isDefault: true },
          data: { isDefault: false },
        });
      }
      const scale = await tx.gradingScale.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          code,
          name: input.name,
          description: input.description ?? null,
          versionNumber: (latest?.versionNumber ?? 0) + 1,
          scaleKind: input.scaleKind,
          isDefault: input.isDefault,
          isActive: true,
          bands: {
            create: input.bands.map((b) => ({
              id: randomUUID(),
              schoolId: scope.schoolId,
              gradeLabel: b.gradeLabel,
              minScore: b.minScore,
              maxScore: b.maxScore,
              maxExclusive: b.maxExclusive,
              gradePoint: b.gradePoint,
              description: b.description ?? null,
              isPassing: b.isPassing,
              displayOrder: b.displayOrder,
            })),
          },
        },
        include: { bands: { orderBy: { displayOrder: "asc" } } },
      });

      await recordExaminationAudit(tx, scope, {
        action: "GRADING_SCALE_CREATED",
        entityType: "GradingScale",
        entityId: scale.id,
        metadata: { code: scale.code, versionNumber: scale.versionNumber, bandCount: scale.bands.length },
      });
      return { scale, schoolId: scope.schoolId };
    },
    { requireFeatureKey: "examinations" },
  );
  await invalidateExaminationCaches(res.schoolId);
  return res.scale;
}

export async function listExaminations(filters?: { branchId?: string; academicSessionId?: string; status?: string }) {
  return runExaminationsTransaction(
    [
      "examinations.view",
      "school.exams.view",
      "marks.view",
      "school.exams.marks.view",
      "school.results.view.own",
      "school.results.view.linked",
    ],
    async (tx, scope) => {
      const isParentOrStudent = scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN";
      const sessionId = filters?.academicSessionId ?? scope.activeAcademicSessionId ?? undefined;
      const branchIdFilter =
        filters?.branchId ??
        (scope.branchScopeMode === "SINGLE_BRANCH" && scope.activeBranchId ? scope.activeBranchId : undefined);

      return tx.examination.findMany({
        where: {
          schoolId: scope.schoolId,
          archivedAt: null,
          ...(sessionId ? { academicSessionId: sessionId } : {}),
          ...(branchIdFilter ? { branchId: branchIdFilter } : {}),
          ...(filters?.status ? { status: filters.status as ExaminationLifecycleStatus } : {}),
          ...(isParentOrStudent
            ? {
                status: {
                  in: ["SCHEDULE_PUBLISHED", "IN_PROGRESS", "RESULT_PUBLISHED", "COMPLETED"],
                },
              }
            : {}),
        },
        include: {
          branch: { select: { id: true, code: true, name: true } },
          academicSession: { select: { id: true, name: true } },
          term: { select: { id: true, code: true, name: true } },
          examType: { select: { id: true, code: true, name: true } },
          _count: {
            select: { examSubjects: true, schedules: true, candidates: true, studentResults: true },
          },
        },
        orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
      });
    },
    {
      requireFeatureKey: "examinations",
      allowSuspendedSchoolReadOnly: true,
      allowTeacherAssignedScope: true,
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
    },
  );
}

export async function getExaminationDetail(examinationId: string, includeMarksReview = false) {
  return runExaminationsTransaction(
    ["examinations.view", "school.exams.view", "marks.view", "school.exams.marks.view"],
    async (tx, scope) => {
      const exam = await tx.examination.findFirst({
        where: { id: examinationId, schoolId: scope.schoolId },
        include: {
          branch: { select: { id: true, code: true, name: true } },
          academicSession: { select: { id: true, name: true, isLocked: true } },
          term: true,
          examType: true,
          gradingScale: { include: { bands: { orderBy: { displayOrder: "asc" } } } },
          policyVersion: true,
          examClasses: {
            include: {
              academicClass: { select: { id: true, code: true, name: true } },
              classSection: { select: { id: true, code: true, name: true } },
            },
          },
          examSubjects: {
            include: {
              academicClass: { select: { id: true, name: true } },
              subject: { select: { id: true, code: true, name: true } },
              components: { orderBy: { displayOrder: "asc" } },
            },
            orderBy: { displayOrder: "asc" },
          },
          scheduleVersions: { orderBy: { versionNumber: "desc" }, take: 5 },
          resultVersions: { orderBy: { versionNumber: "desc" }, take: 5 },
        },
      });
      if (!exam) {
        throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, exam.branchId);
      const mayReviewMarks = scope.accessMode !== "TEACHER_ASSIGNED" &&
        ["marks.approve", "school.exams.marks.approve", "school.exams.marks.reopen",
          "school.exams.results.calculate"].some((permission) => scope.permissions.has(permission));
      if (includeMarksReview && mayReviewMarks) {
        const marksSubmissions = await tx.marksSubmission.findMany({
          where: { schoolId: scope.schoolId, examinationId },
          orderBy: [{ status: "asc" }, { id: "asc" }],
          select: {
            id: true,
            status: true,
            subject: { select: { name: true } },
            academicClass: { select: { name: true } },
            classSection: { select: { name: true } },
            component: { select: { name: true } },
          },
        });
        return { ...exam, marksSubmissions };
      }
      return exam;
    },
    {
      requireFeatureKey: "examinations",
      allowSuspendedSchoolReadOnly: true,
      allowTeacherAssignedScope: true,
    },
  );
}

export async function createExamination(rawInput: unknown) {
  const input = createExaminationSchema.parse(rawInput);
  if (input.endDate < input.startDate) {
    throw new ExaminationsServiceError("Examination end date must not precede start date.", 400, "INVALID_DATE_RANGE");
  }

  for (const subj of input.subjects) {
    try {
      validateSubjectAssessmentComponents({
        subjectCode: subj.subjectId,
        subjectMaxMarks: subj.maxMarks,
        subjectPassingMarks: subj.passingMarks,
        components: subj.components,
        weightedComponentMode: input.pattern === "WEIGHTED_TERM",
      });
    } catch (err) {
      throw new ExaminationsServiceError((err as Error).message, 400, "INVALID_MARKING_SCHEME");
    }
  }

  const res = await runExaminationsTransaction(
    ["examinations.manage", "school.exams.create"],
    async (tx, scope) => {
      assertExaminationBranchAuthorized(scope, input.branchId);
      await requireUnlockedExaminationSession(tx, scope.schoolId, input.academicSessionId);

      // Ensure school has a default ExaminationPolicyVersion bound cleanly
      let policyVersion = await tx.examinationPolicyVersion.findFirst({
        where: { schoolId: scope.schoolId },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });
      if (!policyVersion) {
        const policy = await tx.examinationPolicy.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            code: "DEFAULT",
            name: "Standard School Examination Policy",
            isDefault: true,
          },
        });
        policyVersion = await tx.examinationPolicyVersion.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            policyId: policy.id,
            versionNumber: 1,
          },
        });
      }

      const examinationId = randomUUID();
      const created = await tx.examination.create({
        data: {
          id: examinationId,
          schoolId: scope.schoolId,
          branchId: input.branchId,
          academicSessionId: input.academicSessionId,
          termId: input.termId ?? null,
          examTypeId: input.examTypeId,
          gradingScaleId: input.gradingScaleId ?? null,
          policyVersionId: policyVersion.id,
          code: input.code.toUpperCase(),
          name: input.name,
          pattern: input.pattern,
          status: "CONFIGURED",
          startDate: new Date(`${input.startDate}T00:00:00.000Z`),
          endDate: new Date(`${input.endDate}T00:00:00.000Z`),
          resultWeightBps: input.resultWeightBps,
          contributesToResult: input.contributesToResult,
          rankingEnabled: input.rankingEnabled,
          instructions: input.instructions ?? null,
          createdByUserId: scope.actorId,
          examClasses: {
            create: input.classes.map((c) => ({
              id: randomUUID(),
              schoolId: scope.schoolId,
              academicClassId: c.academicClassId,
              classSectionId: c.classSectionId ?? null,
              gradeLevelId: c.gradeLevelId ?? null,
              streamId: c.streamId ?? null,
            })),
          },
          examSubjects: {
            create: input.subjects.map((s, idx) => ({
              id: randomUUID(),
              schoolId: scope.schoolId,
              academicClassId: s.academicClassId,
              subjectId: s.subjectId,
              teachingGroupId: s.teachingGroupId ?? null,
              gradingScaleId: input.gradingScaleId ?? null,
              maxMarks: s.maxMarks,
              passingMarks: s.passingMarks,
              isCompulsory: s.isCompulsory,
              requiresComponentPass: s.requiresComponentPass,
              weightBps: s.weightBps,
              displayOrder: idx + 1,
              components: {
                create: s.components.map((comp, cIdx) => ({
                  id: randomUUID(),
                  schoolId: scope.schoolId,
                  code: comp.code.toUpperCase(),
                  name: comp.name,
                  kind: comp.kind,
                  maxMarks: comp.maxMarks,
                  passingMarks: comp.passingMarks ?? null,
                  allowNegative: comp.allowNegative,
                  weightBps: comp.weightBps,
                  displayOrder: cIdx + 1,
                })),
              },
            })),
          },
        },
        include: { examClasses: true, examSubjects: { include: { components: true } } },
      });

      await recordExaminationAudit(tx, scope, {
        action: "EXAMINATION_CREATED",
        entityType: "Examination",
        entityId: created.id,
        metadata: { code: created.code, subjectCount: created.examSubjects.length },
      });
      return { created, schoolId: scope.schoolId };
    },
    { requireFeatureKey: "examinations", requestedBranchId: input.branchId },
  );

  await invalidateExaminationCaches(res.schoolId);
  return res.created;
}

export async function updateExaminationStatus(
  examinationId: string,
  targetStatus: ExaminationLifecycleStatus,
) {
  const res = await runExaminationsTransaction(
    ["examinations.manage", "school.exams.configure"],
    async (tx, scope) => {
      const exam = await tx.examination.findFirst({
        where: { id: examinationId, schoolId: scope.schoolId },
      });
      if (!exam) {
        throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, exam.branchId);
      try {
        assertValidExamLifecycleTransition(exam.status, targetStatus);
      } catch (err) {
        throw new ExaminationsServiceError((err as Error).message, 409, "INVALID_LIFECYCLE_TRANSITION");
      }

      if (targetStatus === "RESULT_PUBLISHED") {
        const hasApprovedVersion = await tx.resultVersion.findFirst({
          where: { schoolId: scope.schoolId, examinationId: exam.id, status: "APPROVED" },
          select: { id: true },
        });
        if (!hasApprovedVersion) {
          throw new ExaminationsServiceError(
            "Cannot move examination to RESULT_PUBLISHED without an approved result version.",
            409,
            "APPROVAL_REQUIRED",
          );
        }
      }

      const updated = await tx.examination.update({
        where: { id: exam.id },
        data: { status: targetStatus },
      });

      await recordExaminationAudit(tx, scope, {
        action: "EXAMINATION_STATUS_CHANGED",
        entityType: "Examination",
        entityId: exam.id,
        metadata: { from: exam.status, to: targetStatus },
      });
      return { updated, schoolId: scope.schoolId };
    },
    { requireFeatureKey: "examinations" },
  );
  await invalidateExaminationCaches(res.schoolId);
  return res.updated;
}

export async function saveExaminationScheduleDraft(examinationId: string, rawInput: unknown) {
  const input = scheduleSaveInputSchema.parse(rawInput);

  const res = await runExaminationsTransaction(
    ["examinations.manage", "school.exams.schedule"],
    async (tx, scope) => {
      const exam = await tx.examination.findFirst({
        where: { id: examinationId, schoolId: scope.schoolId },
      });
      if (!exam) {
        throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, exam.branchId);
      await requireUnlockedExaminationSession(tx, scope.schoolId, exam.academicSessionId);

      // Load configured holidays, candidate scopes, and active schedules for strict validation
      const classIds = [...new Set(input.entries.map((entry) => entry.academicClassId))];
      const sectionIds = [...new Set(input.entries.flatMap((entry) => entry.classSectionId ? [entry.classSectionId] : []))];
      const examinationSubjectIds = [...new Set(input.entries.map((entry) => entry.examinationSubjectId))];
      const [holidays, rooms, candidateRoster, academicClasses, classSections, configuredSubjects, timetableEntries, existingPublishedSchedules] = await Promise.all([
        tx.academicHoliday.findMany({
          where: {
            schoolId: scope.schoolId,
            academicSessionId: exam.academicSessionId,
            isWorkingOverride: false,
            OR: [{ branchId: exam.branchId }, { branchId: null }],
          },
          select: { startDate: true, endDate: true },
        }),
        tx.examinationRoom.findMany({
          where: { schoolId: scope.schoolId, branchId: exam.branchId, isAvailableForExam: true },
          include: { classroom: { select: { name: true } } },
        }),
        tx.examinationCandidate.findMany({
          where: { schoolId: scope.schoolId, examinationId: exam.id, seatRequired: true },
          include: { studentEnrollment: { select: { className: true, sectionName: true } } },
        }),
        tx.academicClass.findMany({
          where: {
            schoolId: scope.schoolId,
            branchId: exam.branchId,
            academicSessionId: exam.academicSessionId,
            id: { in: classIds },
          },
          select: { id: true, name: true },
        }),
        tx.classSection.findMany({
          where: {
            schoolId: scope.schoolId,
            branchId: exam.branchId,
            academicSessionId: exam.academicSessionId,
            id: { in: sectionIds },
          },
          select: { id: true, academicClassId: true, name: true },
        }),
        tx.examinationSubject.findMany({
          where: { schoolId: scope.schoolId, examinationId: exam.id, id: { in: examinationSubjectIds } },
          select: { id: true, academicClassId: true, subjectId: true },
        }),
        tx.timetableEntry.findMany({
          where: {
            schoolId: scope.schoolId,
            academicSessionId: exam.academicSessionId,
            branchId: exam.branchId,
          },
          select: {
            academicClassId: true,
            weekday: true,
            startMinute: true,
            endMinute: true,
          },
        }),
        tx.examinationSchedule.findMany({
          where: {
            schoolId: scope.schoolId,
            branchId: exam.branchId,
            examinationId: { not: exam.id },
            examDate: { gte: exam.startDate, lte: exam.endDate },
            scheduleVersion: { is: { status: { in: ["APPROVED", "PUBLISHED"] } } },
          },
          select: {
            id: true,
            examinationSubjectId: true,
            academicClassId: true,
            classSectionId: true,
            subjectId: true,
            examinationRoomId: true,
            examDate: true,
            startMinute: true,
            endMinute: true,
          },
        }),
      ]);

      const holidayDates = new Set<string>();
      for (const h of holidays) {
        const cur = new Date(h.startDate);
        const end = new Date(h.endDate);
        while (cur <= end) {
          holidayDates.add(cur.toISOString().slice(0, 10));
          cur.setUTCDate(cur.getUTCDate() + 1);
        }
      }

      const roomsById = new Map(
        rooms.map((r) => [
          r.id,
          { roomId: r.id, roomName: r.classroom.name, examCapacity: r.examCapacity },
        ]),
      );

      const classById = new Map(academicClasses.map((item) => [item.id, item]));
      const sectionById = new Map(classSections.map((item) => [item.id, item]));
      const subjectById = new Map(configuredSubjects.map((item) => [item.id, item]));
      for (const entry of input.entries) {
        if (!classById.has(entry.academicClassId)) {
          throw new ExaminationsServiceError(
            "Schedule includes a class outside this examination branch/session.",
            400,
            "INVALID_SCHEDULE_CLASS",
          );
        }
        if (entry.classSectionId) {
          const section = sectionById.get(entry.classSectionId);
          if (!section || section.academicClassId !== entry.academicClassId) {
            throw new ExaminationsServiceError(
              "Schedule includes a section outside its selected class, branch, or session.",
              400,
              "INVALID_SCHEDULE_SECTION",
            );
          }
        }
        const configuredSubject = subjectById.get(entry.examinationSubjectId);
        if (
          !configuredSubject ||
          configuredSubject.academicClassId !== entry.academicClassId ||
          configuredSubject.subjectId !== entry.subjectId
        ) {
          throw new ExaminationsServiceError(
            "Schedule subject must match a subject configured for this examination and class.",
            400,
            "INVALID_SCHEDULE_SUBJECT",
          );
        }
      }
      const candidateScopes = candidateRoster.map((candidate) => ({
        className: candidate.studentEnrollment.className,
        sectionName: candidate.studentEnrollment.sectionName,
      }));

      // Expand regular weekday timetable overlaps cleanly onto the scheduled exam dates
      const blockedIntervals: Array<{
        academicClassId: string;
        dateIso: string;
        startMinute: number;
        endMinute: number;
      }> = [];
      for (const entry of input.entries) {
        const weekday = new Date(`${entry.examDate}T00:00:00.000Z`).getUTCDay();
        for (const tt of timetableEntries) {
          if (tt.academicClassId === entry.academicClassId && tt.weekday === weekday) {
            blockedIntervals.push({
              academicClassId: tt.academicClassId,
              dateIso: entry.examDate,
              startMinute: tt.startMinute,
              endMinute: tt.endMinute,
            });
          }
        }
      }

      const validation = validateExamScheduleEntries({
        entries: input.entries.map((e) => ({
          examinationSubjectId: e.examinationSubjectId,
          academicClassId: e.academicClassId,
          classSectionId: e.classSectionId ?? null,
          subjectId: e.subjectId,
          examinationRoomId: e.examinationRoomId ?? null,
          examDateIso: e.examDate,
          startMinute: e.startMinute,
          endMinute: e.endMinute,
          candidateCount: countCandidatesInScheduleScope(
            candidateScopes,
            classById.get(e.academicClassId)!.name,
            e.classSectionId ? sectionById.get(e.classSectionId)!.name : null,
          ),
        })),
        examStartDateIso: exam.startDate.toISOString().slice(0, 10),
        examEndDateIso: exam.endDate.toISOString().slice(0, 10),
        holidayDateIsos: holidayDates,
        roomsById,
        existingEntries: existingPublishedSchedules.map((entry) => ({
          id: entry.id,
          examinationSubjectId: entry.examinationSubjectId,
          academicClassId: entry.academicClassId,
          classSectionId: entry.classSectionId,
          subjectId: entry.subjectId,
          examinationRoomId: entry.examinationRoomId,
          examDateIso: entry.examDate.toISOString().slice(0, 10),
          startMinute: entry.startMinute,
          endMinute: entry.endMinute,
        })),
        regularTimetableBlockedIntervals: blockedIntervals,
      });

      if (!validation.valid) {
        throw new ExaminationsServiceError(
          `Examination schedule has ${validation.conflicts.length} conflict(s).`,
          409,
          "SCHEDULE_CONFLICTS",
          validation.conflicts,
        );
      }

      const prevVersion = await tx.examinationScheduleVersion.findFirst({
        where: { schoolId: scope.schoolId, examinationId: exam.id },
        orderBy: { versionNumber: "desc" },
      });
      const versionNumber = (prevVersion?.versionNumber ?? 0) + 1;

      const version = await tx.examinationScheduleVersion.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          examinationId: exam.id,
          versionNumber,
          status: "DRAFT",
          changeSummary: input.changeSummary ?? null,
        },
      });

      await tx.examinationSchedule.createMany({
        data: input.entries.map((e) => ({
          id: randomUUID(),
          schoolId: scope.schoolId,
          branchId: exam.branchId,
          examinationId: exam.id,
          scheduleVersionId: version.id,
          examinationSubjectId: e.examinationSubjectId,
          academicClassId: e.academicClassId,
          classSectionId: e.classSectionId ?? null,
          subjectId: e.subjectId,
          examinationRoomId: e.examinationRoomId ?? null,
          examDate: new Date(`${e.examDate}T00:00:00.000Z`),
          startMinute: e.startMinute,
          endMinute: e.endMinute,
          durationMinutes: e.endMinute - e.startMinute,
          sessionSlot: e.sessionSlot,
          instructions: e.instructions ?? null,
        })),
      });

      if (exam.status === "DRAFT" || exam.status === "CONFIGURED") {
        await tx.examination.update({
          where: { id: exam.id },
          data: { status: "SCHEDULED" },
        });
      }

      await recordExaminationAudit(tx, scope, {
        action: "EXAM_SCHEDULE_SAVED",
        entityType: "ExaminationScheduleVersion",
        entityId: version.id,
        metadata: { versionNumber, entriesCount: input.entries.length },
      });

      return { version, entriesCount: input.entries.length, schoolId: scope.schoolId };
    },
    { requireFeatureKey: "examinations" },
  );

  await invalidateExaminationCaches(res.schoolId);
  return { version: res.version, entriesCount: res.entriesCount };
}

export async function autoGenerateExaminationSchedule(examinationId: string, rawInput: unknown) {
  const input = autoScheduleInputSchema.parse(rawInput);

  return runExaminationsTransaction(
    ["examinations.manage", "school.exams.schedule"],
    async (tx, scope) => {
      const exam = await tx.examination.findFirst({
        where: { id: examinationId, schoolId: scope.schoolId },
        include: {
          examSubjects: true,
        },
      });
      if (!exam) {
        throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, exam.branchId);

      const [rooms, holidays, candidateCount] = await Promise.all([
        tx.examinationRoom.findMany({
          where: { schoolId: scope.schoolId, branchId: exam.branchId, isAvailableForExam: true },
          include: { classroom: { select: { name: true } } },
        }),
        tx.academicHoliday.findMany({
          where: { schoolId: scope.schoolId, academicSessionId: exam.academicSessionId, isWorkingOverride: false },
          select: { startDate: true, endDate: true },
        }),
        tx.examinationEligibility.count({
          where: { schoolId: scope.schoolId, examinationId: exam.id, eligible: true },
        }),
      ]);

      const holidayDates = new Set<string>();
      for (const h of holidays) {
        const cur = new Date(h.startDate);
        const end = new Date(h.endDate);
        while (cur <= end) {
          holidayDates.add(cur.toISOString().slice(0, 10));
          cur.setUTCDate(cur.getUTCDate() + 1);
        }
      }

      const solverOutcome = solveExaminationSchedule({
        subjectsToSchedule: exam.examSubjects.map((s) => ({
          examinationSubjectId: s.id,
          academicClassId: s.academicClassId,
          subjectId: s.subjectId,
          durationMinutes: input.defaultDurationMinutes,
          candidateCount: Math.max(candidateCount, 1),
        })),
        availableDates: input.availableDates,
        dailySlots: input.dailySlots.map((s) => ({
          sessionSlot: s.slotLabel,
          startMinute: s.startMinute,
          endMinute: s.endMinute,
        })),
        rooms: rooms.map((r) => ({
          roomId: r.id,
          roomName: r.classroom.name,
          examCapacity: r.examCapacity,
        })),
        examStartDateIso: exam.startDate.toISOString().slice(0, 10),
        examEndDateIso: exam.endDate.toISOString().slice(0, 10),
        holidayDateIsos: holidayDates,
      });

      return solverOutcome;
    },
    { requireFeatureKey: "examinations" },
  );
}

export async function publishExaminationScheduleVersion(
  examinationId: string,
  scheduleVersionId?: string,
) {
  const res = await runExaminationsTransaction(
    "school.exams.publish_schedule",
    async (tx, scope) => {
      const exam = await tx.examination.findFirst({
        where: { id: examinationId, schoolId: scope.schoolId },
      });
      if (!exam) {
        throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, exam.branchId);

      const version = scheduleVersionId
        ? await tx.examinationScheduleVersion.findFirst({
            where: { id: scheduleVersionId, schoolId: scope.schoolId, examinationId: exam.id },
          })
        : await tx.examinationScheduleVersion.findFirst({
            where: { schoolId: scope.schoolId, examinationId: exam.id },
            orderBy: { versionNumber: "desc" },
          });
      if (!version) {
        throw new ExaminationsServiceError("No schedule draft exists to publish.", 404, "SCHEDULE_NOT_FOUND");
      }

      const [versionSchedules, existingPublishedSchedules] = await Promise.all([
        tx.examinationSchedule.findMany({
          where: { schoolId: scope.schoolId, examinationId: exam.id, scheduleVersionId: version.id },
          select: {
            id: true,
            examinationSubjectId: true,
            academicClassId: true,
            classSectionId: true,
            subjectId: true,
            examinationRoomId: true,
            examDate: true,
            startMinute: true,
            endMinute: true,
          },
        }),
        tx.examinationSchedule.findMany({
          where: {
            schoolId: scope.schoolId,
            branchId: exam.branchId,
            examinationId: { not: exam.id },
            examDate: { gte: exam.startDate, lte: exam.endDate },
            scheduleVersion: { is: { status: { in: ["APPROVED", "PUBLISHED"] } } },
          },
          select: {
            id: true,
            examinationSubjectId: true,
            academicClassId: true,
            classSectionId: true,
            subjectId: true,
            examinationRoomId: true,
            examDate: true,
            startMinute: true,
            endMinute: true,
          },
        }),
      ]);
      if (versionSchedules.length === 0) {
        throw new ExaminationsServiceError("An empty timetable cannot be published.", 409, "EMPTY_SCHEDULE");
      }
      const validation = validateExamScheduleEntries({
        entries: versionSchedules.map((entry) => ({
          id: entry.id,
          examinationSubjectId: entry.examinationSubjectId,
          academicClassId: entry.academicClassId,
          classSectionId: entry.classSectionId,
          subjectId: entry.subjectId,
          examinationRoomId: entry.examinationRoomId,
          examDateIso: entry.examDate.toISOString().slice(0, 10),
          startMinute: entry.startMinute,
          endMinute: entry.endMinute,
        })),
        examStartDateIso: exam.startDate.toISOString().slice(0, 10),
        examEndDateIso: exam.endDate.toISOString().slice(0, 10),
        existingEntries: existingPublishedSchedules.map((entry) => ({
          id: entry.id,
          examinationSubjectId: entry.examinationSubjectId,
          academicClassId: entry.academicClassId,
          classSectionId: entry.classSectionId,
          subjectId: entry.subjectId,
          examinationRoomId: entry.examinationRoomId,
          examDateIso: entry.examDate.toISOString().slice(0, 10),
          startMinute: entry.startMinute,
          endMinute: entry.endMinute,
        })),
      });
      if (!validation.valid) {
        throw new ExaminationsServiceError(
          `Examination schedule has ${validation.conflicts.length} conflict(s) with another published timetable.`,
          409,
          "SCHEDULE_CONFLICTS",
          validation.conflicts,
        );
      }

      await tx.examinationScheduleVersion.updateMany({
        where: { schoolId: scope.schoolId, examinationId: exam.id, status: "PUBLISHED" },
        data: { status: "SUPERSEDED" },
      });

      const published = await tx.examinationScheduleVersion.update({
        where: { id: version.id },
        data: {
          status: "PUBLISHED",
          approvedByUserId: scope.actorId,
          approvedAt: new Date(),
          publishedByUserId: scope.actorId,
          publishedAt: new Date(),
          isImmutable: true,
        },
      });

      if (exam.status === "DRAFT" || exam.status === "CONFIGURED" || exam.status === "SCHEDULED") {
        await tx.examination.update({
          where: { id: exam.id },
          data: { status: "SCHEDULE_PUBLISHED" },
        });
      }

      await recordExaminationAudit(tx, scope, {
        action: "EXAM_SCHEDULE_PUBLISHED",
        entityType: "ExaminationScheduleVersion",
        entityId: published.id,
        metadata: { versionNumber: published.versionNumber },
      });
      return { published, schoolId: scope.schoolId };
    },
    { requireFeatureKey: "examinations" },
  );
  await invalidateExaminationCaches(res.schoolId);
  return res.published;
}

export async function generateExaminationEligibilityAndCandidates(
  examinationId: string,
  options?: { assignRollNumbers?: boolean; rollPrefix?: string },
) {
  const res = await runExaminationsTransaction(
    "school.exams.manage_eligibility",
    async (tx, scope) => {
      const exam = await tx.examination.findFirst({
        where: { id: examinationId, schoolId: scope.schoolId },
        include: {
          examClasses: { include: { academicClass: { select: { name: true } } } },
          policyVersion: true,
        },
      });
      if (!exam) {
        throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, exam.branchId);

      const classNames = exam.examClasses.map((c) => c.academicClass.name);
      const enrollments = await tx.studentEnrollment.findMany({
        where: {
          schoolId: scope.schoolId,
          branchId: exam.branchId,
          academicSessionId: exam.academicSessionId,
          status: "ACTIVE",
          ...(classNames.length > 0 ? { className: { in: classNames } } : {}),
        },
        include: {
          student: { select: { id: true, status: true, preferredDisplayName: true } },
        },
      });

      const records = [];
      for (const enr of enrollments) {
        const subjectLinks = await tx.studentSubjectEnrollment.findMany({
          where: { schoolId: scope.schoolId, studentEnrollmentId: enr.id },
          select: { subjectId: true },
        });
        const existingOverride = await tx.examinationEligibility.findFirst({
          where: { schoolId: scope.schoolId, examinationId: exam.id, studentId: enr.studentId, isManualOverride: true },
        });

        const decision = evaluateExamCandidateEligibility({
          student: {
            studentId: enr.studentId,
            studentEnrollmentId: enr.id,
            studentStatus: enr.student.status,
            enrollmentStatus: enr.status,
            enrollmentDate: enr.enrollmentDate,
            completionDate: enr.completionDate,
            manualOverrideEligible: existingOverride ? existingOverride.eligible : null,
            enrolledSubjectIds: new Set(subjectLinks.map((l) => l.subjectId)),
            // Policy invariant: never blocks students solely for unpaid fees
          },
          examStartDate: exam.startDate,
          minAttendancePctBps: exam.policyVersion?.minAttendancePctBps ?? null,
        });

        const elig = await tx.examinationEligibility.upsert({
          where: {
            schoolId_examinationId_studentId: {
              schoolId: scope.schoolId,
              examinationId: exam.id,
              studentId: enr.studentId,
            },
          },
          create: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            examinationId: exam.id,
            studentId: enr.studentId,
            studentEnrollmentId: enr.id,
            eligible: decision.eligible,
            isManualOverride: Boolean(existingOverride),
            exemptionReason: decision.eligible ? null : decision.reason,
          },
          update: existingOverride
            ? {}
            : {
                eligible: decision.eligible,
                exemptionReason: decision.eligible ? null : decision.reason,
              },
        });

        if (elig.eligible && options?.assignRollNumbers) {
          const existingCand = await tx.examinationCandidate.findFirst({
            where: { schoolId: scope.schoolId, examinationId: exam.id, studentId: enr.studentId },
          });
          if (!existingCand) {
            const prefix = options.rollPrefix ?? `${exam.code}-`;
            const examRollNumber = await nextExaminationSequenceNumber(
              tx,
              scope.schoolId,
              `exam_roll_${exam.code}`,
              prefix,
              4,
            );
            await tx.examinationCandidate.create({
              data: {
                id: randomUUID(),
                schoolId: scope.schoolId,
                examinationId: exam.id,
                studentId: enr.studentId,
                studentEnrollmentId: enr.id,
                examRollNumber,
              },
            });
          }
        }
        records.push(elig);
      }

      await recordExaminationAudit(tx, scope, {
        action: "EXAM_ELIGIBILITY_GENERATED",
        entityType: "Examination",
        entityId: exam.id,
        metadata: { totalEvaluated: records.length },
      });
      return { totalEvaluated: records.length, eligibleCount: records.filter((r) => r.eligible).length, schoolId: scope.schoolId };
    },
    { requireFeatureKey: "examinations" },
  );

  await invalidateExaminationCaches(res.schoolId);
  return { totalEvaluated: res.totalEvaluated, eligibleCount: res.eligibleCount };
}

export async function configureExaminationRoom(rawInput: unknown) {
  const input = roomConfigSchema.parse(rawInput);
  return runExaminationsTransaction(
    ["examinations.manage", "school.exams.manage_seating"],
    async (tx, scope) => {
      const classroom = await tx.classroom.findFirst({
        where: { id: input.classroomId, schoolId: scope.schoolId },
        select: { id: true, branchId: true, name: true, capacity: true },
      });
      if (!classroom) {
        throw new ExaminationsServiceError("Classroom not found.", 404, "CLASSROOM_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, classroom.branchId);
      if (input.examCapacity > classroom.capacity) {
        throw new ExaminationsServiceError(
          `Examination capacity (${input.examCapacity}) cannot exceed physical room capacity (${classroom.capacity}).`,
          400,
          "CAPACITY_EXCEEDED",
        );
      }

      return tx.examinationRoom.upsert({
        where: { schoolId_classroomId: { schoolId: scope.schoolId, classroomId: classroom.id } },
        create: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          branchId: classroom.branchId,
          classroomId: classroom.id,
          examCapacity: input.examCapacity,
          rowsCount: input.rowsCount,
          columnsCount: input.columnsCount,
          accessibleSeats: input.accessibleSeats,
          isAvailableForExam: input.isAvailableForExam,
          notes: input.notes ?? null,
        },
        update: {
          examCapacity: input.examCapacity,
          rowsCount: input.rowsCount,
          columnsCount: input.columnsCount,
          accessibleSeats: input.accessibleSeats,
          isAvailableForExam: input.isAvailableForExam,
          notes: input.notes ?? null,
        },
      });
    },
    { requireFeatureKey: "examinations" },
  );
}

export async function generateExaminationSeatingPlan(
  examinationId: string,
  options?: { interleaveClasses?: boolean; confirmSeating?: boolean; savePdf?: boolean },
) {
  const res = await runExaminationsTransaction(
    "school.exams.manage_seating",
    async (tx, scope) => {
      const exam = await tx.examination.findFirst({
        where: { id: examinationId, schoolId: scope.schoolId },
        include: { school: { select: { name: true } } },
      });
      if (!exam) {
        throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, exam.branchId);

      const [rooms, candidates] = await Promise.all([
        tx.examinationRoom.findMany({
          where: { schoolId: scope.schoolId, branchId: exam.branchId, isAvailableForExam: true },
          include: { classroom: { select: { code: true, name: true } } },
        }),
        tx.examinationCandidate.findMany({
          where: { schoolId: scope.schoolId, examinationId: exam.id, seatRequired: true },
          include: {
            student: { select: { preferredDisplayName: true } },
            studentEnrollment: { select: { className: true } },
          },
          orderBy: { examRollNumber: "asc" },
        }),
      ]);

      const allocation = allocateExaminationSeating({
        rooms: rooms.map((r) => ({
          roomId: r.id,
          roomCode: r.classroom.code,
          roomName: r.classroom.name,
          examCapacity: r.examCapacity,
          rowsCount: r.rowsCount,
          columnsCount: r.columnsCount,
          accessibleSeats: r.accessibleSeats,
        })),
        candidates: candidates.map((c) => ({
          candidateId: c.id,
          studentId: c.studentId,
          examRollNumber: c.examRollNumber,
          studentName: c.student.preferredDisplayName,
          className: c.studentEnrollment.className,
          accessibleSeat: c.accessibleSeat,
        })),
        interleaveClasses: Boolean(options?.interleaveClasses),
      });

      if (allocation.unassignedCandidates.length > 0 && options?.confirmSeating) {
        throw new ExaminationsServiceError(
          `Cannot confirm seating while ${allocation.unassignedCandidates.length} candidate(s) remain unassigned due to room capacity.`,
          409,
          "SEATING_CAPACITY_SHORTFALL",
        );
      }

      // Clear unlocked seats and persist deterministic allocation
      await tx.examinationSeat.deleteMany({
        where: { schoolId: scope.schoolId, examinationId: exam.id, isLocked: false },
      });

      const confirmedAt = options?.confirmSeating ? new Date() : null;
      await tx.examinationSeat.createMany({
        data: allocation.seats.map((s) => ({
          id: randomUUID(),
          schoolId: scope.schoolId,
          examinationId: exam.id,
          roomId: s.roomId,
          candidateId: s.candidateId,
          studentId: s.studentId,
          rowIndex: s.rowIndex,
          colIndex: s.colIndex,
          seatCode: s.seatCode,
          isLocked: Boolean(options?.confirmSeating),
          confirmedAt,
        })),
        skipDuplicates: true,
      });

      let seatingPdfFileId: string | null = null;
      if (options?.savePdf && allocation.seats.length > 0) {
        const pdf = await renderSeatingPlanPdfBuffer({
          schoolName: exam.school.name,
          examName: exam.name,
          seats: allocation.seats,
        });
        const stored = await saveExaminationsPrivateFile({
          tx,
          schoolId: scope.schoolId,
          branchId: exam.branchId,
          bucket: "seating-plans",
          originalName: `${exam.code}-seating-plan.pdf`,
          mimeType: "application/pdf",
          data: pdf,
        });
        seatingPdfFileId = stored.fileAssetId;
      }

      await recordExaminationAudit(tx, scope, {
        action: options?.confirmSeating ? "EXAM_SEATING_CONFIRMED" : "EXAM_SEATING_GENERATED",
        entityType: "Examination",
        entityId: exam.id,
        metadata: { assignedSeats: allocation.seats.length, unassigned: allocation.unassignedCandidates.length },
      });

      return { ...allocation, seatingPdfFileId, schoolId: scope.schoolId };
    },
    { requireFeatureKey: "examinations" },
  );
  await invalidateExaminationCaches(res.schoolId);
  return {
    seats: res.seats,
    unassignedCandidates: res.unassignedCandidates,
    warnings: res.warnings,
    utilization: res.utilization,
    seatingPdfFileId: res.seatingPdfFileId,
  };
}

export async function assignInvigilator(rawInput: unknown) {
  const input = invigilatorAssignSchema.parse(rawInput);
  return runExaminationsTransaction(
    "school.exams.manage_invigilators",
    async (tx, scope) => {
      const [schedule, employee] = await Promise.all([
        tx.examinationSchedule.findFirst({
          where: { id: input.scheduleId, schoolId: scope.schoolId },
        }),
        tx.employee.findFirst({
          where: { id: input.employeeId, schoolId: scope.schoolId, archivedAt: null },
          select: { id: true, currentBranchId: true },
        }),
      ]);
      if (!schedule) {
        throw new ExaminationsServiceError("Examination schedule slot not found.", 404, "SCHEDULE_NOT_FOUND");
      }
      if (!employee) {
        throw new ExaminationsServiceError("Employee not found.", 404, "EMPLOYEE_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, schedule.branchId);

      // Phase 20 approved leave check on exam date
      const approvedLeaves = await tx.leaveApplication.findMany({
        where: {
          schoolId: scope.schoolId,
          employeeId: employee.id,
          status: "APPROVED",
          startDate: { lte: schedule.examDate },
          endDate: { gte: schedule.examDate },
        },
        select: { startDate: true, endDate: true },
      });

      const approvedLeaveDates = new Set<string>();
      const examDateIso = schedule.examDate.toISOString().slice(0, 10);
      if (approvedLeaves.length > 0) {
        approvedLeaveDates.add(examDateIso);
      }

      const existingDuties = await tx.invigilatorAssignment.findMany({
        where: { schoolId: scope.schoolId, employeeId: employee.id, status: "ASSIGNED" },
        include: { schedule: { select: { examDate: true, startMinute: true, endMinute: true } } },
      });

      const weekday = schedule.examDate.getUTCDay();
      const ttOverlap = await tx.timetableEntry.findFirst({
        where: {
          schoolId: scope.schoolId,
          primaryTeacherEmployeeId: employee.id,
          weekday,
          startMinute: { lt: schedule.endMinute },
          endMinute: { gt: schedule.startMinute },
        },
        select: { id: true },
      });

      const check = validateInvigilatorAssignment({
        employeeId: employee.id,
        employeeBranchId: employee.currentBranchId,
        scheduleBranchId: schedule.branchId,
        examDateIso,
        startMinute: schedule.startMinute,
        endMinute: schedule.endMinute,
        approvedLeaveDates,
        existingDuties: existingDuties.map((d) => ({
          examDateIso: d.schedule.examDate.toISOString().slice(0, 10),
          startMinute: d.schedule.startMinute,
          endMinute: d.schedule.endMinute,
          roomId: d.roomId,
        })),
        regularTeachingOverlap: Boolean(ttOverlap),
        targetRoomId: input.roomId,
      });

      if (!check.ok) {
        throw new ExaminationsServiceError(
          check.reasons.join("; "),
          409,
          "INVIGILATOR_CONFLICT",
          check.reasons,
        );
      }

      const duty = await tx.invigilatorAssignment.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          branchId: schedule.branchId,
          scheduleId: schedule.id,
          roomId: input.roomId,
          employeeId: employee.id,
          dutyRole: input.dutyRole,
          status: "ASSIGNED",
          notes: input.notes ?? null,
        },
      });

      await recordExaminationAudit(tx, scope, {
        action: "INVIGILATOR_ASSIGNED",
        entityType: "InvigilatorAssignment",
        entityId: duty.id,
        metadata: { dutyRole: duty.dutyRole },
      });
      return duty;
    },
    { requireFeatureKey: "examinations" },
  );
}

export async function generateExaminationAdmitCards(examinationId: string) {
  const res = await runExaminationsTransaction(
    "school.exams.generate_admit_cards",
    async (tx, scope) => {
      const exam = await tx.examination.findFirst({
        where: { id: examinationId, schoolId: scope.schoolId },
        include: {
          school: { select: { name: true } },
          branch: { select: { name: true } },
          academicSession: { select: { name: true } },
        },
      });
      if (!exam) {
        throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, exam.branchId);

      const publishedVersion = await tx.examinationScheduleVersion.findFirst({
        where: { schoolId: scope.schoolId, examinationId: exam.id, status: "PUBLISHED" },
        orderBy: { versionNumber: "desc" },
      });
      if (!publishedVersion) {
        throw new ExaminationsServiceError(
          "Examination schedule must be published before generating admit cards.",
          409,
          "SCHEDULE_NOT_PUBLISHED",
        );
      }

      const [candidates, schedules] = await Promise.all([
        tx.examinationCandidate.findMany({
          where: { schoolId: scope.schoolId, examinationId: exam.id },
          include: {
            student: { select: { id: true, admissionNumber: true, preferredDisplayName: true } },
            studentEnrollment: { select: { className: true, sectionName: true } },
            seats: { include: { room: { include: { classroom: { select: { name: true } } } } } },
          },
        }),
        tx.examinationSchedule.findMany({
          where: { schoolId: scope.schoolId, scheduleVersionId: publishedVersion.id },
          include: {
            subject: { select: { code: true, name: true } },
            examinationRoom: { include: { classroom: { select: { name: true } } } },
          },
          orderBy: [{ examDate: "asc" }, { startMinute: "asc" }],
        }),
      ]);

      const cards = [];
      for (const cand of candidates) {
        const existing = await tx.examinationAdmitCard.findFirst({
          where: { schoolId: scope.schoolId, examinationId: exam.id, candidateId: cand.id },
        });
        if (existing) {
          cards.push(existing);
          continue;
        }

        const cardNumber = await nextExaminationSequenceNumber(
          tx,
          scope.schoolId,
          "exam_admit_cards",
          `ADM-${new Date().getUTCFullYear()}-`,
          6,
        );
        const issuedAt = new Date();
        const seat = cand.seats[0];
        const roomSummary = seat ? `${seat.room.classroom.name} (${seat.seatCode})` : null;

        const payload = {
          schoolName: exam.school.name,
          branchName: exam.branch.name,
          academicSessionName: exam.academicSession.name,
          examName: exam.name,
          cardNumber,
          studentName: cand.student.preferredDisplayName,
          admissionNumber: cand.student.admissionNumber,
          examRollNumber: cand.examRollNumber,
          className: cand.studentEnrollment.className,
          sectionName: cand.studentEnrollment.sectionName,
          roomSummary,
          instructions: exam.instructions ?? "Bring this admit card to every examination session.",
          subjects: schedules.map((s) => ({
            subjectCode: s.subject.code,
            subjectName: s.subject.name,
            examDateIso: s.examDate.toISOString().slice(0, 10),
            timeSlot: `${String(Math.floor(s.startMinute / 60)).padStart(2, "0")}:${String(s.startMinute % 60).padStart(2, "0")}`,
            roomName: s.examinationRoom?.classroom.name ?? null,
          })),
        };

        const pdf = await renderAdmitCardPdfBuffer(payload);
        const saved = await saveExaminationsPrivateFile({
          tx,
          schoolId: scope.schoolId,
          branchId: exam.branchId,
          bucket: "admit-cards",
          originalName: `${cardNumber}.pdf`,
          mimeType: "application/pdf",
          data: pdf,
        });

        const card = await tx.examinationAdmitCard.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            branchId: exam.branchId,
            examinationId: exam.id,
            candidateId: cand.id,
            studentId: cand.studentId,
            cardNumber,
            qrVerifyHash: createAdmitCardQrHash({
              schoolId: scope.schoolId,
              cardNumber,
              issuedDateIso: issuedAt.toISOString(),
              secret: getExaminationQrSigningSecret(),
            }),
            snapshotData: { hash: hashSnapshotObject(payload), ...payload } as unknown as object,
            pdfFileId: saved.fileAssetId,
            storageKey: saved.storageKey,
            issuedAt,
          },
        });
        cards.push(card);
      }

      await recordExaminationAudit(tx, scope, {
        action: "ADMIT_CARDS_GENERATED",
        entityType: "Examination",
        entityId: exam.id,
        metadata: { count: cards.length },
      });
      return { count: cards.length, cards, schoolId: scope.schoolId };
    },
    { requireFeatureKey: "examinations" },
  );

  await invalidateExaminationCaches(res.schoolId);
  return { count: res.count, cards: res.cards };
}

export async function downloadAdmitCardPdf(admitCardId: string) {
  return runExaminationsTransaction(
    ["examinations.view", "school.exams.view", "school.results.view.own", "school.results.view.linked"],
    async (tx, scope) => {
      const card = await tx.examinationAdmitCard.findFirst({
        where: { id: admitCardId, schoolId: scope.schoolId, revokedAt: null },
      });
      if (!card || !card.storageKey) {
        throw new ExaminationsServiceError("Admit card PDF not found.", 404, "ADMIT_CARD_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, card.branchId);
      assertExaminationStudentScope(scope, card.studentId);

      const buffer = await readExaminationsPrivateFileByStorageKey(scope.schoolId, card.storageKey);
      return {
        filename: `${card.cardNumber}.pdf`,
        mimeType: "application/pdf",
        buffer,
      };
    },
    {
      requireFeatureKey: "examinations",
      allowSuspendedSchoolReadOnly: true,
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
    },
  );
}

export async function verifyPublicAdmitCardQr(input: {
  schoolId: string;
  cardNumber: string;
  digest: string;
}) {
  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: input.schoolId },
    async (tx) => {
      const card = await tx.examinationAdmitCard.findFirst({
        where: { schoolId: input.schoolId, cardNumber: input.cardNumber.trim(), revokedAt: null },
        select: {
          schoolId: true,
          cardNumber: true,
          issuedAt: true,
          school: { select: { name: true } },
          examination: { select: { name: true } },
        },
      });
      if (!card) {
        return { verified: false, reason: "Admit card not found or revoked." };
      }
      const valid = verifyAdmitCardQrHash({
        schoolId: card.schoolId,
        cardNumber: card.cardNumber,
        issuedDateIso: card.issuedAt.toISOString(),
        digest: input.digest,
        secret: getExaminationQrSigningSecret(),
      });
      if (!valid) {
        return { verified: false, reason: "Invalid verification digest." };
      }
      return {
        verified: true,
        cardNumber: card.cardNumber,
        schoolName: card.school.name,
        examinationName: card.examination.name,
        issuedDate: card.issuedAt.toISOString().slice(0, 10),
      };
    },
  );
}
