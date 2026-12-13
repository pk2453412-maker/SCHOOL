import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import {
  PERCENTAGE_STANDARD_DEFAULT_BANDS,
  assertResultVersionApprovable,
  assertResultVersionPublishable,
  assertValidMarksSubmissionTransition,
  assertValidRecheckingTransition,
  assignOptionalClassRanks,
  buildExaminationAnalytics,
  buildPromotionRecommendationFromResult,
  bulkMarksSaveSchema,
  calculateStudentExaminationResult,
  exportTabulationRegisterCsv,
  marksCorrectionRequestSchema,
  parseMarksCsv,
  resolveSupplementaryAttemptScore,
  validateGraceMarksApplication,
  validateMarksEntryMutation,
  isStudentWithinMarksAssignmentScope,
  type GradeBandDefinition,
  type MarksSubmissionStatus,
  type RecheckingStatus,
} from "@arclivo/examinations";
import { enqueueCommunicationOutboxEventInTx } from "@/server/communication/outbox-writer";
import {
  ExaminationsServiceError,
  assertExaminationBranchAuthorized,
  assertExaminationStudentScope,
  assertTeacherAssignedToExamSubject,
  invalidateExaminationCaches,
  recordExaminationAudit,
  requireUnlockedExaminationSession,
  runExaminationsTransaction,
} from "./examinations-auth";

const MAX_MARKS_REGISTER_ROWS = 500;

const attendanceBatchSchema = z.object({
  scheduleId: z.string().uuid(),
  records: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        status: z.enum(["NOT_MARKED", "PRESENT", "ABSENT", "EXEMPTED", "DEFERRED"]),
        remarks: z.string().trim().max(300).optional(),
      }),
    )
    .min(1),
});

const graceModerationSchema = z.object({
  marksEntryId: z.string().uuid(),
  graceMarks: z.number().min(0).max(50),
  reason: z.string().trim().min(5).max(400),
});

const resultApprovalSchema = z.object({
  resultVersionId: z.string().uuid().optional(),
  stepRole: z.enum(["EXAM_CONTROLLER", "ACADEMIC_COORDINATOR", "PRINCIPAL"]).default("PRINCIPAL"),
  decision: z.enum(["APPROVED", "REJECTED"]),
  comments: z.string().trim().max(500).optional(),
});

const resultPublishSchema = z.object({
  resultVersionId: z.string().uuid().optional(),
  scheduledForIso: z.string().datetime().optional().nullable(),
});

const recheckingCreateSchema = z.object({
  examinationId: z.string().uuid(),
  studentResultId: z.string().uuid(),
  subjectId: z.string().uuid(),
  reason: z.string().trim().min(5).max(500),
});

const recheckingDecisionSchema = z.object({
  status: z.enum([
    "UNDER_REVIEW",
    "REVIEW_COMPLETED",
    "NO_CHANGE",
    "CORRECTION_APPROVED",
    "CLOSED",
  ]),
  revisedMarks: z.number().min(0).max(2000).optional().nullable(),
  reviewNotes: z.string().trim().max(500).optional(),
});

const marksCorrectionDecisionSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  decisionNotes: z.string().trim().min(3).max(400),
});

const promotionExecuteSchema = z.object({
  examinationId: z.string().uuid(),
  toSessionId: z.string().uuid(),
  decisions: z
    .array(
      z.object({
        recommendationId: z.string().uuid(),
        status: z.enum([
          "PROMOTION_APPROVED",
          "RETAINED",
          "GRADUATION_APPROVED",
          "SUPPLEMENTARY_REQUIRED",
        ]),
        targetClassName: z.string().trim().min(1).max(100),
        toSection: z.string().trim().max(60).optional().nullable(),
      }),
    )
    .min(1),
});

export async function listExamAttendanceRecords(examinationId: string) {
  return runExaminationsTransaction(
    ["examinations.view", "school.exams.view", "school.exams.mark_attendance"],
    async (tx, scope) =>
      tx.examinationAttendance.findMany({
        where: { schoolId: scope.schoolId, examinationId },
        include: {
          student: { select: { id: true, admissionNumber: true, preferredDisplayName: true } },
          schedule: { select: { id: true, examDate: true, subjectId: true } },
        },
        orderBy: { student: { preferredDisplayName: "asc" } },
      }),
    { requireFeatureKey: "examinations", allowSuspendedSchoolReadOnly: true },
  );
}

export async function listAndSaveExamAttendance(examinationId: string, rawInput?: unknown) {
  if (!rawInput) {
    return listExamAttendanceRecords(examinationId);
  }

  const input = attendanceBatchSchema.parse(rawInput);
  return runExaminationsTransaction(
    "school.exams.mark_attendance",
    async (tx, scope) => {
      const sched = await tx.examinationSchedule.findFirst({
        where: { id: input.scheduleId, schoolId: scope.schoolId, examinationId },
      });
      if (!sched) {
        throw new ExaminationsServiceError(
          "Examination schedule not found.",
          404,
          "SCHEDULE_NOT_FOUND",
        );
      }
      assertExaminationBranchAuthorized(scope, sched.branchId);

      const results = [];
      for (const rec of input.records) {
        const cand = await tx.examinationEligibility.findFirst({
          where: {
            schoolId: scope.schoolId,
            examinationId,
            studentId: rec.studentId,
            eligible: true,
          },
        });
        if (!cand) continue;

        const row = await tx.examinationAttendance.upsert({
          where: {
            schoolId_scheduleId_studentId: {
              schoolId: scope.schoolId,
              scheduleId: sched.id,
              studentId: rec.studentId,
            },
          },
          create: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            examinationId,
            scheduleId: sched.id,
            examinationSubjectId: sched.examinationSubjectId,
            studentId: rec.studentId,
            studentEnrollmentId: cand.studentEnrollmentId,
            status: rec.status,
            markedByUserId: scope.actorId,
            markedAt: new Date(),
            remarks: rec.remarks ?? null,
          },
          update: {
            status: rec.status,
            markedByUserId: scope.actorId,
            markedAt: new Date(),
            remarks: rec.remarks ?? null,
          },
        });
        results.push(row);
      }

      await recordExaminationAudit(tx, scope, {
        action: "EXAM_ATTENDANCE_SAVED",
        entityType: "ExaminationSchedule",
        entityId: sched.id,
        metadata: { markedCount: results.length },
      });
      return results;
    },
    { requireFeatureKey: "examinations" },
  );
}

export async function listTeacherMarksExaminations() {
  return runExaminationsTransaction(
    ["marks.view", "marks.enter", "school.exams.marks.view", "school.exams.marks.enter"],
    async (tx, scope) => {
      if (scope.accessMode !== "TEACHER_ASSIGNED" || !scope.employeeId) {
        return [];
      }

      const branchIds =
        scope.branchScopeMode === "SINGLE_BRANCH" && scope.activeBranchId
          ? [scope.activeBranchId]
          : scope.authorizedBranchIds;
      if (branchIds.length === 0) return [];

      const assignments = await tx.teacherAcademicAssignment.findMany({
        where: {
          schoolId: scope.schoolId,
          branchId: { in: branchIds },
          employeeId: scope.employeeId,
          status: "ACTIVE",
          ...(scope.activeAcademicSessionId
            ? { academicSessionId: scope.activeAcademicSessionId }
            : {}),
        },
        select: {
          branchId: true,
          academicSessionId: true,
          academicClassId: true,
          subjectId: true,
          teachingGroupId: true,
          effectiveFrom: true,
          effectiveTo: true,
        },
        take: MAX_MARKS_REGISTER_ROWS + 1,
      });
      if (assignments.length > MAX_MARKS_REGISTER_ROWS) {
        throw new ExaminationsServiceError(
          "The assigned examination scope is too large to load safely.",
          413,
          "MARKS_SCOPE_TOO_LARGE",
        );
      }
      if (assignments.length === 0) return [];

      const examinations = await tx.examination.findMany({
        where: {
          schoolId: scope.schoolId,
          branchId: { in: [...new Set(assignments.map((assignment) => assignment.branchId))] },
          academicSessionId: {
            in: [...new Set(assignments.map((assignment) => assignment.academicSessionId))],
          },
          archivedAt: null,
          status: {
            in: ["CONFIGURED", "SCHEDULE_PUBLISHED", "IN_PROGRESS", "MARKS_ENTRY"],
          },
        },
        include: {
          branch: { select: { id: true, name: true } },
          academicSession: { select: { id: true, name: true } },
          examSubjects: {
            select: {
              academicClassId: true,
              subjectId: true,
              teachingGroupId: true,
            },
          },
        },
        orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
        take: 201,
      });
      if (examinations.length > 200) {
        throw new ExaminationsServiceError(
          "Too many examinations are available; narrow the active school session or branch.",
          413,
          "TOO_MANY_EXAMINATIONS",
        );
      }

      return examinations
        .filter((exam) =>
          exam.examSubjects.some((subject) =>
            assignments.some(
              (assignment) =>
                assignment.branchId === exam.branchId &&
                assignment.academicSessionId === exam.academicSessionId &&
                assignment.academicClassId === subject.academicClassId &&
                assignment.subjectId === subject.subjectId &&
                assignment.effectiveFrom <= exam.startDate &&
                (!assignment.effectiveTo || assignment.effectiveTo >= exam.endDate) &&
                (!subject.teachingGroupId ||
                  !assignment.teachingGroupId ||
                  assignment.teachingGroupId === subject.teachingGroupId),
            ),
          ),
        )
        .map((exam) => ({
          id: exam.id,
          code: exam.code,
          name: exam.name,
          status: exam.status,
          startDate: exam.startDate,
          endDate: exam.endDate,
          branch: exam.branch,
          academicSession: exam.academicSession,
        }));
    },
    {
      requireFeatureKey: "examinations",
      allowSuspendedSchoolReadOnly: true,
      allowTeacherAssignedScope: true,
      forceTeacherAssignedScope: true,
    },
  );
}

async function getMarksEntryWorkspaceForAccess(
  examinationId: string,
  componentId: string | undefined,
  teacherOnly: boolean,
  requestedScopeKey?: string,
) {
  return runExaminationsTransaction(
    ["marks.view", "marks.enter", "school.exams.marks.view", "school.exams.marks.enter"],
    async (tx, scope) => {
      const exam = await tx.examination.findFirst({
        where: { id: examinationId, schoolId: scope.schoolId },
        include: {
          examSubjects: {
            include: {
              academicClass: { select: { id: true, name: true } },
              subject: { select: { id: true, code: true, name: true } },
              teachingGroup: { select: { id: true, name: true } },
              components: { orderBy: { displayOrder: "asc" } },
            },
          },
        },
      });
      if (!exam) {
        throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, exam.branchId);

      let assignments: Array<{
        academicClassId: string;
        subjectId: string;
        sectionId: string | null;
        teachingGroupId: string | null;
        section: { name: string; code: string; status: string } | null;
        teachingGroup: { name: string } | null;
      }> = [];
      if (scope.accessMode === "TEACHER_ASSIGNED" && scope.employeeId) {
        const assignedRows = await tx.teacherAcademicAssignment.findMany({
          where: {
            schoolId: scope.schoolId,
            branchId: exam.branchId,
            academicSessionId: exam.academicSessionId,
            employeeId: scope.employeeId,
            status: "ACTIVE",
            effectiveFrom: { lte: exam.startDate },
            AND: [{ OR: [{ effectiveTo: null }, { effectiveTo: { gte: exam.endDate } }] }],
          },
          select: {
            academicClassId: true,
            subjectId: true,
            sectionId: true,
            teachingGroupId: true,
            section: { select: { name: true, code: true, status: true } },
            teachingGroup: { select: { id: true, name: true } },
          },
          take: MAX_MARKS_REGISTER_ROWS + 1,
        });
        if (assignedRows.length > MAX_MARKS_REGISTER_ROWS) {
          throw new ExaminationsServiceError(
            "The assigned marks scope is too large to load safely.",
            413,
            "MARKS_SCOPE_TOO_LARGE",
          );
        }
        assignments = assignedRows.filter(
          (assignment) => assignment.sectionId === null || assignment.section?.status === "ACTIVE",
        );
      }

      const visibleSubjects =
        scope.accessMode === "TEACHER_ASSIGNED"
          ? exam.examSubjects.filter((subject) =>
              assignments.some(
                (assignment) =>
                  assignment.academicClassId === subject.academicClassId &&
                  assignment.subjectId === subject.subjectId &&
                  (!subject.teachingGroupId ||
                    !assignment.teachingGroupId ||
                    assignment.teachingGroupId === subject.teachingGroupId),
              ),
            )
          : exam.examSubjects;
      if (teacherOnly && visibleSubjects.length === 0) {
        throw new ExaminationsServiceError(
          "No active teaching assignment grants access to this examination.",
          403,
          "TEACHER_NOT_ASSIGNED",
        );
      }

      const targetComponentId = componentId ?? visibleSubjects[0]?.components[0]?.id ?? null;
      const targetSubject = visibleSubjects.find((subject) =>
        subject.components.some((component) => component.id === targetComponentId),
      );
      if (targetComponentId && !targetSubject) {
        throw new ExaminationsServiceError(
          "The requested assessment component is outside your assigned examination scope.",
          403,
          "TEACHER_NOT_ASSIGNED",
        );
      }
      const comp = targetSubject?.components.find(
        (component) => component.id === targetComponentId,
      );

      let roster: Array<{
        studentId: string;
        admissionNumber: string;
        examRollNumber: string | null;
        studentName: string;
        className: string;
        sectionName: string | null;
        obtainedMarks: number | null;
        graceMarks: number;
        attendanceStatus: string;
        remarks: string | null;
        isLocked: boolean;
        marksEntryId: string | null;
      }> = [];
      let submissionStatus: MarksSubmissionStatus = "DRAFT";
      let submissionScopes: Array<{
        key: string;
        classSectionId: string | null;
        sectionName: string | null;
        teachingGroupId: string | null;
        teachingGroupName: string | null;
      }> = [];
      let activeSubmissionScope: string | null = null;

      if (targetSubject && comp) {
        const eligibleRows = await tx.examinationEligibility.findMany({
          where: { schoolId: scope.schoolId, examinationId: exam.id, eligible: true },
          include: {
            student: {
              select: { id: true, admissionNumber: true, preferredDisplayName: true },
            },
            studentEnrollment: {
              select: {
                branchId: true,
                academicSessionId: true,
                className: true,
                sectionName: true,
              },
            },
          },
          orderBy: { student: { preferredDisplayName: "asc" } },
          take: MAX_MARKS_REGISTER_ROWS + 1,
        });
        if (eligibleRows.length > MAX_MARKS_REGISTER_ROWS) {
          throw new ExaminationsServiceError(
            "This assessment has too many eligible students for one marks register.",
            413,
            "MARKS_ROSTER_TOO_LARGE",
          );
        }
        const subjectAssignments =
          scope.accessMode === "TEACHER_ASSIGNED"
            ? assignments.filter(
                (assignment) =>
                  assignment.academicClassId === targetSubject.academicClassId &&
                  assignment.subjectId === targetSubject.subjectId &&
                  (!targetSubject.teachingGroupId ||
                    !assignment.teachingGroupId ||
                    assignment.teachingGroupId === targetSubject.teachingGroupId),
              )
            : [];
        submissionScopes = [
          ...new Map(
            subjectAssignments.map((assignment) => {
              const teachingGroupId = assignment.teachingGroupId ?? targetSubject.teachingGroupId;
              const key = `${assignment.sectionId ?? "*"}|${teachingGroupId ?? "*"}`;
              return [
                key,
                {
                  key,
                  classSectionId: assignment.sectionId,
                  sectionName: assignment.section?.name ?? null,
                  teachingGroupId,
                  teachingGroupName:
                    assignment.teachingGroup?.name ?? targetSubject.teachingGroup?.name ?? null,
                },
              ] as const;
            }),
          ).values(),
        ];
        if (scope.accessMode === "TEACHER_ASSIGNED") {
          const selectedScope =
            (requestedScopeKey
              ? submissionScopes.find((candidate) => candidate.key === requestedScopeKey)
              : submissionScopes[0]) ?? null;
          if (requestedScopeKey && !selectedScope) {
            throw new ExaminationsServiceError(
              "The requested section or teaching group is outside your assigned scope.",
              403,
              "TEACHER_NOT_ASSIGNED",
            );
          }
          activeSubmissionScope = selectedScope?.key ?? null;
          const [sectionId, groupId] = (selectedScope?.key ?? "").split("|");
          const selectedSectionId = sectionId && sectionId !== "*" ? sectionId : null;
          const selectedGroupId = groupId && groupId !== "*" ? groupId : null;
          const targetAssignments = subjectAssignments.filter(
            (assignment) =>
              assignment.sectionId === selectedSectionId &&
              (assignment.teachingGroupId ?? targetSubject.teachingGroupId) === selectedGroupId,
          );
          const assignedGroupIds = [
            ...new Set(
              targetAssignments
                .map((assignment) => assignment.teachingGroupId ?? targetSubject.teachingGroupId)
                .filter((id): id is string => id !== null),
            ),
          ];
          const groupMembers =
            assignedGroupIds.length > 0
              ? await tx.teachingGroupMember.findMany({
                  where: {
                    schoolId: scope.schoolId,
                    teachingGroupId: { in: assignedGroupIds },
                    studentId: { in: eligibleRows.map((row) => row.studentId) },
                  },
                  select: { studentId: true, studentEnrollmentId: true, teachingGroupId: true },
                })
              : [];
          const groupIdsByStudentEnrollment = new Map<string, Set<string>>();
          for (const membership of groupMembers) {
            const key = `${membership.studentId}:${membership.studentEnrollmentId}`;
            const groups = groupIdsByStudentEnrollment.get(key) ?? new Set<string>();
            groups.add(membership.teachingGroupId);
            groupIdsByStudentEnrollment.set(key, groups);
          }
          const eligibles = eligibleRows.filter((row) =>
            isStudentWithinMarksAssignmentScope({
              enrollment: row.studentEnrollment,
              branchId: exam.branchId,
              academicSessionId: exam.academicSessionId,
              className: targetSubject.academicClass.name,
              assignmentScopes: targetAssignments.map((assignment) => ({
                sectionNames: assignment.section
                  ? [assignment.section.name, assignment.section.code]
                  : [],
                teachingGroupId: assignment.teachingGroupId ?? targetSubject.teachingGroupId,
              })),
              teachingGroupIds:
                groupIdsByStudentEnrollment.get(`${row.studentId}:${row.studentEnrollmentId}`) ??
                new Set(),
            }),
          );
          const [entries, submissions] = await Promise.all([
            tx.marksEntry.findMany({
              where: {
                schoolId: scope.schoolId,
                examinationId: exam.id,
                componentId: comp.id,
                studentId: { in: eligibles.map((eligible) => eligible.studentId) },
              },
            }),
            tx.marksSubmission.findMany({
              where: { schoolId: scope.schoolId, examinationId: exam.id, componentId: comp.id },
              take: 201,
            }),
          ]);
          if (submissions.length > 200) {
            throw new ExaminationsServiceError(
              "Too many separate marks submissions exist for this component.",
              413,
              "TOO_MANY_MARKS_SUBMISSIONS",
            );
          }
          const submission = submissions.find((item) =>
            targetAssignments.some(
              (assignment) =>
                assignment.sectionId === item.classSectionId &&
                (assignment.teachingGroupId ?? targetSubject.teachingGroupId) ===
                  item.teachingGroupId,
            ),
          );
          const candidates = await tx.examinationCandidate.findMany({
            where: {
              schoolId: scope.schoolId,
              examinationId: exam.id,
              studentId: { in: eligibles.map((eligible) => eligible.studentId) },
            },
            select: { studentId: true, examRollNumber: true },
          });
          const rollMap = new Map(
            candidates.map((candidate) => [candidate.studentId, candidate.examRollNumber]),
          );
          const entryMap = new Map(entries.map((entry) => [entry.studentId, entry]));
          submissionStatus = submission?.status ?? "DRAFT";
          roster = eligibles.map((eligible) => {
            const entry = entryMap.get(eligible.studentId);
            return {
              studentId: eligible.studentId,
              admissionNumber: eligible.student.admissionNumber,
              examRollNumber: rollMap.get(eligible.studentId) ?? null,
              studentName: eligible.student.preferredDisplayName,
              className: eligible.studentEnrollment.className,
              sectionName: eligible.studentEnrollment.sectionName,
              obtainedMarks:
                entry?.obtainedMarks !== null && entry?.obtainedMarks !== undefined
                  ? Number(entry.obtainedMarks)
                  : null,
              graceMarks: entry ? Number(entry.graceMarks) : 0,
              attendanceStatus: entry?.attendanceStatus ?? "PRESENT",
              remarks: entry?.remarks ?? null,
              isLocked: entry?.isLocked ?? false,
              marksEntryId: entry?.id ?? null,
            };
          });
        } else {
          const eligibles = eligibleRows.filter(
            (row) =>
              row.studentEnrollment.branchId === exam.branchId &&
              row.studentEnrollment.academicSessionId === exam.academicSessionId &&
              row.studentEnrollment.className.trim().toLocaleLowerCase() ===
                targetSubject.academicClass.name.trim().toLocaleLowerCase(),
          );
          const [entries, submissions] = await Promise.all([
            tx.marksEntry.findMany({
              where: {
                schoolId: scope.schoolId,
                examinationId: exam.id,
                componentId: comp.id,
                studentId: { in: eligibles.map((eligible) => eligible.studentId) },
              },
            }),
            tx.marksSubmission.findMany({
              where: { schoolId: scope.schoolId, examinationId: exam.id, componentId: comp.id },
              take: 201,
            }),
          ]);
          if (submissions.length > 200) {
            throw new ExaminationsServiceError(
              "Too many separate marks submissions exist for this component.",
              413,
              "TOO_MANY_MARKS_SUBMISSIONS",
            );
          }
          const candidates = await tx.examinationCandidate.findMany({
            where: {
              schoolId: scope.schoolId,
              examinationId: exam.id,
              studentId: { in: eligibles.map((eligible) => eligible.studentId) },
            },
            select: { studentId: true, examRollNumber: true },
          });
          const rollMap = new Map(
            candidates.map((candidate) => [candidate.studentId, candidate.examRollNumber]),
          );
          const entryMap = new Map(entries.map((entry) => [entry.studentId, entry]));
          submissionStatus = submissions[0]?.status ?? "DRAFT";
          roster = eligibles.map((eligible) => {
            const entry = entryMap.get(eligible.studentId);
            return {
              studentId: eligible.studentId,
              admissionNumber: eligible.student.admissionNumber,
              examRollNumber: rollMap.get(eligible.studentId) ?? null,
              studentName: eligible.student.preferredDisplayName,
              className: eligible.studentEnrollment.className,
              sectionName: eligible.studentEnrollment.sectionName,
              obtainedMarks:
                entry?.obtainedMarks !== null && entry?.obtainedMarks !== undefined
                  ? Number(entry.obtainedMarks)
                  : null,
              graceMarks: entry ? Number(entry.graceMarks) : 0,
              attendanceStatus: entry?.attendanceStatus ?? "PRESENT",
              remarks: entry?.remarks ?? null,
              isLocked: entry?.isLocked ?? false,
              marksEntryId: entry?.id ?? null,
            };
          });
        }
      }

      return {
        examination: { id: exam.id, code: exam.code, name: exam.name, status: exam.status },
        subjects: visibleSubjects,
        activeComponentId: targetComponentId,
        submissionStatus,
        submissionScopes,
        activeSubmissionScope,
        roster,
      };
    },
    {
      requireFeatureKey: "examinations",
      allowSuspendedSchoolReadOnly: true,
      allowTeacherAssignedScope: true,
      ...(teacherOnly ? { forceTeacherAssignedScope: true } : {}),
    },
  );
}

export async function getMarksEntryWorkspace(examinationId: string, componentId?: string) {
  return getMarksEntryWorkspaceForAccess(examinationId, componentId, false);
}

export async function getTeacherMarksEntryWorkspace(
  examinationId: string,
  componentId?: string,
  scopeKey?: string,
) {
  return getMarksEntryWorkspaceForAccess(examinationId, componentId, true, scopeKey);
}

async function saveBulkMarksEntriesForAccess(
  examinationId: string,
  rawInput: unknown,
  teacherOnly: boolean,
) {
  const input = bulkMarksSaveSchema.parse(rawInput);

  const res = await runExaminationsTransaction(
    ["marks.enter", "school.exams.marks.enter"],
    async (tx, scope) => {
      const [exam, component] = await Promise.all([
        tx.examination.findFirst({ where: { id: examinationId, schoolId: scope.schoolId } }),
        tx.assessmentComponent.findFirst({
          where: { id: input.componentId, schoolId: scope.schoolId },
          include: {
            examinationSubject: {
              include: { academicClass: { select: { name: true } } },
            },
          },
        }),
      ]);
      if (!exam || !component || component.examinationSubject.examinationId !== exam.id) {
        throw new ExaminationsServiceError(
          "Examination assessment component not found.",
          404,
          "COMPONENT_NOT_FOUND",
        );
      }
      assertExaminationBranchAuthorized(scope, exam.branchId);
      await requireUnlockedExaminationSession(tx, scope.schoolId, exam.academicSessionId);

      const academicClassId = component.examinationSubject.academicClassId;
      if (input.academicClassId !== academicClassId) {
        throw new ExaminationsServiceError(
          "The submitted class does not match the assessment component.",
          400,
          "INVALID_CLASS_SCOPE",
        );
      }

      const teachingGroupId =
        component.examinationSubject.teachingGroupId ?? input.teachingGroupId ?? null;
      if (
        component.examinationSubject.teachingGroupId &&
        input.teachingGroupId &&
        input.teachingGroupId !== component.examinationSubject.teachingGroupId
      ) {
        throw new ExaminationsServiceError(
          "The teaching group does not match the examination subject.",
          400,
          "INVALID_TEACHING_GROUP",
        );
      }

      const [classSection, teachingGroup] = await Promise.all([
        input.classSectionId
          ? tx.classSection.findFirst({
              where: {
                id: input.classSectionId,
                schoolId: scope.schoolId,
                branchId: exam.branchId,
                academicSessionId: exam.academicSessionId,
                academicClassId,
                status: "ACTIVE",
              },
              select: { id: true, name: true, code: true },
            })
          : Promise.resolve(null),
        teachingGroupId
          ? tx.teachingGroup.findFirst({
              where: {
                id: teachingGroupId,
                schoolId: scope.schoolId,
                branchId: exam.branchId,
                academicSessionId: exam.academicSessionId,
                subjectId: component.examinationSubject.subjectId,
                OR: [{ academicClassId }, { academicClassId: null }],
              },
              select: { id: true },
            })
          : Promise.resolve(null),
      ]);
      if (input.classSectionId && !classSection) {
        throw new ExaminationsServiceError(
          "The selected section is not active in this examination class.",
          400,
          "INVALID_SECTION_SCOPE",
        );
      }
      if (teachingGroupId && !teachingGroup) {
        throw new ExaminationsServiceError(
          "The selected teaching group is not configured for this examination subject.",
          400,
          "INVALID_TEACHING_GROUP",
        );
      }

      await assertTeacherAssignedToExamSubject(tx, scope, {
        branchId: exam.branchId,
        academicSessionId: exam.academicSessionId,
        academicClassId,
        examinationStartDate: exam.startDate,
        examinationEndDate: exam.endDate,
        classSectionId: input.classSectionId ?? null,
        teachingGroupId,
        subjectId: component.examinationSubject.subjectId,
      });

      let activeSub = await tx.marksSubmission.findFirst({
        where: {
          schoolId: scope.schoolId,
          componentId: component.id,
          classSectionId: input.classSectionId ?? null,
          teachingGroupId,
        },
      });
      const currentStatus: MarksSubmissionStatus = activeSub?.status ?? "DRAFT";

      const maxMarks = Number(component.maxMarks);
      const savedEntries = [];

      for (const item of input.entries) {
        const elig = await tx.examinationEligibility.findFirst({
          where: {
            schoolId: scope.schoolId,
            examinationId: exam.id,
            studentId: item.studentId,
            eligible: true,
          },
          include: {
            studentEnrollment: {
              select: {
                id: true,
                branchId: true,
                academicSessionId: true,
                className: true,
                sectionName: true,
              },
            },
          },
        });
        if (!elig) {
          throw new ExaminationsServiceError(
            `Student ${item.studentId} is not marked eligible for this examination.`,
            409,
            "STUDENT_INELIGIBLE",
          );
        }
        const enrollment = elig.studentEnrollment;
        if (
          enrollment.branchId !== exam.branchId ||
          enrollment.academicSessionId !== exam.academicSessionId ||
          enrollment.className.trim().toLocaleLowerCase() !==
            component.examinationSubject.academicClass.name.trim().toLocaleLowerCase() ||
          (classSection !== null &&
            enrollment.sectionName !== classSection.name &&
            enrollment.sectionName !== classSection.code)
        ) {
          throw new ExaminationsServiceError(
            `Student ${item.studentId} is outside this assessment class or section.`,
            409,
            "STUDENT_OUTSIDE_COMPONENT_SCOPE",
          );
        }
        if (teachingGroupId) {
          const membership = await tx.teachingGroupMember.findFirst({
            where: {
              schoolId: scope.schoolId,
              teachingGroupId,
              studentId: item.studentId,
              studentEnrollmentId: enrollment.id,
            },
            select: { id: true },
          });
          if (!membership) {
            throw new ExaminationsServiceError(
              `Student ${item.studentId} is not enrolled in this teaching group.`,
              409,
              "STUDENT_NOT_IN_TEACHING_GROUP",
            );
          }
        }

        const existing = await tx.marksEntry.findFirst({
          where: {
            schoolId: scope.schoolId,
            componentId: component.id,
            studentId: item.studentId,
          },
          orderBy: { createdAt: "desc" },
        });
        if (existing && existing.studentEnrollmentId !== enrollment.id) {
          throw new ExaminationsServiceError(
            "The existing marks entry belongs to a different enrollment snapshot.",
            409,
            "MARKS_ENROLLMENT_CONFLICT",
          );
        }

        try {
          validateMarksEntryMutation({
            obtainedMarks: item.obtainedMarks,
            maxMarks,
            allowNegative: component.allowNegative,
            attendanceStatus: item.attendanceStatus,
            isEntryLocked: existing?.isLocked ?? false,
            submissionStatus: currentStatus,
          });
        } catch (err) {
          throw new ExaminationsServiceError((err as Error).message, 400, "INVALID_MARKS_INPUT");
        }

        if (!activeSub) {
          activeSub = await tx.marksSubmission.create({
            data: {
              id: randomUUID(),
              schoolId: scope.schoolId,
              examinationId: exam.id,
              examinationSubjectId: component.examinationSubjectId,
              componentId: component.id,
              academicClassId,
              classSectionId: input.classSectionId ?? null,
              subjectId: component.examinationSubject.subjectId,
              teachingGroupId,
              assignedEmployeeId: scope.employeeId,
              status: "DRAFT",
            },
          });
        }
        if (
          existing &&
          (existing.submissionId !== activeSub.id ||
            (teacherOnly && existing.submissionId === null))
        ) {
          throw new ExaminationsServiceError(
            "The existing marks entry belongs to a different submission scope.",
            409,
            "MARKS_SCOPE_CONFLICT",
          );
        }

        let attempt = await tx.studentExaminationAttempt.findFirst({
          where: {
            schoolId: scope.schoolId,
            examinationSubjectId: component.examinationSubjectId,
            studentId: item.studentId,
            attemptNumber: 1,
          },
        });
        if (!attempt) {
          attempt = await tx.studentExaminationAttempt.create({
            data: {
              id: randomUUID(),
              schoolId: scope.schoolId,
              examinationId: exam.id,
              examinationSubjectId: component.examinationSubjectId,
              studentId: item.studentId,
              attemptNumber: 1,
              attemptKind: "REGULAR",
              status: "ACTIVE",
            },
          });
        }

        const nextRev = (existing?.revisionNumber ?? 0) + 1;
        const entry = existing
          ? await tx.marksEntry.update({
              where: { id: existing.id },
              data: {
                obtainedMarks: item.obtainedMarks,
                attendanceStatus: item.attendanceStatus,
                remarks: item.remarks ?? null,
                enteredByEmployeeId: scope.employeeId,
                enteredByUserId: scope.actorId,
                revisionNumber: nextRev,
                submissionId: activeSub.id,
              },
            })
          : await tx.marksEntry.create({
              data: {
                id: randomUUID(),
                schoolId: scope.schoolId,
                examinationId: exam.id,
                examinationSubjectId: component.examinationSubjectId,
                componentId: component.id,
                submissionId: activeSub.id,
                studentId: item.studentId,
                studentEnrollmentId: enrollment.id,
                attemptId: attempt.id,
                maxMarksSnapshot: component.maxMarks,
                obtainedMarks: item.obtainedMarks,
                attendanceStatus: item.attendanceStatus,
                remarks: item.remarks ?? null,
                enteredByEmployeeId: scope.employeeId,
                enteredByUserId: scope.actorId,
                revisionNumber: 1,
              },
            });

        await tx.marksEntryRevision.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            marksEntryId: entry.id,
            revisionNumber: nextRev,
            previousObtained: existing?.obtainedMarks ?? null,
            newObtained: item.obtainedMarks,
            previousStatus: existing?.attendanceStatus ?? "NOT_MARKED",
            newStatus: item.attendanceStatus,
            reason: input.submitForReview ? "Submitted for marks review" : "Teacher draft save",
            changedByUserId: scope.actorId,
          },
        });

        savedEntries.push(entry);
      }

      if (input.submitForReview && savedEntries[0]?.submissionId) {
        assertValidMarksSubmissionTransition(currentStatus, "SUBMITTED");
        await tx.marksSubmission.update({
          where: { id: savedEntries[0].submissionId },
          data: {
            status: "SUBMITTED",
            submittedByUserId: scope.actorId,
            submittedAt: new Date(),
          },
        });
      }

      if (
        exam.status === "SCHEDULE_PUBLISHED" ||
        exam.status === "IN_PROGRESS" ||
        exam.status === "CONFIGURED"
      ) {
        await tx.examination.update({
          where: { id: exam.id },
          data: { status: "MARKS_ENTRY" },
        });
      }

      await recordExaminationAudit(tx, scope, {
        action: input.submitForReview ? "MARKS_SUBMITTED" : "MARKS_SAVED_DRAFT",
        entityType: "AssessmentComponent",
        entityId: component.id,
        metadata: { count: savedEntries.length },
      });
      return {
        savedCount: savedEntries.length,
        submitted: input.submitForReview,
        schoolId: scope.schoolId,
      };
    },
    {
      requireFeatureKey: "examinations",
      allowTeacherAssignedScope: true,
      ...(teacherOnly ? { forceTeacherAssignedScope: true } : {}),
    },
  );

  await invalidateExaminationCaches(res.schoolId);
  return { savedCount: res.savedCount, submitted: res.submitted };
}

export async function saveBulkMarksEntries(examinationId: string, rawInput: unknown) {
  return saveBulkMarksEntriesForAccess(examinationId, rawInput, false);
}

export async function saveTeacherBulkMarksEntries(examinationId: string, rawInput: unknown) {
  return saveBulkMarksEntriesForAccess(examinationId, rawInput, true);
}

export async function transitionMarksSubmissionStatus(input: {
  submissionId: string;
  targetStatus: MarksSubmissionStatus;
  reviewNotes?: string;
}) {
  const perm =
    input.targetStatus === "APPROVED" || input.targetStatus === "LOCKED"
      ? ["marks.approve", "school.exams.marks.approve"]
      : input.targetStatus === "REOPENED"
        ? ["school.exams.marks.reopen"]
        : input.targetStatus === "SUBMITTED"
          ? ["school.exams.marks.submit", "marks.enter"]
          : ["school.exams.marks.review"];

  const res = await runExaminationsTransaction(
    perm,
    async (tx, scope) => {
      const sub = await tx.marksSubmission.findFirst({
        where: { id: input.submissionId, schoolId: scope.schoolId },
        include: { examination: { select: { branchId: true } } },
      });
      if (!sub) {
        throw new ExaminationsServiceError(
          "Marks submission record not found.",
          404,
          "SUBMISSION_NOT_FOUND",
        );
      }
      assertExaminationBranchAuthorized(scope, sub.examination.branchId);

      try {
        assertValidMarksSubmissionTransition(sub.status, input.targetStatus);
      } catch (err) {
        throw new ExaminationsServiceError(
          (err as Error).message,
          409,
          "INVALID_SUBMISSION_TRANSITION",
        );
      }

      const now = new Date();
      const updated = await tx.marksSubmission.update({
        where: { id: sub.id },
        data: {
          status: input.targetStatus,
          reviewNotes: input.reviewNotes ?? sub.reviewNotes,
          ...(input.targetStatus === "UNDER_REVIEW" || input.targetStatus === "CHANGES_REQUESTED"
            ? { reviewedByUserId: scope.actorId, reviewedAt: now }
            : {}),
          ...(input.targetStatus === "APPROVED"
            ? { approvedByUserId: scope.actorId, approvedAt: now }
            : {}),
          ...(input.targetStatus === "LOCKED" ? { lockedAt: now } : {}),
        },
      });

      if (input.targetStatus === "LOCKED" || input.targetStatus === "APPROVED") {
        await tx.marksEntry.updateMany({
          where: { schoolId: scope.schoolId, submissionId: sub.id, isLocked: false },
          data: { isLocked: true },
        });
      }

      await recordExaminationAudit(tx, scope, {
        action: `MARKS_SUBMISSION_${input.targetStatus}`,
        entityType: "MarksSubmission",
        entityId: sub.id,
        metadata: { from: sub.status, to: input.targetStatus },
      });
      return { updated, schoolId: scope.schoolId };
    },
    { requireFeatureKey: "examinations" },
  );
  await invalidateExaminationCaches(res.schoolId);
  return res.updated;
}

export async function previewAndConfirmMarksCsvImport(input: {
  examinationId: string;
  fileName: string;
  csvText: string;
  confirmImport?: boolean;
}) {
  const parsedRows = parseMarksCsv(input.csvText);
  if (parsedRows.length === 0) {
    throw new ExaminationsServiceError("No data rows found in CSV file.", 400, "EMPTY_IMPORT");
  }

  return runExaminationsTransaction(
    "school.exams.marks.import",
    async (tx, scope) => {
      const exam = await tx.examination.findFirst({
        where: { id: input.examinationId, schoolId: scope.schoolId },
        include: {
          examSubjects: {
            include: {
              subject: { select: { id: true, code: true } },
              components: true,
            },
          },
        },
      });
      if (!exam) {
        throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, exam.branchId);

      const batch = await tx.marksImportBatch.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          examinationId: exam.id,
          fileName: input.fileName,
          status: input.confirmImport ? "PROCESSING" : "PREVIEW",
          totalRows: parsedRows.length,
          createdByUserId: scope.actorId,
        },
      });

      let validRows = 0;
      let invalidRows = 0;
      let importedRows = 0;

      const resolvedItems: Array<{
        rowNumber: number;
        errors: string[];
        componentId?: string;
        academicClassId?: string;
        subjectId?: string;
        examSubjectId?: string;
        maxMarks?: string;
        allowNegative?: boolean;
        studentId?: string;
        enrollmentId?: string;
        obtainedMarks: number | null;
        attendanceStatus: "PRESENT" | "ABSENT" | "EXEMPTED" | "DEFERRED" | "NOT_MARKED";
        remarks: string;
      }> = [];

      for (const r of parsedRows) {
        const rowErrors = [...r.errors];
        const student = r.admissionNumber
          ? await tx.student.findFirst({
              where: { schoolId: scope.schoolId, admissionNumber: r.admissionNumber },
              select: { id: true },
            })
          : null;

        let elig: { studentEnrollmentId: string } | null = null;
        if (student) {
          elig = await tx.examinationEligibility.findFirst({
            where: {
              schoolId: scope.schoolId,
              examinationId: exam.id,
              studentId: student.id,
              eligible: true,
            },
            select: { studentEnrollmentId: true },
          });
          if (!elig) rowErrors.push("Student is not eligible for this examination");
        } else {
          rowErrors.push(`Admission number "${r.admissionNumber}" not found`);
        }

        const es = exam.examSubjects.find(
          (s) => s.subject.code.toUpperCase() === r.subjectCode.toUpperCase(),
        );
        const comp = es?.components.find(
          (c) => c.code.toUpperCase() === r.componentCode.toUpperCase(),
        );
        if (!es || !comp) {
          rowErrors.push(
            `Subject/component ${r.subjectCode}/${r.componentCode} not configured in examination`,
          );
        } else if (r.obtainedMarks !== null) {
          if (!comp.allowNegative && r.obtainedMarks < 0)
            rowErrors.push("Negative marks disallowed");
          if (r.obtainedMarks > Number(comp.maxMarks))
            rowErrors.push(`Exceeds maxMarks (${comp.maxMarks})`);
        }

        if (student && comp) {
          const existing = await tx.marksEntry.findFirst({
            where: { schoolId: scope.schoolId, componentId: comp.id, studentId: student.id },
            select: { isLocked: true },
          });
          if (existing?.isLocked) rowErrors.push("Target marks entry is already locked");
        }

        if (rowErrors.length > 0) invalidRows += 1;
        else validRows += 1;

        await tx.marksImportRow.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            batchId: batch.id,
            rowNumber: r.rowNumber,
            rawPayload: r as unknown as object,
            validationErrors: rowErrors as unknown as object,
            rowStatus: rowErrors.length > 0 ? "INVALID" : "VALID",
            errorMessage: rowErrors[0] ?? null,
          },
        });

        resolvedItems.push({
          rowNumber: r.rowNumber,
          errors: rowErrors,
          componentId: comp?.id,
          academicClassId: es?.academicClassId,
          subjectId: es?.subjectId,
          examSubjectId: es?.id,
          maxMarks: comp?.maxMarks.toString(),
          allowNegative: comp?.allowNegative,
          studentId: student?.id,
          enrollmentId: elig?.studentEnrollmentId,
          obtainedMarks: r.obtainedMarks,
          attendanceStatus: r.attendanceStatus,
          remarks: r.remarks,
        });
      }

      if (input.confirmImport) {
        for (const item of resolvedItems) {
          if (
            item.errors.length > 0 ||
            !item.componentId ||
            !item.studentId ||
            !item.enrollmentId ||
            !item.examSubjectId
          ) {
            continue;
          }
          let attempt = await tx.studentExaminationAttempt.findFirst({
            where: {
              schoolId: scope.schoolId,
              examinationSubjectId: item.examSubjectId,
              studentId: item.studentId,
              attemptNumber: 1,
            },
          });
          if (!attempt) {
            attempt = await tx.studentExaminationAttempt.create({
              data: {
                id: randomUUID(),
                schoolId: scope.schoolId,
                examinationId: exam.id,
                examinationSubjectId: item.examSubjectId,
                studentId: item.studentId,
                attemptNumber: 1,
                attemptKind: "REGULAR",
              },
            });
          }

          await tx.marksEntry.upsert({
            where: {
              schoolId_componentId_studentId_attemptId: {
                schoolId: scope.schoolId,
                componentId: item.componentId,
                studentId: item.studentId,
                attemptId: attempt.id,
              },
            },
            create: {
              id: randomUUID(),
              schoolId: scope.schoolId,
              examinationId: exam.id,
              examinationSubjectId: item.examSubjectId,
              componentId: item.componentId,
              studentId: item.studentId,
              studentEnrollmentId: item.enrollmentId,
              attemptId: attempt.id,
              maxMarksSnapshot: item.maxMarks ?? "100",
              obtainedMarks: item.obtainedMarks,
              attendanceStatus: item.attendanceStatus,
              remarks: item.remarks || null,
              enteredByEmployeeId: scope.employeeId,
              enteredByUserId: scope.actorId,
            },
            update: {
              obtainedMarks: item.obtainedMarks,
              attendanceStatus: item.attendanceStatus,
              remarks: item.remarks || null,
              enteredByUserId: scope.actorId,
            },
          });
          importedRows += 1;
        }
      }

      const updatedBatch = await tx.marksImportBatch.update({
        where: { id: batch.id },
        data: {
          validRows,
          invalidRows,
          importedRows,
          status: input.confirmImport ? "COMPLETED" : "PREVIEW",
          completedAt: input.confirmImport ? new Date() : null,
        },
        include: { rows: { orderBy: { rowNumber: "asc" } } },
      });

      return updatedBatch;
    },
    { requireFeatureKey: "examinations" },
  );
}

export async function runExaminationResultCalculation(
  examinationId: string,
  options?: { idempotencyKey?: string; allowUnapprovedSubmissions?: boolean },
) {
  const res = await runExaminationsTransaction(
    "school.exams.results.calculate",
    async (tx, scope) => {
      const exam = await tx.examination.findFirst({
        where: { id: examinationId, schoolId: scope.schoolId },
        include: {
          gradingScale: { include: { bands: { orderBy: { displayOrder: "asc" } } } },
          policyVersion: true,
          examSubjects: {
            include: {
              subject: { select: { id: true, code: true, name: true } },
              gradingScale: { include: { bands: { orderBy: { displayOrder: "asc" } } } },
              components: { orderBy: { displayOrder: "asc" } },
            },
          },
          eligibilities: {
            where: { eligible: true },
            include: {
              student: { select: { id: true, preferredDisplayName: true } },
              studentEnrollment: { select: { id: true, className: true, sectionName: true } },
            },
          },
          examClasses: { select: { academicClassId: true } },
        },
      });
      if (!exam) {
        throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, exam.branchId);

      const submissions = await tx.marksSubmission.findMany({
        where: { schoolId: scope.schoolId, examinationId: exam.id },
      });
      const unapprovedSubs = submissions.filter(
        (s) => s.status !== "APPROVED" && s.status !== "LOCKED",
      );
      if (!options?.allowUnapprovedSubmissions && unapprovedSubs.length > 0) {
        throw new ExaminationsServiceError(
          `${unapprovedSubs.length} marks submission(s) are not yet approved or locked.`,
          409,
          "SUBMISSIONS_UNAPPROVED",
        );
      }

      const allMarks = await tx.marksEntry.findMany({
        where: { schoolId: scope.schoolId, examinationId: exam.id },
      });

      const idemKey = options?.idempotencyKey ?? `calc-${exam.id}-${Date.now()}`;
      const existingRun = await tx.resultCalculationRun.findFirst({
        where: { schoolId: scope.schoolId, idempotencyKey: idemKey },
      });
      if (existingRun) {
        return { run: existingRun, schoolId: scope.schoolId };
      }

      const defaultBands: GradeBandDefinition[] = exam.gradingScale?.bands.length
        ? exam.gradingScale.bands.map((b) => ({
            gradeLabel: b.gradeLabel,
            minScore: Number(b.minScore),
            maxScore: Number(b.maxScore),
            maxExclusive: b.maxExclusive,
            gradePoint: b.gradePoint ? Number(b.gradePoint) : null,
            isPassing: b.isPassing,
            displayOrder: b.displayOrder,
          }))
        : [...PERCENTAGE_STANDARD_DEFAULT_BANDS];

      const prevRun = await tx.resultCalculationRun.findFirst({
        where: { schoolId: scope.schoolId, examinationId: exam.id },
        orderBy: { runNumber: "desc" },
        select: { runNumber: true },
      });
      const prevVersion = await tx.resultVersion.findFirst({
        where: { schoolId: scope.schoolId, examinationId: exam.id },
        orderBy: { versionNumber: "desc" },
      });

      const snapshotHash = createHash("sha256")
        .update(
          JSON.stringify(
            allMarks.map((m) => [m.id, m.obtainedMarks, m.graceMarks, m.attendanceStatus]),
          ),
        )
        .digest("hex");

      const run = await tx.resultCalculationRun.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          examinationId: exam.id,
          policyVersionId: exam.policyVersionId,
          gradingScaleId: exam.gradingScaleId,
          runNumber: (prevRun?.runNumber ?? 0) + 1,
          status: "CALCULATING",
          idempotencyKey: idemKey,
          inputSnapshotHash: snapshotHash,
          triggeredByUserId: scope.actorId,
          startedAt: new Date(),
        },
      });

      const version = await tx.resultVersion.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          examinationId: exam.id,
          calculationRunId: run.id,
          versionNumber: (prevVersion?.versionNumber ?? 0) + 1,
          versionHash: snapshotHash,
          status: "CALCULATED",
          isPublished: false,
        },
      });

      if (prevVersion && !prevVersion.supersededById && !prevVersion.isPublished) {
        await tx.resultVersion.update({
          where: { id: prevVersion.id },
          data: { supersededById: version.id },
        });
      }

      const calculatedRows = [];
      let exceptions = 0;

      for (const el of exam.eligibilities) {
        const studentMarks = allMarks.filter((m) => m.studentId === el.studentId);
        const marksByComp = new Map(studentMarks.map((m) => [m.componentId, m]));

        const subjectInputs = exam.examSubjects.map((es) => ({
          examinationSubjectId: es.id,
          subjectId: es.subjectId,
          subjectCode: es.subject.code,
          subjectName: es.subject.name,
          isCompulsory: es.isCompulsory,
          requiresComponentPass: es.requiresComponentPass,
          maxMarks: Number(es.maxMarks),
          passingMarks: Number(es.passingMarks),
          weightBps: es.weightBps,
          gradingBands: es.gradingScale?.bands.map((b) => ({
            gradeLabel: b.gradeLabel,
            minScore: Number(b.minScore),
            maxScore: Number(b.maxScore),
            maxExclusive: b.maxExclusive,
            gradePoint: b.gradePoint ? Number(b.gradePoint) : null,
            isPassing: b.isPassing,
            displayOrder: b.displayOrder,
          })),
          components: es.components.map((comp) => {
            const entry = marksByComp.get(comp.id);
            return {
              componentId: comp.id,
              componentCode: comp.code,
              componentName: comp.name,
              kind: comp.kind,
              maxMarks: Number(comp.maxMarks),
              passingMarks: comp.passingMarks ? Number(comp.passingMarks) : null,
              weightBps: comp.weightBps,
              obtainedMarks:
                entry?.obtainedMarks !== null && entry?.obtainedMarks !== undefined
                  ? Number(entry.obtainedMarks)
                  : null,
              graceMarks: entry ? Number(entry.graceMarks) : 0,
              attendanceStatus: entry?.attendanceStatus ?? "NOT_MARKED",
            };
          }),
        }));

        const calc = calculateStudentExaminationResult({
          studentId: el.studentId,
          subjects: subjectInputs,
          defaultGradingBands: defaultBands,
          overallPassingPctBps: exam.policyVersion?.overallPassingPctBps ?? 3300,
          absentScoredZeroPolicy: exam.policyVersion?.absentScoredZero ?? false,
          gpaEnabled: exam.policyVersion?.gpaEnabled ?? false,
          roundingMode:
            (exam.policyVersion?.roundingMode as "HALF_UP" | "FLOOR" | "CEIL") ?? "HALF_UP",
        });

        if (calc.status === "INCOMPLETE") exceptions += 1;
        calculatedRows.push({
          eligibility: el,
          calc,
          academicClassId:
            exam.examClasses[0]?.academicClassId ?? exam.examSubjects[0]!.academicClassId,
        });
      }

      const rankMap = exam.rankingEnabled
        ? assignOptionalClassRanks(
            calculatedRows.map((r) => ({
              studentId: r.calc.studentId,
              status: r.calc.status,
              percentage: r.calc.percentage,
              obtainedMarksTotal: r.calc.obtainedMarksTotal,
            })),
          )
        : new Map<string, number>();

      for (const item of calculatedRows) {
        const studentRes = await tx.studentExaminationResult.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            academicSessionId: exam.academicSessionId,
            branchId: exam.branchId,
            examinationId: exam.id,
            resultVersionId: version.id,
            studentId: item.calc.studentId,
            studentEnrollmentId: item.eligibility.studentEnrollmentId,
            academicClassId: item.academicClassId,
            maxMarksTotal: item.calc.maxMarksTotal,
            obtainedMarksTotal: item.calc.obtainedMarksTotal,
            percentage: item.calc.percentage,
            overallGrade: item.calc.overallGrade,
            gpa: item.calc.gpa,
            rankInClass: rankMap.get(item.calc.studentId) ?? null,
            status: item.calc.status,
            missingCount: item.calc.missingCount,
            isPublished: false,
          },
        });

        if (item.calc.subjectResults.length > 0) {
          await tx.studentSubjectResult.createMany({
            data: item.calc.subjectResults.map((sr) => ({
              id: randomUUID(),
              schoolId: scope.schoolId,
              studentResultId: studentRes.id,
              examinationSubjectId: sr.examinationSubjectId,
              studentId: item.calc.studentId,
              subjectId: sr.subjectId,
              maxMarks: sr.maxMarks,
              obtainedMarks: sr.obtainedMarks,
              weightedMarks: sr.weightedMarks,
              graceMarksApplied: sr.graceMarksApplied,
              percentage: sr.percentage,
              grade: sr.grade,
              gradePoint: sr.gradePoint,
              status: sr.status,
              componentBreakdown: sr.componentBreakdown as unknown as object,
              isMissingAssessment: sr.isMissingAssessment,
            })),
          });
        }
      }

      const completedRun = await tx.resultCalculationRun.update({
        where: { id: run.id },
        data: {
          status: exceptions > 0 ? "REVIEW_REQUIRED" : "COMPLETED",
          processedCount: calculatedRows.length,
          exceptionCount: exceptions,
          completedAt: new Date(),
        },
      });

      // Never auto-publishes results
      await tx.examination.update({
        where: { id: exam.id },
        data: { status: "RESULT_CALCULATED" },
      });

      await recordExaminationAudit(tx, scope, {
        action: "RESULTS_CALCULATED",
        entityType: "ResultVersion",
        entityId: version.id,
        metadata: {
          versionNumber: version.versionNumber,
          processedCount: calculatedRows.length,
          exceptions,
        },
      });

      return { run: completedRun, version, schoolId: scope.schoolId };
    },
    { requireFeatureKey: "examinations" },
  );

  await invalidateExaminationCaches(res.schoolId);
  return res;
}

export async function applyGraceMarksModeration(rawInput: unknown) {
  const input = graceModerationSchema.parse(rawInput);
  return runExaminationsTransaction(
    ["marks.approve", "school.exams.marks.approve", "school.exams.results.review"],
    async (tx, scope) => {
      const entry = await tx.marksEntry.findFirst({
        where: { id: input.marksEntryId, schoolId: scope.schoolId },
        include: {
          examination: { include: { policyVersion: true } },
        },
      });
      if (!entry) {
        throw new ExaminationsServiceError("Marks entry not found.", 404, "MARKS_ENTRY_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, entry.examination.branchId);
      const published = await tx.resultVersion.findFirst({
        where: { schoolId: scope.schoolId, examinationId: entry.examinationId, isPublished: true },
        select: { id: true },
      });
      if (published) {
        throw new ExaminationsServiceError(
          "Cannot apply inline grace marks after result publication; use correction request workflow.",
          409,
          "RESULT_ALREADY_PUBLISHED",
        );
      }

      const policyLimit = Number(entry.examination.policyVersion?.maxGraceMarksPerSubj ?? 5);
      const originalMarks = Number(entry.obtainedMarks ?? 0);
      try {
        validateGraceMarksApplication({
          originalObtainedMarks: originalMarks,
          proposedGraceMarks: input.graceMarks,
          subjectMaxMarks: Number(entry.maxMarksSnapshot),
          policyMaxGracePerSubject: policyLimit,
          reason: input.reason,
        });
      } catch (err) {
        throw new ExaminationsServiceError((err as Error).message, 400, "INVALID_GRACE_MODERATION");
      }

      const updated = await tx.marksEntry.update({
        where: { id: entry.id },
        data: {
          graceMarks: input.graceMarks,
          remarks: input.reason,
        },
      });
      await recordExaminationAudit(tx, scope, {
        action: "GRACE_MARKS_APPLIED",
        entityType: "MarksEntry",
        entityId: entry.id,
        metadata: { graceMarks: input.graceMarks },
      });
      return updated;
    },
    { requireFeatureKey: "examinations" },
  );
}

export async function approveResultVersion(examinationId: string, rawInput: unknown) {
  const input = resultApprovalSchema.parse(rawInput);
  const res = await runExaminationsTransaction(
    ["results.approve", "school.exams.results.approve"],
    async (tx, scope) => {
      const exam = await tx.examination.findFirst({
        where: { id: examinationId, schoolId: scope.schoolId },
      });
      if (!exam) {
        throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, exam.branchId);

      const version = input.resultVersionId
        ? await tx.resultVersion.findFirst({
            where: { id: input.resultVersionId, schoolId: scope.schoolId, examinationId: exam.id },
          })
        : await tx.resultVersion.findFirst({
            where: { schoolId: scope.schoolId, examinationId: exam.id },
            orderBy: { versionNumber: "desc" },
          });
      if (!version) {
        throw new ExaminationsServiceError(
          "No calculated result version exists.",
          404,
          "RESULT_VERSION_NOT_FOUND",
        );
      }

      const unapprovedCount = await tx.marksSubmission.count({
        where: {
          schoolId: scope.schoolId,
          examinationId: exam.id,
          status: { notIn: ["APPROVED", "LOCKED"] },
        },
      });

      try {
        assertResultVersionApprovable({
          resultStatus: version.status,
          versionHash: version.versionHash,
          unresolvedIncompleteSubmissionsCount: input.decision === "APPROVED" ? unapprovedCount : 0,
        });
      } catch (err) {
        throw new ExaminationsServiceError((err as Error).message, 409, "RESULT_APPROVAL_BLOCKED");
      }

      const approval = await tx.resultApproval.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          examinationId: exam.id,
          resultVersionId: version.id,
          stepRole: input.stepRole,
          decision: input.decision,
          actorUserId: scope.actorId,
          comments: input.comments ?? null,
        },
      });

      if (input.decision === "APPROVED") {
        await tx.resultVersion.update({
          where: { id: version.id },
          data: { status: "APPROVED" },
        });
        await tx.examination.update({
          where: { id: exam.id },
          data: { status: "RESULT_APPROVED" },
        });
      } else {
        await tx.resultVersion.update({
          where: { id: version.id },
          data: { status: "REJECTED" },
        });
      }

      await recordExaminationAudit(tx, scope, {
        action: `RESULT_${input.decision}`,
        entityType: "ResultVersion",
        entityId: version.id,
        metadata: { stepRole: input.stepRole, versionNumber: version.versionNumber },
      });

      return { approval, resultVersionId: version.id, schoolId: scope.schoolId };
    },
    { requireFeatureKey: "examinations" },
  );

  await invalidateExaminationCaches(res.schoolId);
  return res.approval;
}

export async function publishOrScheduleResultVersion(examinationId: string, rawInput: unknown) {
  const input = resultPublishSchema.parse(rawInput ?? {});
  const res = await runExaminationsTransaction(
    ["results.publish", "school.exams.results.publish"],
    async (tx, scope) => {
      const exam = await tx.examination.findFirst({
        where: { id: examinationId, schoolId: scope.schoolId },
      });
      if (!exam) {
        throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, exam.branchId);

      const version = input.resultVersionId
        ? await tx.resultVersion.findFirst({
            where: { id: input.resultVersionId, schoolId: scope.schoolId, examinationId: exam.id },
            include: { approvals: true },
          })
        : await tx.resultVersion.findFirst({
            where: { schoolId: scope.schoolId, examinationId: exam.id },
            orderBy: { versionNumber: "desc" },
            include: { approvals: true },
          });
      if (!version) {
        throw new ExaminationsServiceError(
          "No result version available.",
          404,
          "RESULT_VERSION_NOT_FOUND",
        );
      }

      const scheduledFor = input.scheduledForIso ? new Date(input.scheduledForIso) : null;
      const isFutureSchedule = scheduledFor && scheduledFor.getTime() > Date.now();
      const hasApprovedStep = version.approvals.some((a) => a.decision === "APPROVED");

      try {
        assertResultVersionPublishable({
          resultVersionStatus: version.status,
          hasAuthorizedApprovals: hasApprovedStep,
          scheduledFor: isFutureSchedule ? null : scheduledFor,
          now: new Date(),
        });
      } catch (err) {
        throw new ExaminationsServiceError((err as Error).message, 409, "RESULT_PUBLISH_BLOCKED");
      }

      const studentCount = await tx.studentExaminationResult.count({
        where: { schoolId: scope.schoolId, resultVersionId: version.id },
      });

      if (isFutureSchedule) {
        const scheduled = await tx.resultPublication.upsert({
          where: {
            schoolId_resultVersionId: { schoolId: scope.schoolId, resultVersionId: version.id },
          },
          create: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            examinationId: exam.id,
            resultVersionId: version.id,
            status: "SCHEDULED",
            scheduledFor,
            affectedStudentCount: studentCount,
          },
          update: {
            status: "SCHEDULED",
            scheduledFor,
            cancelledAt: null,
            cancelledReason: null,
            affectedStudentCount: studentCount,
          },
        });
        return { publication: scheduled, schoolId: scope.schoolId };
      }

      // Immediate release: mark version + student results published atomically
      const publishedAt = new Date();
      const pub = await tx.resultPublication.upsert({
        where: {
          schoolId_resultVersionId: { schoolId: scope.schoolId, resultVersionId: version.id },
        },
        create: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          examinationId: exam.id,
          resultVersionId: version.id,
          status: "PUBLISHED",
          publishedAt,
          publishedByUserId: scope.actorId,
          affectedStudentCount: studentCount,
          publicationSnapshot: {
            versionNumber: version.versionNumber,
            versionHash: version.versionHash,
          },
        },
        update: {
          status: "PUBLISHED",
          publishedAt,
          publishedByUserId: scope.actorId,
          cancelledAt: null,
          affectedStudentCount: studentCount,
        },
      });

      await tx.resultVersion.update({
        where: { id: version.id },
        data: { status: "PUBLISHED", isPublished: true },
      });
      await tx.studentExaminationResult.updateMany({
        where: { schoolId: scope.schoolId, resultVersionId: version.id },
        data: { isPublished: true },
      });
      await tx.examination.update({
        where: { id: exam.id },
        data: { status: "RESULT_PUBLISHED" },
      });

      await enqueueCommunicationOutboxEventInTx(tx, {
        schoolId: scope.schoolId,
        branchId: exam.branchId,
        aggregateType: "ResultPublication",
        aggregateId: pub.id,
        eventName: "exam.result.published",
        idempotencyKey: `exam:result:${exam.id}:${version.id}`,
        payload: {
          examinationId: exam.id,
          resultVersionId: version.id,
          exam_name: exam.name,
          isResultPublished: true,
        },
      });

      // Notify authorized linked students and guardians without leaking marks in notification copy
      const affectedStudentIds = (
        await tx.studentExaminationResult.findMany({
          where: { schoolId: scope.schoolId, resultVersionId: version.id },
          select: { studentId: true },
        })
      ).map((r) => r.studentId);

      const [studentUsers, guardianUsers] = await Promise.all([
        tx.studentAccountLink.findMany({
          where: {
            schoolId: scope.schoolId,
            studentId: { in: affectedStudentIds },
            status: "ACTIVE",
          },
          select: { userId: true },
        }),
        tx.studentGuardianRelationship.findMany({
          where: {
            schoolId: scope.schoolId,
            studentId: { in: affectedStudentIds },
            status: "ACTIVE",
            canAccessAcademics: true,
          },
          include: {
            guardian: {
              include: { accountLinks: { select: { userId: true, status: true } } },
            },
          },
        }),
      ]);

      const recipientUserIds = new Set<string>();
      for (const s of studentUsers) recipientUserIds.add(s.userId);
      for (const g of guardianUsers) {
        for (const link of g.guardian.accountLinks) {
          if (link.status === "ACTIVE") {
            recipientUserIds.add(link.userId);
          }
        }
      }

      if (recipientUserIds.size > 0) {
        await tx.schoolNotification.createMany({
          data: Array.from(recipientUserIds).map((recipientUserId) => ({
            id: randomUUID(),
            schoolId: scope.schoolId,
            branchId: exam.branchId,
            recipientUserId,
            category: "EXAMINATIONS",
            severity: "INFO",
            title: `Examination Result Published: ${exam.name}`,
            body: `Official results for ${exam.name} are now available in your secure examination portal.`,
            actionHref: "/portal/examinations/results",
            entityType: "ResultVersion",
            entityId: version.id,
            dedupeKey: `exam-pub:${version.id}`,
          })),
          skipDuplicates: true,
        });
      }

      await recordExaminationAudit(tx, scope, {
        action: "RESULT_PUBLISHED",
        entityType: "ResultVersion",
        entityId: version.id,
        metadata: { versionNumber: version.versionNumber, affectedStudents: studentCount },
      });

      return { publication: pub, schoolId: scope.schoolId };
    },
    { requireFeatureKey: "examinations" },
  );

  await invalidateExaminationCaches(res.schoolId);
  return res.publication;
}

export async function listStudentExaminationResults(filters?: {
  examinationId?: string;
  studentId?: string;
}) {
  return runExaminationsTransaction(
    ["results.view", "school.exams.view", "school.results.view.own", "school.results.view.linked"],
    async (tx, scope) => {
      const isParentOrStudent =
        scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN";

      if (filters?.studentId) {
        assertExaminationStudentScope(scope, filters.studentId);
      }

      return tx.studentExaminationResult.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(filters?.examinationId ? { examinationId: filters.examinationId } : {}),
          ...(scope.accessMode === "SELF_STUDENT"
            ? { studentId: scope.selfStudentId!, isPublished: true }
            : scope.accessMode === "LINKED_GUARDIAN"
              ? { studentId: { in: scope.linkedStudentIds }, isPublished: true }
              : filters?.studentId
                ? { studentId: filters.studentId }
                : {}),
          ...(isParentOrStudent ? { isPublished: true } : {}),
        },
        include: {
          student: { select: { id: true, admissionNumber: true, preferredDisplayName: true } },
          academicClass: { select: { id: true, name: true } },
          examination: { select: { id: true, code: true, name: true, status: true } },
          resultVersion: {
            select: { id: true, versionNumber: true, isPublished: true, status: true },
          },
          subjectResults: {
            include: { subject: { select: { id: true, code: true, name: true } } },
          },
        },
        orderBy: [{ createdAt: "desc" }],
        take: 150,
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

/** Student workspace read: never returns other students even when the user also holds staff grants. */
export async function listVerifiedOwnStudentResults() {
  return runExaminationsTransaction(
    ["results.view", "school.results.view.own"],
    async (tx, scope) => {
      const studentLink = await tx.studentAccountLink.findFirst({
        where: {
          schoolId: scope.schoolId,
          userId: scope.actor.userId,
          membershipId: scope.actorMembershipId,
          status: "ACTIVE",
        },
        select: { studentId: true },
      });
      if (!studentLink) {
        throw new ExaminationsServiceError(
          "No active student identity is linked to this membership.",
          403,
          "STUDENT_LINK_REQUIRED",
        );
      }

      return tx.studentExaminationResult.findMany({
        where: { schoolId: scope.schoolId, studentId: studentLink.studentId, isPublished: true },
        include: {
          student: { select: { id: true, admissionNumber: true, preferredDisplayName: true } },
          academicClass: { select: { id: true, name: true } },
          examination: { select: { id: true, code: true, name: true, status: true } },
          subjectResults: {
            include: { subject: { select: { id: true, code: true, name: true } } },
          },
        },
        orderBy: [{ createdAt: "desc" }],
        take: 150,
      });
    },
    { requireFeatureKey: "examinations", allowSuspendedSchoolReadOnly: true },
  );
}

/** Parent workspace read: always constrains results to verified academic relationships for this membership. */
export async function listVerifiedGuardianStudentResults(studentId?: string) {
  const parsedStudentId =
    studentId === undefined ? undefined : z.string().uuid().safeParse(studentId);
  if (parsedStudentId && !parsedStudentId.success)
    throw new ExaminationsServiceError("Child selection is invalid.", 400, "INVALID_STUDENT_ID");

  return runExaminationsTransaction(
    ["results.view", "school.results.view.linked"],
    async (tx, scope) => {
      const guardianLink = await tx.guardianAccountLink.findFirst({
        where: {
          schoolId: scope.schoolId,
          userId: scope.actor.userId,
          membershipId: scope.actorMembershipId,
          status: "ACTIVE",
        },
        select: { guardianId: true },
      });
      if (!guardianLink) {
        throw new ExaminationsServiceError(
          "No active guardian identity is linked to this membership.",
          403,
          "GUARDIAN_LINK_REQUIRED",
        );
      }

      const relationships = await tx.studentGuardianRelationship.findMany({
        where: {
          schoolId: scope.schoolId,
          guardianId: guardianLink.guardianId,
          status: "ACTIVE",
          verifiedAt: { not: null },
          canAccessAcademics: true,
        },
        select: { studentId: true },
      });
      const studentIds = relationships.map((relationship) => relationship.studentId);
      if (parsedStudentId?.success && !studentIds.includes(parsedStudentId.data))
        throw new ExaminationsServiceError(
          "This child is not available through an active guardian academic relationship.",
          404,
          "GUARDIAN_RELATIONSHIP_NOT_FOUND",
        );
      if (!studentIds.length) return [];

      return tx.studentExaminationResult.findMany({
        where: {
          schoolId: scope.schoolId,
          studentId: { in: parsedStudentId?.success ? [parsedStudentId.data] : studentIds },
          isPublished: true,
        },
        include: {
          student: { select: { id: true, admissionNumber: true, preferredDisplayName: true } },
          academicClass: { select: { id: true, name: true } },
          examination: { select: { id: true, code: true, name: true, status: true } },
          subjectResults: {
            include: { subject: { select: { id: true, code: true, name: true } } },
          },
        },
        orderBy: [{ createdAt: "desc" }],
        take: 150,
      });
    },
    { requireFeatureKey: "examinations", allowSuspendedSchoolReadOnly: true },
  );
}

export async function createRecheckingApplication(rawInput: unknown) {
  const input = recheckingCreateSchema.parse(rawInput);
  return runExaminationsTransaction(
    [
      "results.view",
      "school.results.view.own",
      "school.results.view.linked",
      "school.exams.corrections.request",
    ],
    async (tx, scope) => {
      const sr = await tx.studentExaminationResult.findFirst({
        where: {
          id: input.studentResultId,
          schoolId: scope.schoolId,
          examinationId: input.examinationId,
        },
        include: { subjectResults: { where: { subjectId: input.subjectId } } },
      });
      if (!sr || !sr.subjectResults[0]) {
        throw new ExaminationsServiceError(
          "Student subject result not found.",
          404,
          "RESULT_NOT_FOUND",
        );
      }
      assertExaminationStudentScope(scope, sr.studentId);
      if (!sr.isPublished) {
        throw new ExaminationsServiceError(
          "Rechecking applications apply only to published results.",
          409,
          "RESULT_NOT_PUBLISHED",
        );
      }

      return tx.recheckingApplication.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          examinationId: input.examinationId,
          studentResultId: sr.id,
          studentId: sr.studentId,
          subjectId: input.subjectId,
          reason: input.reason,
          status: "SUBMITTED",
          originalMarks: sr.subjectResults[0].obtainedMarks,
          requestedByUserId: scope.actorId,
        },
      });
    },
    {
      requireFeatureKey: "examinations",
      allowSelfStudentAccess: true,
      allowLinkedGuardianAccess: true,
    },
  );
}

export async function decideRecheckingApplication(applicationId: string, rawInput: unknown) {
  const input = recheckingDecisionSchema.parse(rawInput);
  return runExaminationsTransaction(
    ["school.exams.corrections.approve", "school.exams.results.review"],
    async (tx, scope) => {
      const app = await tx.recheckingApplication.findFirst({
        where: { id: applicationId, schoolId: scope.schoolId },
      });
      if (!app) {
        throw new ExaminationsServiceError("Rechecking application not found.", 404, "NOT_FOUND");
      }
      try {
        assertValidRecheckingTransition(app.status as RecheckingStatus, input.status);
      } catch (err) {
        throw new ExaminationsServiceError((err as Error).message, 409, "INVALID_TRANSITION");
      }
      if (
        input.status === "CORRECTION_APPROVED" &&
        !scope.permissions.has("school.exams.corrections.approve") &&
        !scope.hasSchoolWideAccess
      ) {
        throw new ExaminationsServiceError(
          "Correction approval requires authorized approver permissions.",
          403,
          "FORBIDDEN",
        );
      }
      return tx.recheckingApplication.update({
        where: { id: app.id },
        data: {
          status: input.status,
          revisedMarks: input.revisedMarks ?? app.revisedMarks,
          reviewNotes: input.reviewNotes ?? app.reviewNotes,
          reviewerUserId: scope.actorId,
          ...(input.status === "CORRECTION_APPROVED" ? { approverUserId: scope.actorId } : {}),
        },
      });
    },
    { requireFeatureKey: "examinations" },
  );
}

export async function requestAndDecideMarksCorrection(
  rawInput: unknown,
  correctionRequestIdToDecide?: string,
) {
  if (!correctionRequestIdToDecide) {
    const input = marksCorrectionRequestSchema.parse(rawInput);
    return runExaminationsTransaction(
      ["school.exams.corrections.request", "marks.enter"],
      async (tx, scope) => {
        const entry = await tx.marksEntry.findFirst({
          where: { id: input.marksEntryId, schoolId: scope.schoolId },
        });
        if (!entry) {
          throw new ExaminationsServiceError(
            "Marks entry not found.",
            404,
            "MARKS_ENTRY_NOT_FOUND",
          );
        }
        return tx.marksCorrectionRequest.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            marksEntryId: entry.id,
            originalMarks: entry.obtainedMarks,
            proposedMarks: input.proposedMarks,
            reason: input.reason,
            status: "PENDING",
            requestedById: scope.actorId,
          },
        });
      },
      { requireFeatureKey: "examinations", allowTeacherAssignedScope: true },
    );
  }

  const input = marksCorrectionDecisionSchema.parse(rawInput);
  return runExaminationsTransaction(
    "school.exams.corrections.approve",
    async (tx, scope) => {
      const req = await tx.marksCorrectionRequest.findFirst({
        where: { id: correctionRequestIdToDecide, schoolId: scope.schoolId },
        include: { marksEntry: true },
      });
      if (!req || req.status !== "PENDING") {
        throw new ExaminationsServiceError(
          "Pending marks correction request not found.",
          404,
          "CORRECTION_NOT_FOUND",
        );
      }
      if (req.requestedById === scope.actorId && !scope.hasSchoolWideAccess) {
        throw new ExaminationsServiceError(
          "Self-approval of marks correction requests is not permitted.",
          403,
          "SELF_APPROVAL_FORBIDDEN",
        );
      }

      if (input.decision === "APPROVED") {
        const nextRev = req.marksEntry.revisionNumber + 1;
        await tx.$queryRaw`
          SELECT set_config('app.marks_correction_override', 'true', true)
        `.catch(() => undefined);
        await tx.marksEntry.update({
          where: { id: req.marksEntryId },
          data: {
            obtainedMarks: req.proposedMarks,
            revisionNumber: nextRev,
          },
        });

        await tx.marksEntryRevision.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            marksEntryId: req.marksEntryId,
            revisionNumber: nextRev,
            previousObtained: req.originalMarks,
            newObtained: req.proposedMarks,
            previousStatus: req.marksEntry.attendanceStatus,
            newStatus: req.marksEntry.attendanceStatus,
            reason: `Correction approved: ${input.decisionNotes}`,
            changedByUserId: scope.actorId,
          },
        });
      }

      const updated = await tx.marksCorrectionRequest.update({
        where: { id: req.id },
        data: {
          status: input.decision === "APPROVED" ? "APPLIED" : "REJECTED",
          approvedById: scope.actorId,
          decisionNotes: input.decisionNotes,
          decidedAt: new Date(),
        },
      });
      await recordExaminationAudit(tx, scope, {
        action: `MARKS_CORRECTION_${input.decision}`,
        entityType: "MarksCorrectionRequest",
        entityId: req.id,
        metadata: { marksEntryId: req.marksEntryId },
      });
      return updated;
    },
    { requireFeatureKey: "examinations" },
  );
}

export async function evaluateSupplementaryLink(input: {
  sourceExamId: string;
  supplementaryExamId: string;
  selectionPolicy?: "HIGHEST_VALID" | "LATEST_ATTEMPT" | "REPLACE_SUBJECT";
}) {
  return runExaminationsTransaction(
    "school.exams.supplementary.manage",
    async (tx, scope) => {
      const [sourceExam, suppExam] = await Promise.all([
        tx.examination.findFirst({ where: { id: input.sourceExamId, schoolId: scope.schoolId } }),
        tx.examination.findFirst({
          where: { id: input.supplementaryExamId, schoolId: scope.schoolId },
        }),
      ]);
      if (!sourceExam || !suppExam) {
        throw new ExaminationsServiceError(
          "Source or supplementary examination not found.",
          404,
          "EXAM_NOT_FOUND",
        );
      }
      const failedOrComp = await tx.studentExaminationResult.findMany({
        where: {
          schoolId: scope.schoolId,
          examinationId: sourceExam.id,
          isPublished: true,
          status: { in: ["COMPARTMENT", "FAIL"] },
        },
        include: { subjectResults: true },
      });
      const suppMarks = await tx.marksEntry.findMany({
        where: { schoolId: scope.schoolId, examinationId: suppExam.id },
      });
      const policy = input.selectionPolicy ?? "HIGHEST_VALID";

      const previews = failedOrComp.map((sr) => {
        const evaluatedSubjects = sr.subjectResults
          .filter((sub) => sub.status !== "PASS")
          .map((sub) => {
            const matchedSupp = suppMarks.find(
              (m) => m.studentId === sr.studentId && m.obtainedMarks !== null,
            );
            const selected = resolveSupplementaryAttemptScore({
              originalMarks: Number(sub.obtainedMarks),
              supplementaryMarks: matchedSupp?.obtainedMarks
                ? Number(matchedSupp.obtainedMarks)
                : null,
              policy,
              originalPassed: false,
            });
            return { subjectId: sub.subjectId, ...selected };
          });
        return { studentId: sr.studentId, originalStatus: sr.status, evaluatedSubjects };
      });

      const link = await tx.supplementaryExamination.upsert({
        where: {
          schoolId_sourceExamId_supplementaryExamId: {
            schoolId: scope.schoolId,
            sourceExamId: sourceExam.id,
            supplementaryExamId: suppExam.id,
          },
        },
        create: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          sourceExamId: sourceExam.id,
          supplementaryExamId: suppExam.id,
          selectionPolicy: policy,
          eligibleCount: failedOrComp.length,
          createdByUserId: scope.actorId,
        },
        update: {
          selectionPolicy: policy,
          eligibleCount: failedOrComp.length,
        },
      });

      return { link, previews };
    },
    { requireFeatureKey: "examinations" },
  );
}

export async function generateAndExecutePromotions(input: {
  examinationId: string;
  isFinalGraduatingGrade?: boolean;
  executePayload?: unknown;
}) {
  if (!input.executePayload) {
    return runExaminationsTransaction(
      "school.exams.promotions.recommend",
      async (tx, scope) => {
        const exam = await tx.examination.findFirst({
          where: { id: input.examinationId, schoolId: scope.schoolId },
        });
        if (!exam) {
          throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
        }
        const results = await tx.studentExaminationResult.findMany({
          where: { schoolId: scope.schoolId, examinationId: exam.id, isPublished: true },
          include: { subjectResults: true },
        });
        const recs = [];
        for (const r of results) {
          const allCompulsoryPassed = r.subjectResults.every(
            (s) => s.status === "PASS" || s.status === "EXEMPTED",
          );
          const rec = buildPromotionRecommendationFromResult({
            overallResultStatus: r.status,
            compulsorySubjectsPassed: allCompulsoryPassed,
            isFinalGraduatingGrade: Boolean(input.isFinalGraduatingGrade),
          });
          const row = await tx.promotionRecommendation.upsert({
            where: {
              schoolId_fromSessionId_studentId: {
                schoolId: scope.schoolId,
                fromSessionId: exam.academicSessionId,
                studentId: r.studentId,
              },
            },
            create: {
              id: randomUUID(),
              schoolId: scope.schoolId,
              branchId: exam.branchId,
              fromSessionId: exam.academicSessionId,
              examinationId: exam.id,
              studentId: r.studentId,
              enrollmentId: r.studentEnrollmentId,
              status: rec.recommendedStatus,
              rationale: `Result ${r.status} (${Number(r.percentage)}%) — awaiting human confirmation`,
              recommendedById: scope.actorId,
            },
            update: {
              status: rec.recommendedStatus,
              rationale: `Result ${r.status} (${Number(r.percentage)}%) — awaiting human confirmation`,
              recommendedById: scope.actorId,
            },
          });
          recs.push(row);
        }
        return recs;
      },
      { requireFeatureKey: "examinations" },
    );
  }

  const parsed = promotionExecuteSchema.parse(input.executePayload);
  return runExaminationsTransaction(
    ["school.exams.promotions.recommend", "students.manage_enrollment"],
    async (tx, scope) => {
      await requireUnlockedExaminationSession(tx, scope.schoolId, parsed.toSessionId);
      const promoted = [];
      for (const dec of parsed.decisions) {
        const rec = await tx.promotionRecommendation.findFirst({
          where: {
            id: dec.recommendationId,
            schoolId: scope.schoolId,
            examinationId: parsed.examinationId,
          },
          include: { enrollment: { select: { className: true } } },
        });
        if (!rec) continue;

        const updatedRec = await tx.promotionRecommendation.update({
          where: { id: rec.id },
          data: {
            status: dec.status,
            toSessionId: parsed.toSessionId,
            targetClassName: dec.targetClassName,
            approvedById: scope.actorId,
            approvedAt: new Date(),
          },
        });

        await tx.studentPromotion.upsert({
          where: {
            schoolId_studentId_toSessionId: {
              schoolId: scope.schoolId,
              studentId: rec.studentId,
              toSessionId: parsed.toSessionId,
            },
          },
          create: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            studentId: rec.studentId,
            fromSessionId: rec.fromSessionId,
            toSessionId: parsed.toSessionId,
            fromClass: rec.enrollment.className,
            toClass: dec.targetClassName,
            toSection: dec.toSection ?? null,
            decision: dec.status,
            idempotencyKey: `exam-promo-${rec.id}`,
            actorUserId: scope.actorId,
          },
          update: {
            toClass: dec.targetClassName,
            toSection: dec.toSection ?? null,
            decision: dec.status,
            actorUserId: scope.actorId,
          },
        });

        promoted.push(updatedRec);
      }

      await recordExaminationAudit(tx, scope, {
        action: "PROMOTION_DECISIONS_EXECUTED",
        entityType: "Examination",
        entityId: parsed.examinationId,
        metadata: { count: promoted.length },
      });
      return promoted;
    },
    { requireFeatureKey: "examinations" },
  );
}

export async function getExaminationAnalyticsAndExports(examinationId: string, exportCsv = false) {
  return runExaminationsTransaction(
    ["school.exams.reports.view", "school.exams.view", "results.view"],
    async (tx, scope) => {
      const results = await tx.studentExaminationResult.findMany({
        where: { schoolId: scope.schoolId, examinationId },
        include: {
          student: { select: { admissionNumber: true, preferredDisplayName: true } },
          studentEnrollment: { select: { className: true, sectionName: true } },
          subjectResults: { include: { subject: { select: { code: true, name: true } } } },
        },
        orderBy: [{ percentage: "desc" }],
      });

      const analytics = buildExaminationAnalytics(
        results.map((r) => ({
          studentId: r.studentId,
          className: r.studentEnrollment.className,
          sectionName: r.studentEnrollment.sectionName,
          percentage: Number(r.percentage),
          overallGrade: r.overallGrade,
          status: r.status,
          subjectResults: r.subjectResults.map((s) => ({
            subjectCode: s.subject.code,
            subjectName: s.subject.name,
            obtainedMarks: Number(s.obtainedMarks),
            maxMarks: Number(s.maxMarks),
            percentage: Number(s.percentage),
            status: s.status,
            isMissingAssessment: s.isMissingAssessment,
          })),
        })),
      );

      const csv = exportCsv
        ? exportTabulationRegisterCsv(
            results.map((r) => ({
              admissionNumber: r.student.admissionNumber,
              studentName: r.student.preferredDisplayName,
              className: `${r.studentEnrollment.className}${r.studentEnrollment.sectionName ? `-${r.studentEnrollment.sectionName}` : ""}`,
              obtainedTotal: Number(r.obtainedMarksTotal),
              maxTotal: Number(r.maxMarksTotal),
              percentage: Number(r.percentage),
              overallGrade: r.overallGrade ?? "-",
              status: r.status,
            })),
          )
        : null;

      return { analytics, csv, totalRecords: results.length };
    },
    { requireFeatureKey: "examinations", allowSuspendedSchoolReadOnly: true },
  );
}

export async function getExaminationDashboardSummary() {
  return runExaminationsTransaction(
    [
      "examinations.view",
      "school.exams.view",
      "marks.view",
      "school.results.view.own",
      "school.results.view.linked",
    ],
    async (tx, scope) => {
      const [
        upcomingCount,
        scheduledCount,
        marksSubmitted,
        marksTotal,
        resultsAwaitingApproval,
        publishedCount,
        recentExams,
      ] = await Promise.all([
        tx.examination.count({
          where: {
            schoolId: scope.schoolId,
            archivedAt: null,
            status: { in: ["SCHEDULED", "SCHEDULE_PUBLISHED", "IN_PROGRESS"] },
          },
        }),
        tx.examinationSchedule.count({ where: { schoolId: scope.schoolId } }),
        tx.marksSubmission.count({
          where: { schoolId: scope.schoolId, status: { in: ["SUBMITTED", "APPROVED", "LOCKED"] } },
        }),
        tx.marksSubmission.count({ where: { schoolId: scope.schoolId } }),
        tx.resultVersion.count({
          where: { schoolId: scope.schoolId, status: "CALCULATED", isPublished: false },
        }),
        tx.resultPublication.count({ where: { schoolId: scope.schoolId, status: "PUBLISHED" } }),
        tx.examination.findMany({
          where: { schoolId: scope.schoolId, archivedAt: null },
          include: {
            term: { select: { name: true } },
            examType: { select: { name: true } },
            _count: { select: { examSubjects: true, candidates: true, studentResults: true } },
          },
          orderBy: { startDate: "desc" },
          take: 6,
        }),
      ]);

      return {
        upcomingExaminations: upcomingCount,
        scheduledPapers: scheduledCount,
        marksCompletionPct: marksTotal > 0 ? Math.round((marksSubmitted / marksTotal) * 100) : 0,
        marksSubmissionsPending: Math.max(marksTotal - marksSubmitted, 0),
        resultsAwaitingApproval,
        publishedResultsCount: publishedCount,
        recentExaminations: recentExams,
      };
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
