import "server-only";
import {
  ExaminationsServiceError,
  assertExaminationBranchAuthorized,
  invalidateExaminationCaches,
  recordExaminationAudit,
  runExaminationsTransaction,
} from "./examinations-auth";

export async function cancelScheduledResultPublication(publicationId: string, reason: string) {
  const res = await runExaminationsTransaction(
    ["results.publish", "school.exams.results.publish"],
    async (tx, scope) => {
      const pub = await tx.resultPublication.findFirst({
        where: { id: publicationId, schoolId: scope.schoolId },
        include: { examination: { select: { branchId: true } } },
      });
      if (!pub) {
        throw new ExaminationsServiceError("Result publication record not found.", 404, "PUBLICATION_NOT_FOUND");
      }
      assertExaminationBranchAuthorized(scope, pub.examination.branchId);
      if (pub.status === "PUBLISHED") {
        throw new ExaminationsServiceError("Published results cannot be un-published directly; issue a revised result version.", 409, "ALREADY_PUBLISHED");
      }

      const cancelled = await tx.resultPublication.update({
        where: { id: pub.id },
        data: {
          status: "CANCELLED",
          cancelledAt: new Date(),
          cancelledReason: reason.trim() || "Cancelled by examination authority",
        },
      });
      await recordExaminationAudit(tx, scope, {
        action: "RESULT_PUBLICATION_CANCELLED",
        entityType: "ResultPublication",
        entityId: pub.id,
        metadata: { reason: cancelled.cancelledReason },
      });
      return { cancelled, schoolId: scope.schoolId };
    },
    { requireFeatureKey: "examinations" },
  );
  await invalidateExaminationCaches(res.schoolId);
  return res.cancelled;
}

export async function getExaminationCreationOptions() {
  return runExaminationsTransaction(
    ["examinations.view", "school.exams.view"],
    async (tx, scope) => {
      const [branches, sessions, classes, subjects, gradingScales, terms, examTypes] = await Promise.all([
        tx.branch.findMany({
          where: { schoolId: scope.schoolId, isActive: true },
          select: { id: true, code: true, name: true, isPrimary: true },
          orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
        }),
        tx.academicSession.findMany({
          where: { schoolId: scope.schoolId },
          select: { id: true, code: true, name: true, isCurrent: true, isLocked: true },
          orderBy: { startDate: "desc" },
        }),
        tx.academicClass.findMany({
          where: { schoolId: scope.schoolId, archivedAt: null },
          select: { id: true, code: true, name: true, branchId: true, academicSessionId: true },
          orderBy: { displayOrder: "asc" },
        }),
        tx.subject.findMany({
          where: { schoolId: scope.schoolId, isActive: true, archivedAt: null },
          select: { id: true, code: true, name: true, hasTheory: true, hasPractical: true },
          orderBy: { name: "asc" },
        }),
        tx.gradingScale.findMany({
          where: { schoolId: scope.schoolId, isActive: true },
          include: { bands: { orderBy: { displayOrder: "asc" } } },
        }),
        tx.academicTerm.findMany({
          where: { schoolId: scope.schoolId },
          orderBy: { displayOrder: "asc" },
        }),
        tx.examinationType.findMany({
          where: { schoolId: scope.schoolId, isActive: true },
          orderBy: { name: "asc" },
        }),
      ]);
      return { branches, sessions, classes, subjects, gradingScales, terms, examTypes };
    },
    { requireFeatureKey: "examinations", allowSuspendedSchoolReadOnly: true },
  );
}

export async function listSchedulesRoomsAndInvigilators(examinationId?: string) {
  return runExaminationsTransaction(
    ["examinations.view", "school.exams.view", "school.results.view.own", "school.results.view.linked"],
    async (tx, scope) => {
      const isParentOrStudent = scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN";
      const isTeacherAssigned = scope.accessMode === "TEACHER_ASSIGNED";
      const teacherAssigns =
        isTeacherAssigned && scope.employeeId
          ? await tx.teacherAcademicAssignment.findMany({
              where: { schoolId: scope.schoolId, employeeId: scope.employeeId, status: "ACTIVE" },
              select: { academicClassId: true, subjectId: true },
              take: 200,
            })
          : [];
      const [schedules, rooms, classrooms, invigilators, employees, admitCards, seats] = await Promise.all([
        tx.examinationSchedule.findMany({
          where: {
            schoolId: scope.schoolId,
            ...(examinationId ? { examinationId } : {}),
            ...(isParentOrStudent ? { scheduleVersion: { status: "PUBLISHED" } } : {}),
            ...(isTeacherAssigned
              ? teacherAssigns.length > 0
                ? {
                    scheduleVersion: { status: "PUBLISHED" },
                    OR: teacherAssigns.map((t) => ({
                      academicClassId: t.academicClassId,
                      subjectId: t.subjectId,
                    })),
                  }
                : { id: "__NONE__" }
              : {}),
          },
          include: {
            examination: { select: { id: true, code: true, name: true, startDate: true, endDate: true } },
            academicClass: { select: { id: true, name: true } },
            subject: { select: { id: true, code: true, name: true } },
            examinationRoom: { include: { classroom: { select: { code: true, name: true } } } },
            scheduleVersion: { select: { id: true, versionNumber: true, status: true } },
          },
          orderBy: [{ examDate: "asc" }, { startMinute: "asc" }],
          take: 200,
        }),
        isParentOrStudent || isTeacherAssigned
          ? Promise.resolve([])
          : tx.examinationRoom.findMany({
              where: { schoolId: scope.schoolId },
              include: { classroom: { select: { id: true, code: true, name: true, capacity: true, building: true } } },
            }),
        isParentOrStudent || isTeacherAssigned
          ? Promise.resolve([])
          : tx.classroom.findMany({
              where: { schoolId: scope.schoolId, isActive: true },
              select: { id: true, code: true, name: true, capacity: true, branchId: true },
            }),
        isParentOrStudent
          ? Promise.resolve([])
          : tx.invigilatorAssignment.findMany({
              where: {
                schoolId: scope.schoolId,
                ...(isTeacherAssigned && scope.employeeId
                  ? { employeeId: scope.employeeId }
                  : {}),
              },
              include: {
                employee: { select: { id: true, employeeCode: true, displayName: true } },
                room: { include: { classroom: { select: { name: true } } } },
                schedule: { select: { examDate: true, startMinute: true, endMinute: true, subject: { select: { name: true } } } },
              },
              orderBy: { createdAt: "desc" },
              take: 100,
            }),
        isParentOrStudent || isTeacherAssigned
          ? Promise.resolve([])
          : tx.employee.findMany({
              where: { schoolId: scope.schoolId, status: "ACTIVE", archivedAt: null },
              select: { id: true, employeeCode: true, displayName: true, currentBranchId: true },
              orderBy: { displayName: "asc" },
              take: 150,
            }),
        tx.examinationAdmitCard.findMany({
          where: {
            schoolId: scope.schoolId,
            ...(examinationId ? { examinationId } : {}),
            ...(scope.accessMode === "SELF_STUDENT"
              ? { studentId: scope.selfStudentId! }
              : scope.accessMode === "LINKED_GUARDIAN"
                ? { studentId: { in: scope.linkedStudentIds } }
                : isTeacherAssigned
                  ? { id: "__NONE__" }
                  : {}),
          },
          include: {
            student: { select: { admissionNumber: true, preferredDisplayName: true } },
            candidate: { select: { examRollNumber: true } },
            examination: { select: { id: true, name: true } },
          },
          orderBy: { issuedAt: "desc" },
          take: 120,
        }),
        isParentOrStudent || isTeacherAssigned
          ? Promise.resolve([])
          : tx.examinationSeat.findMany({
              where: { schoolId: scope.schoolId, ...(examinationId ? { examinationId } : {}) },
              include: {
                room: { include: { classroom: { select: { name: true } } } },
                candidate: { select: { examRollNumber: true } },
                student: { select: { preferredDisplayName: true } },
              },
              orderBy: [{ rowIndex: "asc" }, { colIndex: "asc" }],
              take: 250,
            }),
      ]);

      return { schedules, rooms, classrooms, invigilators, employees, admitCards, seats };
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

export async function listMarksSubmissionsAndCorrections(examinationId?: string) {
  return runExaminationsTransaction(
    [
      "marks.view",
      "school.exams.marks.view",
      "school.exams.results.review",
      "school.results.view.own",
      "school.results.view.linked",
    ],
    async (tx, scope) => {
      const isParentOrStudent = scope.accessMode === "SELF_STUDENT" || scope.accessMode === "LINKED_GUARDIAN";
      const isTeacherAssigned = scope.accessMode === "TEACHER_ASSIGNED";
      const teacherAssigns =
        isTeacherAssigned && scope.employeeId
          ? await tx.teacherAcademicAssignment.findMany({
              where: { schoolId: scope.schoolId, employeeId: scope.employeeId, status: "ACTIVE" },
              select: { academicClassId: true, subjectId: true },
              take: 200,
            })
          : [];
      const [submissions, corrections, recheckings, resultVersions, publications] = await Promise.all([
        isParentOrStudent
          ? Promise.resolve([])
          : tx.marksSubmission.findMany({
              where: {
                schoolId: scope.schoolId,
                ...(examinationId ? { examinationId } : {}),
                ...(isTeacherAssigned
                  ? teacherAssigns.length > 0
                    ? {
                        OR: teacherAssigns.map((t) => ({
                          academicClassId: t.academicClassId,
                          subjectId: t.subjectId,
                        })),
                      }
                    : { id: "__NONE__" }
                  : {}),
              },
              include: {
                examination: { select: { id: true, code: true, name: true } },
                academicClass: { select: { name: true } },
                subject: { select: { code: true, name: true } },
                component: { select: { code: true, name: true, maxMarks: true } },
              },
              orderBy: { updatedAt: "desc" },
            }),
        isParentOrStudent
          ? Promise.resolve([])
          : tx.marksCorrectionRequest.findMany({
              where: {
                schoolId: scope.schoolId,
                ...(isTeacherAssigned ? { requestedByUserId: scope.actorId } : {}),
              },
              include: {
                marksEntry: {
                  select: {
                    examinationId: true,
                    maxMarksSnapshot: true,
                    student: { select: { admissionNumber: true, preferredDisplayName: true } },
                    component: { select: { name: true } },
                  },
                },
              },
              orderBy: { createdAt: "desc" },
              take: 80,
            }),
        tx.recheckingApplication.findMany({
          where: {
            schoolId: scope.schoolId,
            ...(scope.accessMode === "SELF_STUDENT"
              ? { studentId: scope.selfStudentId! }
              : scope.accessMode === "LINKED_GUARDIAN"
                ? { studentId: { in: scope.linkedStudentIds } }
                : isTeacherAssigned
                  ? { id: "__NONE__" }
                  : {}),
          },
          include: {
            student: { select: { admissionNumber: true, preferredDisplayName: true } },
            subject: { select: { code: true, name: true } },
            examination: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 80,
        }),
        isParentOrStudent
          ? Promise.resolve([])
          : tx.resultVersion.findMany({
              where: { schoolId: scope.schoolId, ...(examinationId ? { examinationId } : {}) },
              include: {
                examination: { select: { id: true, name: true, code: true } },
                approvals: true,
                _count: { select: { studentResults: true } },
              },
              orderBy: [{ createdAt: "desc" }],
              take: 40,
            }),
        tx.resultPublication.findMany({
          where: {
            schoolId: scope.schoolId,
            ...(isParentOrStudent ? { status: "PUBLISHED" } : {}),
          },
          include: {
            examination: { select: { id: true, name: true, code: true } },
            resultVersion: { select: { versionNumber: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 40,
        }),
      ]);

      return { submissions, corrections, recheckings, resultVersions, publications };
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

export async function listSupplementaryAndPromotionsOverview() {
  return runExaminationsTransaction(
    ["school.exams.view", "school.exams.supplementary.manage", "school.exams.promotions.recommend"],
    async (tx, scope) => {
      const [supplementaryLinks, promotions, sessions] = await Promise.all([
        tx.supplementaryExamination.findMany({
          where: { schoolId: scope.schoolId },
          include: {
            sourceExam: { select: { id: true, code: true, name: true } },
            suppExam: { select: { id: true, code: true, name: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
        tx.promotionRecommendation.findMany({
          where: { schoolId: scope.schoolId },
          include: {
            student: { select: { id: true, admissionNumber: true, preferredDisplayName: true } },
            enrollment: { select: { className: true, sectionName: true } },
            examination: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 150,
        }),
        tx.academicSession.findMany({
          where: { schoolId: scope.schoolId, isLocked: false },
          select: { id: true, code: true, name: true },
          orderBy: { startDate: "desc" },
        }),
      ]);
      return { supplementaryLinks, promotions, sessions };
    },
    { requireFeatureKey: "examinations", allowSuspendedSchoolReadOnly: true },
  );
}
