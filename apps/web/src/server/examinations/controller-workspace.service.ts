import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  checkResultPublicationReadiness,
  comparePaperWithBlueprint,
  examControllerRecordPermissions,
  examRecordCreateSchema,
  examRecordTransitionSchema,
  generateExamRollNumberPreview,
  inspectSeatingCapacityGap,
  nextExamRecordStatus,
  validateInvigilatorReplacement,
  validateQuestionPaperDesign,
  type QuestionPaperSectionItem,
} from "@arclivo/examinations/controller";
import {
  ExaminationsServiceError,
  assertExaminationBranchAuthorized,
  invalidateExaminationCaches,
  recordExaminationAudit,
  runExaminationsTransaction,
} from "./examinations-auth";

const controllerActionSchema = z.discriminatedUnion("operation", [
  z
    .object({
      operation: z.literal("CREATE_RECORD"),
      record: examRecordCreateSchema,
    })
    .strict(),
  z
    .object({
      operation: z.literal("TRANSITION_RECORD"),
      transition: examRecordTransitionSchema,
    })
    .strict(),
  z
    .object({
      operation: z.literal("REPLACE_INVIGILATOR"),
      assignmentId: z.string().uuid(),
      replacementEmployeeId: z.string().uuid(),
      reason: z.string().trim().min(4).max(300),
      idempotencyKey: z.string().trim().min(8).max(128),
    })
    .strict(),
  z
    .object({
      operation: z.literal("ALLOCATE_ROLL_NUMBERS"),
      examinationId: z.string().uuid(),
      prefix: z.string().trim().min(1).max(24),
      startingNumber: z.number().int().min(1).max(999999),
      padLength: z.number().int().min(2).max(8).default(3),
      confirm: z.boolean().default(false),
    })
    .strict(),
  z
    .object({
      operation: z.literal("MOVE_SEAT"),
      examinationId: z.string().uuid(),
      seatId: z.string().uuid(),
      targetRoomId: z.string().uuid(),
      targetRowIndex: z.number().int().min(1).max(50),
      targetColIndex: z.number().int().min(1).max(50),
    })
    .strict(),
]);

export async function getExamControllerWorkspace(filters?: {
  examinationId?: string;
  kind?: string;
}) {
  return runExaminationsTransaction(
    ["examinations.view", "school.exams.view", "marks.view", "school.exams.marks.view"],
    async (tx, scope) => {
      const isRestrictedStaff =
        scope.accessMode === "SELF_STUDENT" ||
        scope.accessMode === "LINKED_GUARDIAN";
      if (isRestrictedStaff) {
        throw new ExaminationsServiceError(
          "Examination controller workspace is restricted to authorized examination personnel.",
          403,
          "CONTROLLER_ACCESS_DENIED",
        );
      }

      const branchIds =
        scope.branchScopeMode === "SINGLE_BRANCH" && scope.activeBranchId
          ? [scope.activeBranchId]
          : scope.authorizedBranchIds;

      const exams = await tx.examination.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(branchIds.length > 0 ? { branchId: { in: branchIds } } : {}),
          ...(scope.activeAcademicSessionId
            ? { academicSessionId: scope.activeAcademicSessionId }
            : {}),
        },
        include: {
          examType: { select: { code: true, name: true } },
          academicSession: { select: { id: true, name: true } },
          branch: { select: { id: true, name: true } },
          _count: {
            select: {
              candidates: true,
              schedules: true,
              marksSubmissions: true,
              admitCards: true,
              seats: true,
              recheckingApps: true,
            },
          },
        },
        orderBy: [{ startDate: "desc" }],
        take: 40,
      });

      const activeExamId =
        filters?.examinationId && exams.some((e) => e.id === filters.examinationId)
          ? filters.examinationId
          : (exams[0]?.id ?? null);

      const canViewConfidential =
        scope.permissions.has("examinations.approve_results") ||
        scope.permissions.has("school.exams.configure") ||
        scope.permissions.has("school.exams.manage");

      const [
        records,
        rooms,
        pendingMarks,
        unverifiedMarks,
        pendingCorrections,
        openRechecking,
        invigilatorCount,
        candidatesCount,
        eligibleCount,
        approvedVersion,
        todaySchedules,
        selfEmployee,
      ] = await Promise.all([
        tx.examinationControllerRecord.findMany({
          where: {
            schoolId: scope.schoolId,
            ...(activeExamId ? { OR: [{ examinationId: activeExamId }, { examinationId: null }] } : {}),
            ...(filters?.kind ? { kind: filters.kind } : {}),
            ...(canViewConfidential
              ? {}
              : {
                  OR: [{ confidential: false }, { actorUserId: scope.actorId }],
                }),
          },
          include: {
            events: {
              orderBy: { createdAt: "desc" },
              take: 5,
            },
          },
          orderBy: { createdAt: "desc" },
          take: 150,
        }),
        tx.examinationRoom.findMany({
          where: {
            schoolId: scope.schoolId,
            ...(branchIds.length > 0 ? { branchId: { in: branchIds } } : {}),
          },
          include: { classroom: { select: { id: true, code: true, name: true, building: true } } },
        }),
        tx.marksSubmission.count({
          where: {
            schoolId: scope.schoolId,
            ...(activeExamId ? { examinationId: activeExamId } : {}),
            status: { in: ["DRAFT", "CHANGES_REQUESTED", "REOPENED"] },
          },
        }),
        tx.marksSubmission.count({
          where: {
            schoolId: scope.schoolId,
            ...(activeExamId ? { examinationId: activeExamId } : {}),
            status: { in: ["SUBMITTED", "UNDER_REVIEW"] },
          },
        }),
        tx.marksCorrectionRequest.count({
          where: {
            schoolId: scope.schoolId,
            status: "PENDING",
          },
        }),
        tx.recheckingApplication.count({
          where: {
            schoolId: scope.schoolId,
            ...(activeExamId ? { examinationId: activeExamId } : {}),
            status: { in: ["SUBMITTED", "UNDER_REVIEW"] },
          },
        }),
        tx.invigilatorAssignment.count({
          where: {
            schoolId: scope.schoolId,
            schedule: activeExamId ? { examinationId: activeExamId } : undefined,
          },
        }),
        tx.examinationCandidate.count({
          where: { schoolId: scope.schoolId, ...(activeExamId ? { examinationId: activeExamId } : {}) },
        }),
        tx.examinationEligibility.count({
          where: { schoolId: scope.schoolId, ...(activeExamId ? { examinationId: activeExamId } : {}), eligible: true },
        }),
        activeExamId
          ? tx.resultVersion.findFirst({
              where: { schoolId: scope.schoolId, examinationId: activeExamId, status: { in: ["APPROVED", "PUBLISHED"] } },
              select: { id: true },
            })
          : Promise.resolve(null),
        tx.examinationSchedule.findMany({
          where: {
            schoolId: scope.schoolId,
            examDate: {
              gte: new Date(new Date().toISOString().slice(0, 10)),
              lte: new Date(`${new Date().toISOString().slice(0, 10)}T23:59:59.999Z`),
            },
          },
          include: {
            examination: { select: { id: true, name: true } },
            academicClass: { select: { name: true } },
            subject: { select: { name: true, code: true } },
            examinationRoom: { include: { classroom: { select: { name: true } } } },
          },
          orderBy: { startMinute: "asc" },
          take: 25,
        }),
        scope.employeeId
          ? tx.employee.findFirst({
              where: { id: scope.employeeId, schoolId: scope.schoolId },
              select: { id: true, employeeCode: true, displayName: true, status: true },
            })
          : Promise.resolve(null),
      ]);

      const seatingCapacity = inspectSeatingCapacityGap({
        rooms: rooms.map((r) => ({
          id: r.id,
          name: r.classroom.name,
          examCapacity: r.examCapacity,
          isAvailableForExam: r.isAvailableForExam,
        })),
        totalCandidates: candidatesCount,
      });

      const incompleteResults = activeExamId
        ? await tx.studentExaminationResult.count({
            where: { schoolId: scope.schoolId, examinationId: activeExamId, status: "INCOMPLETE" },
          })
        : 0;

      const publicationReadiness = checkResultPublicationReadiness({
        pendingMarksCount: pendingMarks,
        unverifiedMarksCount: unverifiedMarks,
        incompleteStudentCount: incompleteResults,
        approvedResultVersionId: approvedVersion?.id ?? null,
        unresolvedRecheckingCount: openRechecking,
      });

      const alerts: Array<{
        id: string;
        category: string;
        severity: "INFO" | "WARNING" | "URGENT";
        title: string;
        detail: string;
        targetRoute: string;
      }> = [];

      if (!seatingCapacity.sufficient) {
        alerts.push({
          id: "alert-capacity",
          category: "INSUFFICIENT_EXAM_CAPACITY",
          severity: "URGENT",
          title: `Shortfall of ${seatingCapacity.shortage} exam seat(s)`,
          detail: `${seatingCapacity.totalAvailableSeats} seat(s) available for ${candidatesCount} registered candidate(s).`,
          targetRoute: "/(roles)/exams-halls",
        });
      }
      if (pendingMarks > 0 || unverifiedMarks > 0) {
        alerts.push({
          id: "alert-marks",
          category: "PENDING_MARKS_SUBMISSION",
          severity: "WARNING",
          title: `${pendingMarks} draft + ${unverifiedMarks} pending verification`,
          detail: "Complete teacher marks verification before result calculation.",
          targetRoute: "/(roles)/exams-verification",
        });
      }
      const pendingPapers = records.filter(
        (r) => r.kind === "QUESTION_PAPER" && ["SUBMITTED", "UNDER_REVIEW", "RETURNED"].includes(r.status),
      ).length;
      if (pendingPapers > 0) {
        alerts.push({
          id: "alert-qp",
          category: "QUESTION_PAPER_REVIEW_PENDING",
          severity: "WARNING",
          title: `${pendingPapers} question paper(s) awaiting review`,
          detail: "Review confidential papers and internal choices before timetable launch.",
          targetRoute: "/(roles)/exams-papers",
        });
      }
      const openIncidents = records.filter(
        (r) => r.kind === "EXAM_INCIDENT" && !["RESOLVED", "CLOSED"].includes(r.status),
      ).length;
      if (openIncidents > 0) {
        alerts.push({
          id: "alert-incident",
          category: "EXAM_INCIDENT_OPEN",
          severity: "URGENT",
          title: `${openIncidents} open examination incident(s)`,
          detail: "Confidential review required; no automated penalty applied.",
          targetRoute: "/(roles)/exams-attendance",
        });
      }
      if (openRechecking > 0) {
        alerts.push({
          id: "alert-recheck",
          category: "OVERDUE_RECHECKING",
          severity: "WARNING",
          title: `${openRechecking} open rechecking application(s)`,
          detail: "Complete evaluator review and preserve result revision hashes.",
          targetRoute: "/(roles)/exams-results",
        });
      }

      const paperCounts = {
        submitted: records.filter((r) => r.kind === "QUESTION_PAPER" && r.status === "SUBMITTED").length,
        approved: records.filter((r) => r.kind === "QUESTION_PAPER" && ["APPROVED", "FINALIZED"].includes(r.status)).length,
        returned: records.filter((r) => r.kind === "QUESTION_PAPER" && r.status === "RETURNED").length,
      };

      return {
        examinations: exams.map(({ _count, examType, ...exam }) => ({
          ...exam,
          examinationType: examType,
          _count: { ..._count, recheckingApplications: _count.recheckingApps },
        })),
        activeExamId,
        overview: {
          totalExaminations: exams.length,
          upcomingExaminations: exams.filter((e) => ["DRAFT", "CONFIGURED", "SCHEDULED", "SCHEDULE_PUBLISHED"].includes(e.status)).length,
          ongoingExaminations: exams.filter((e) => ["IN_PROGRESS", "MARKS_ENTRY", "MARKS_REVIEW"].includes(e.status)).length,
          completedExaminations: exams.filter((e) => ["RESULT_PUBLISHED", "COMPLETED", "ARCHIVED"].includes(e.status)).length,
          registeredStudents: candidatesCount,
          eligibleStudents: eligibleCount,
          examinationRooms: rooms.length,
          assignedInvigilators: invigilatorCount,
          pendingMarksSubmissions: pendingMarks,
          unverifiedMarksSubmissions: unverifiedMarks,
          pendingCorrections,
          openRechecking,
          paperCounts,
        },
        seatingCapacity,
        publicationReadiness,
        todaySchedules,
        alerts,
        records: records.map((r) => ({
          id: r.id,
          examinationId: r.examinationId,
          academicClassId: r.academicClassId,
          subjectId: r.subjectId,
          roomId: r.roomId,
          kind: r.kind,
          title: r.title,
          status: r.status,
          priority: r.priority,
          confidential: r.confidential,
          assignedUserId: r.assignedUserId,
          dueAt: r.dueAt?.toISOString() ?? null,
          payload: r.payload,
          version: r.version,
          actorUserId: r.actorUserId,
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
          events: r.events.map((e) => ({
            id: e.id,
            action: e.action,
            actorUserId: e.actorUserId,
            payload: e.payload,
            createdAt: e.createdAt.toISOString(),
          })),
        })),
        employeeSelfSummary: selfEmployee,
      };
    },
    { requireFeatureKey: "examinations", allowSuspendedSchoolReadOnly: true, allowTeacherAssignedScope: true },
  );
}

export async function createOrUpdateControllerWorkspace(rawBody: unknown) {
  const input = controllerActionSchema.parse(rawBody);

  if (input.operation === "CREATE_RECORD") {
    const rec = input.record;
    const perm = examControllerRecordPermissions[rec.kind] ?? "school.exams.view";
    const result = await runExaminationsTransaction(
      [perm, "examinations.manage", "school.exams.manage"],
      async (tx, scope) => {
        if (rec.examinationId) {
          const exam = await tx.examination.findFirst({
            where: { id: rec.examinationId, schoolId: scope.schoolId },
            select: { id: true, branchId: true },
          });
          if (!exam) {
            throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
          }
          assertExaminationBranchAuthorized(scope, exam.branchId);
        }

        // Question paper validation: prevent double-counting OR choices and verify marks
        if (rec.kind === "QUESTION_PAPER" && Array.isArray(rec.data.questions)) {
          const validation = validateQuestionPaperDesign({
            declaredMaxMarks: Number(rec.data.declaredMaxMarks ?? 100),
            questions: rec.data.questions as QuestionPaperSectionItem[],
            requireAnswerKeys: Boolean(rec.data.requireAnswerKeys),
          });
          if (!validation.valid) {
            throw new ExaminationsServiceError(validation.errors.join("; "), 400, "INVALID_QUESTION_PAPER");
          }
          if (Array.isArray(rec.data.blueprintChapters)) {
            const cmp = comparePaperWithBlueprint({
              blueprintChapters: rec.data.blueprintChapters as Array<{ chapter: string; expectedMarks: number }>,
              questions: rec.data.questions as QuestionPaperSectionItem[],
            });
            (rec.data as Record<string, unknown>).blueprintComparison = cmp;
          }
        }

        const existing = await tx.examinationControllerRecord.findUnique({
          where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: rec.idempotencyKey } },
        });
        if (existing) {
          return { record: existing, idempotentHit: true, schoolId: scope.schoolId };
        }

        const created = await tx.examinationControllerRecord.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            branchId: scope.activeBranchId ?? scope.authorizedBranchIds[0] ?? null,
            examinationId: rec.examinationId ?? null,
            academicClassId: rec.academicClassId ?? null,
            subjectId: rec.subjectId ?? null,
            roomId: rec.roomId ?? null,
            kind: rec.kind,
            title: rec.title,
            status: rec.kind === "QUESTION_PAPER" ? "SUBMITTED" : "SUBMITTED",
            priority: rec.priority,
            confidential: rec.confidential || rec.kind === "QUESTION_PAPER" || rec.kind === "EXAM_INCIDENT",
            assignedUserId: rec.assignedUserId ?? null,
            dueAt: rec.dueAt ? new Date(rec.dueAt) : null,
            payload: { description: rec.description, ...rec.data } as object,
            version: 1,
            idempotencyKey: rec.idempotencyKey,
            actorUserId: scope.actorId,
          },
        });

        await tx.examinationControllerEvent.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            recordId: created.id,
            actorUserId: scope.actorId,
            action: "CREATE",
            payload: { kind: rec.kind, title: rec.title } as object,
            idempotencyKey: `${rec.idempotencyKey}:create`,
          },
        });

        await recordExaminationAudit(tx, scope, {
          action: `EXAM_CONTROLLER_${rec.kind}_CREATED`,
          entityType: "ExaminationControllerRecord",
          entityId: created.id,
          metadata: { confidential: created.confidential },
        });
        return { record: created, idempotentHit: false, schoolId: scope.schoolId };
      },
      { requireFeatureKey: "examinations" },
    );
    await invalidateExaminationCaches(result.schoolId);
    return { record: result.record, idempotentHit: result.idempotentHit };
  }

  if (input.operation === "TRANSITION_RECORD") {
    const tr = input.transition;
    const result = await runExaminationsTransaction(
      ["examinations.manage", "school.exams.configure", "school.exams.manage", "examinations.approve_results"],
      async (tx, scope) => {
        const existing = await tx.examinationControllerRecord.findFirst({
          where: { id: tr.id, schoolId: scope.schoolId },
        });
        if (!existing) {
          throw new ExaminationsServiceError("Controller record not found.", 404, "RECORD_NOT_FOUND");
        }
        if (existing.version !== tr.expectedVersion) {
          throw new ExaminationsServiceError(
            "Record version changed since you opened it. Refresh and retry.",
            409,
            "VERSION_CONFLICT",
          );
        }
        // Self-approval guard for question papers unless principal override exists
        if (
          existing.kind === "QUESTION_PAPER" &&
          (tr.action === "APPROVE" || tr.action === "FINALIZE") &&
          existing.actorUserId === scope.actorId &&
          !scope.hasSchoolWideAccess
        ) {
          throw new ExaminationsServiceError(
            "Paper authors cannot approve or finalize their own submitted question paper.",
            403,
            "SELF_APPROVAL_BLOCKED",
          );
        }

        const nextStatus = nextExamRecordStatus(
          existing.kind as never,
          existing.status,
          tr.action,
          Boolean(tr.materialChange),
        );

        const updated = await tx.examinationControllerRecord.update({
          where: { id: existing.id },
          data: {
            status: nextStatus,
            version: { increment: 1 },
            payload: {
              ...(typeof existing.payload === "object" && existing.payload ? existing.payload : {}),
              lastRemarks: tr.remarks,
              materialChangeReset: Boolean(tr.materialChange),
            } as object,
          },
        });

        await tx.examinationControllerEvent.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            recordId: existing.id,
            actorUserId: scope.actorId,
            action: tr.action,
            payload: { fromStatus: existing.status, toStatus: nextStatus, remarks: tr.remarks } as object,
            idempotencyKey: tr.idempotencyKey,
          },
        });

        return { record: updated, schoolId: scope.schoolId };
      },
      { requireFeatureKey: "examinations" },
    );
    await invalidateExaminationCaches(result.schoolId);
    return { record: result.record };
  }

  if (input.operation === "REPLACE_INVIGILATOR") {
    const res = await runExaminationsTransaction(
      ["school.exams.manage_invigilators", "examinations.manage"],
      async (tx, scope) => {
        const assignment = await tx.invigilatorAssignment.findFirst({
          where: { id: input.assignmentId, schoolId: scope.schoolId },
          include: { schedule: true },
        });
        if (!assignment) {
          throw new ExaminationsServiceError("Invigilator assignment not found.", 404, "ASSIGNMENT_NOT_FOUND");
        }
        const replacement = await tx.employee.findFirst({
          where: { id: input.replacementEmployeeId, schoolId: scope.schoolId, status: "ACTIVE", archivedAt: null },
          select: { id: true, displayName: true },
        });
        if (!replacement) {
          throw new ExaminationsServiceError("Replacement employee not found.", 404, "EMPLOYEE_NOT_FOUND");
        }

        const [leaveConflict, slotConflict] = await Promise.all([
          tx.leaveApplication.findFirst({
            where: {
              schoolId: scope.schoolId,
              employeeId: replacement.id,
              status: "APPROVED",
              startDate: { lte: assignment.schedule.examDate },
              endDate: { gte: assignment.schedule.examDate },
            },
            select: { id: true },
          }),
          tx.invigilatorAssignment.findFirst({
            where: {
              schoolId: scope.schoolId,
              employeeId: replacement.id,
              id: { not: assignment.id },
              schedule: {
                examDate: assignment.schedule.examDate,
                startMinute: { lt: assignment.schedule.endMinute },
                endMinute: { gt: assignment.schedule.startMinute },
              },
            },
            select: { id: true },
          }),
        ]);

        const decision = validateInvigilatorReplacement({
          replacementEmployeeId: replacement.id,
          onApprovedLeave: Boolean(leaveConflict),
          hasTeachingTimetableConflict: false,
          alreadyAssignedAtSameSlot: Boolean(slotConflict),
        });
        if (!decision.allowed) {
          throw new ExaminationsServiceError(decision.reason ?? "Invigilator conflict.", 409, "INVIGILATOR_CONFLICT");
        }

        const updated = await tx.invigilatorAssignment.update({
          where: { id: assignment.id },
          data: {
            employeeId: replacement.id,
            status: "ASSIGNED",
            notes: `Replaced prior invigilator: ${input.reason}`,
          },
        });

        await tx.examinationControllerRecord.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            branchId: assignment.schedule.branchId,
            examinationId: assignment.schedule.examinationId,
            roomId: assignment.roomId,
            kind: "INVIGILATOR_REPLACEMENT",
            title: `Invigilator replaced with ${replacement.displayName}`,
            status: "COMPLETED",
            priority: "HIGH",
            confidential: false,
            assignedUserId: scope.actorId,
            payload: {
              assignmentId: assignment.id,
              previousEmployeeId: assignment.employeeId,
              replacementEmployeeId: replacement.id,
              reason: input.reason,
            } as object,
            version: 1,
            idempotencyKey: input.idempotencyKey,
            actorUserId: scope.actorId,
          },
        });

        await recordExaminationAudit(tx, scope, {
          action: "INVIGILATOR_REPLACED",
          entityType: "InvigilatorAssignment",
          entityId: updated.id,
          metadata: { replacementEmployeeId: replacement.id },
        });
        return { assignment: updated, schoolId: scope.schoolId };
      },
      { requireFeatureKey: "examinations" },
    );
    await invalidateExaminationCaches(res.schoolId);
    return { assignment: res.assignment };
  }

  if (input.operation === "ALLOCATE_ROLL_NUMBERS") {
    return runExaminationsTransaction(
      ["examinations.manage", "school.exams.manage_seating", "school.exams.configure"],
      async (tx, scope) => {
        const exam = await tx.examination.findFirst({
          where: { id: input.examinationId, schoolId: scope.schoolId },
        });
        if (!exam) {
          throw new ExaminationsServiceError("Examination not found.", 404, "EXAM_NOT_FOUND");
        }
        assertExaminationBranchAuthorized(scope, exam.branchId);

        const eligible = await tx.examinationEligibility.findMany({
          where: { schoolId: scope.schoolId, examinationId: exam.id, eligible: true },
          include: {
            student: { select: { id: true, admissionNumber: true, preferredDisplayName: true } },
            studentEnrollment: { select: { id: true, className: true, sectionName: true } },
          },
          orderBy: [{ student: { preferredDisplayName: "asc" } }],
        });

        const existingCandidates = await tx.examinationCandidate.findMany({
          where: { schoolId: scope.schoolId, examinationId: exam.id },
          select: { studentId: true, examRollNumber: true },
        });
        const existingUsed = new Set(existingCandidates.map((c) => c.examRollNumber));

        const preview = generateExamRollNumberPreview({
          prefix: input.prefix,
          startingNumber: input.startingNumber,
          padLength: input.padLength,
          existingRollNumbers: existingUsed,
          students: eligible.map((e) => ({
            studentId: e.studentId,
            studentName: e.student.preferredDisplayName,
            admissionNumber: e.student.admissionNumber,
          })),
        });

        if (!input.confirm) {
          return { preview, confirmed: false, allocatedCount: 0 };
        }

        let allocatedCount = 0;
        for (let i = 0; i < eligible.length; i += 1) {
          const item = preview[i]!;
          const el = eligible[i]!;
          if (item.duplicateConflict) continue;
          await tx.examinationCandidate.upsert({
            where: {
              schoolId_examinationId_studentId: {
                schoolId: scope.schoolId,
                examinationId: exam.id,
                studentId: el.studentId,
              },
            },
            create: {
              id: randomUUID(),
              schoolId: scope.schoolId,
              examinationId: exam.id,
              studentId: el.studentId,
              studentEnrollmentId: el.studentEnrollmentId,
              examRollNumber: item.proposedRollNumber,
            },
            update: { examRollNumber: item.proposedRollNumber },
          });
          allocatedCount += 1;
        }
        return { preview, confirmed: true, allocatedCount };
      },
      { requireFeatureKey: "examinations" },
    );
  }

  // MOVE_SEAT — visual hall seat update preserving room bounds and unique seat lock
  const moved = await runExaminationsTransaction(
    ["school.exams.manage_seating", "examinations.manage"],
    async (tx, scope) => {
      const seat = await tx.examinationSeat.findFirst({
        where: { id: input.seatId, schoolId: scope.schoolId, examinationId: input.examinationId },
      });
      if (!seat) {
        throw new ExaminationsServiceError("Examination seat not found.", 404, "SEAT_NOT_FOUND");
      }
      const targetRoom = await tx.examinationRoom.findFirst({
        where: { id: input.targetRoomId, schoolId: scope.schoolId, isAvailableForExam: true },
        include: { classroom: { select: { code: true } } },
      });
      if (!targetRoom) {
        throw new ExaminationsServiceError("Target examination room is unavailable.", 400, "ROOM_UNAVAILABLE");
      }
      if (input.targetRowIndex > targetRoom.rowsCount || input.targetColIndex > targetRoom.columnsCount) {
        throw new ExaminationsServiceError("Seat coordinates exceed room dimensions.", 400, "SEAT_OUT_OF_BOUNDS");
      }
      const occupied = await tx.examinationSeat.findFirst({
        where: {
          schoolId: scope.schoolId,
          examinationId: input.examinationId,
          roomId: targetRoom.id,
          rowIndex: input.targetRowIndex,
          colIndex: input.targetColIndex,
          id: { not: seat.id },
        },
      });
      if (occupied) {
        throw new ExaminationsServiceError("Target seat is already assigned to another candidate.", 409, "SEAT_OCCUPIED");
      }
      const updatedSeat = await tx.examinationSeat.update({
        where: { id: seat.id },
        data: {
          roomId: targetRoom.id,
          rowIndex: input.targetRowIndex,
          colIndex: input.targetColIndex,
          seatCode: `${targetRoom.classroom.code}-R${input.targetRowIndex}C${input.targetColIndex}`,
        },
      });
      return { seat: updatedSeat, schoolId: scope.schoolId };
    },
    { requireFeatureKey: "examinations" },
  );
  await invalidateExaminationCaches(moved.schoolId);
  return { seat: moved.seat };
}
