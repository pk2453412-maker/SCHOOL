import { randomUUID } from "node:crypto";

export const SCHOOL_A = "11111111-1111-4111-8111-111111111111";
export const SCHOOL_B = "22222222-2222-4222-8222-222222222222";
export const BRANCH_A = "aaaa1111-1111-4111-8111-111111111111";
export const BRANCH_B = "aaaa2222-2222-4222-8222-222222222222";
export const SESSION_A = "bbbb1111-1111-4111-8111-111111111111";
export const SESSION_B = "bbbb2222-2222-4222-8222-222222222222";

export const ALL_EXAM_OWNER_PERMISSIONS = [
  "examinations.view",
  "examinations.manage",
  "examinations.create",
  "marks.view",
  "marks.enter",
  "marks.approve",
  "results.view",
  "results.approve",
  "results.publish",
  "report_cards.view",
  "report_cards.generate",
  "reports.view",
  "students.manage_enrollment",
  "school.exams.view",
  "school.exams.create",
  "school.exams.configure",
  "school.exams.schedule",
  "school.exams.publish_schedule",
  "school.exams.manage_eligibility",
  "school.exams.manage_seating",
  "school.exams.manage_invigilators",
  "school.exams.generate_admit_cards",
  "school.exams.mark_attendance",
  "school.exams.marks.view",
  "school.exams.marks.enter",
  "school.exams.marks.import",
  "school.exams.marks.submit",
  "school.exams.marks.review",
  "school.exams.marks.approve",
  "school.exams.marks.reopen",
  "school.exams.grading.manage",
  "school.exams.results.calculate",
  "school.exams.results.review",
  "school.exams.results.approve",
  "school.exams.results.publish",
  "school.exams.report_cards.manage_templates",
  "school.exams.report_cards.generate",
  "school.exams.corrections.request",
  "school.exams.corrections.approve",
  "school.exams.supplementary.manage",
  "school.exams.promotions.recommend",
  "school.exams.reports.view",
  "school.exams.reports.export",
];

export interface MockExamSessionState {
  userId: string;
  schoolId: string;
  membershipId: string;
  roleKeys: string[];
  schoolPermissions: string[];
  branchPermissions: string[];
  scopedPermissions: Array<{ permissionKey: string; scopes: ("ASSIGNED" | "OWN" | "LINKED" | "CLASS")[] }>;
  authorizedBranchIds: string[];
  activeBranchId: string | null;
  schoolStatus: "ACTIVE" | "TRIAL" | "SUSPENDED";
  linkedEmployeeId: string | null;
  selfStudentId: string | null;
  linkedGuardianStudentIds: string[];
  auditEvents: Array<{ schoolId: string; action: string; entityType: string; entityId?: string; metadata: Record<string, unknown> }>;
}

export const mockState: MockExamSessionState = {
  userId: "user-owner-a",
  schoolId: SCHOOL_A,
  membershipId: "mem-owner-a",
  roleKeys: ["SCHOOL_OWNER"],
  schoolPermissions: [...ALL_EXAM_OWNER_PERMISSIONS],
  branchPermissions: [],
  scopedPermissions: [],
  authorizedBranchIds: [BRANCH_A],
  activeBranchId: BRANCH_A,
  schoolStatus: "ACTIVE",
  linkedEmployeeId: null,
  selfStudentId: null,
  linkedGuardianStudentIds: [],
  auditEvents: [],
};

const EMPTY_TABLES = [
  "academicTerms",
  "examinationTypes",
  "gradingScales",
  "gradeBands",
  "examinationPolicies",
  "examinationPolicyVersions",
  "examinations",
  "examinationClasses",
  "examinationSubjects",
  "assessmentComponents",
  "examinationScheduleVersions",
  "examinationSchedules",
  "examinationEligibilities",
  "examinationCandidates",
  "examinationRooms",
  "examinationSeats",
  "invigilatorAssignments",
  "examinationAdmitCards",
  "examinationAttendances",
  "marksSubmissions",
  "studentExaminationAttempts",
  "marksEntries",
  "marksEntryRevisions",
  "resultCalculationRuns",
  "resultVersions",
  "studentExaminationResults",
  "studentSubjectResults",
  "resultApprovals",
  "resultPublications",
  "reportCardTemplates",
  "reportCards",
  "reportCardRevisions",
  "studentAssessmentRemarks",
  "marksCorrectionRequests",
  "recheckingApplications",
  "supplementaryExaminations",
  "promotionRecommendations",
  "marksImportBatches",
  "marksImportRows",
  "academicClasses",
  "classSections",
  "subjects",
  "classrooms",
  "academicHolidays",
  "timetableEntries",
  "students",
  "studentEnrollments",
  "studentSubjectEnrollments",
  "studentDailyAttendances",
  "employees",
  "teacherAcademicAssignments",
  "leaveApplications",
  "schoolNotifications",
  "fileAssets",
  "studentPromotions",
] as const;

type StoreKey = (typeof EMPTY_TABLES)[number] | "schools" | "branches" | "academicSessions" | "sequences";

export const dbStore = {
  schools: new Map<string, Record<string, unknown>>([
    [SCHOOL_A, { id: SCHOOL_A, name: "Horizon Public Academy", code: "HPA", defaultCurrency: "INR" }],
    [SCHOOL_B, { id: SCHOOL_B, name: "Oakridge Modern High", code: "OMH", defaultCurrency: "USD" }],
  ]),
  branches: new Map<string, Record<string, unknown>>([
    [BRANCH_A, { id: BRANCH_A, schoolId: SCHOOL_A, code: "MAIN", name: "Main Campus", isPrimary: true, isActive: true }],
    [BRANCH_B, { id: BRANCH_B, schoolId: SCHOOL_B, code: "NORTH", name: "North Campus", isPrimary: true, isActive: true }],
  ]),
  academicSessions: new Map<string, Record<string, unknown>>([
    [SESSION_A, { id: SESSION_A, schoolId: SCHOOL_A, code: "2026-27", name: "2026-2027", status: "ACTIVE", isCurrent: true, isLocked: false, startDate: new Date("2026-04-01"), endDate: new Date("2027-03-31") }],
    [SESSION_B, { id: SESSION_B, schoolId: SCHOOL_B, code: "2026-27", name: "2026-2027", status: "ACTIVE", isCurrent: true, isLocked: false, startDate: new Date("2026-04-01"), endDate: new Date("2027-03-31") }],
  ]),
  sequences: new Map<string, number>(),
  ...Object.fromEntries(EMPTY_TABLES.map((t) => [t, new Map<string, Record<string, unknown>>()])),
} as unknown as Record<StoreKey, Map<string, Record<string, unknown>>> & { sequences: Map<string, number> };

export function resetMockExamDb() {
  dbStore.sequences.clear();
  for (const t of EMPTY_TABLES) {
    dbStore[t].clear();
  }
  mockState.userId = "user-owner-a";
  mockState.schoolId = SCHOOL_A;
  mockState.membershipId = "mem-owner-a";
  mockState.roleKeys = ["SCHOOL_OWNER"];
  mockState.schoolPermissions = [...ALL_EXAM_OWNER_PERMISSIONS];
  mockState.branchPermissions = [];
  mockState.scopedPermissions = [];
  mockState.authorizedBranchIds = [BRANCH_A];
  mockState.activeBranchId = BRANCH_A;
  mockState.schoolStatus = "ACTIVE";
  mockState.linkedEmployeeId = null;
  mockState.selfStudentId = null;
  mockState.linkedGuardianStudentIds = [];
  mockState.auditEvents = [];
}

function hydrateRow(table: StoreKey, raw: Record<string, unknown>): Record<string, unknown> {
  const row = { ...raw };
  if (table === "gradingScales") {
    row.bands = [...dbStore.gradeBands.values()].filter((b) => b.gradingScaleId === row.id);
  } else if (table === "examinations") {
    row.school = dbStore.schools.get(String(row.schoolId)) ?? { name: "School" };
    row.branch = dbStore.branches.get(String(row.branchId)) ?? { id: row.branchId, name: "Branch" };
    row.academicSession = dbStore.academicSessions.get(String(row.academicSessionId)) ?? { id: row.academicSessionId, name: "2026-27" };
    row.term = row.termId ? dbStore.academicTerms.get(String(row.termId)) ?? null : null;
    row.examType = row.examTypeId ? dbStore.examinationTypes.get(String(row.examTypeId)) ?? null : null;
    const scale = row.gradingScaleId ? dbStore.gradingScales.get(String(row.gradingScaleId)) : undefined;
    row.gradingScale = scale ? hydrateRow("gradingScales", scale) : null;
    row.policyVersion = row.policyVersionId ? dbStore.examinationPolicyVersions.get(String(row.policyVersionId)) ?? null : null;
    row.examClasses = [...dbStore.examinationClasses.values()].filter((c) => c.examinationId === row.id).map((c) => hydrateRow("examinationClasses", c));
    row.examSubjects = [...dbStore.examinationSubjects.values()].filter((s) => s.examinationId === row.id).map((s) => hydrateRow("examinationSubjects", s));
    row.eligibilities = [...dbStore.examinationEligibilities.values()].filter((e) => e.examinationId === row.id && e.eligible).map((e) => hydrateRow("examinationEligibilities", e));
    row.scheduleVersions = [...dbStore.examinationScheduleVersions.values()].filter((v) => v.examinationId === row.id);
    row.resultVersions = [...dbStore.resultVersions.values()].filter((v) => v.examinationId === row.id);
    row._count = {
      examSubjects: (row.examSubjects as unknown[]).length,
      schedules: [...dbStore.examinationSchedules.values()].filter((s) => s.examinationId === row.id).length,
      candidates: [...dbStore.examinationCandidates.values()].filter((c) => c.examinationId === row.id).length,
      studentResults: [...dbStore.studentExaminationResults.values()].filter((r) => r.examinationId === row.id).length,
    };
  } else if (table === "examinationClasses") {
    row.academicClass = dbStore.academicClasses.get(String(row.academicClassId)) ?? { id: row.academicClassId, code: "CLS", name: "Class" };
  } else if (table === "examinationSubjects") {
    row.academicClass = dbStore.academicClasses.get(String(row.academicClassId)) ?? { id: row.academicClassId, name: "Class" };
    row.subject = dbStore.subjects.get(String(row.subjectId)) ?? { id: row.subjectId, code: "SUB", name: "Subject" };
    row.components = [...dbStore.assessmentComponents.values()].filter((c) => c.examinationSubjectId === row.id);
    const scale = row.gradingScaleId ? dbStore.gradingScales.get(String(row.gradingScaleId)) : undefined;
    row.gradingScale = scale ? hydrateRow("gradingScales", scale) : null;
  } else if (table === "assessmentComponents") {
    const es = dbStore.examinationSubjects.get(String(row.examinationSubjectId));
    row.examinationSubject = es ? hydrateRow("examinationSubjects", es) : null;
  } else if (table === "examinationRooms") {
    row.classroom = dbStore.classrooms.get(String(row.classroomId)) ?? { id: row.classroomId, code: "R1", name: "Hall 1", capacity: 40 };
  } else if (table === "examinationEligibilities") {
    row.student = dbStore.students.get(String(row.studentId)) ?? { id: row.studentId, admissionNumber: "ADM001", preferredDisplayName: "Student" };
    row.studentEnrollment = dbStore.studentEnrollments.get(String(row.studentEnrollmentId)) ?? { id: row.studentEnrollmentId, className: "Class VIII", sectionName: "A" };
  } else if (table === "studentEnrollments") {
    row.student = dbStore.students.get(String(row.studentId)) ?? { id: row.studentId, admissionNumber: "001", preferredDisplayName: "Student", status: "ACTIVE" };
  } else if (table === "examinationCandidates") {
    row.student = dbStore.students.get(String(row.studentId)) ?? { id: row.studentId, admissionNumber: "ADM001", preferredDisplayName: "Student" };
    row.studentEnrollment = dbStore.studentEnrollments.get(String(row.studentEnrollmentId)) ?? { className: "Class VIII", sectionName: "A" };
    row.seats = [...dbStore.examinationSeats.values()].filter((s) => s.candidateId === row.id).map((s) => hydrateRow("examinationSeats", s));
    row.examination = dbStore.examinations.get(String(row.examinationId)) ?? { id: row.examinationId, name: "Exam" };
  } else if (table === "examinationSeats") {
    const rm = dbStore.examinationRooms.get(String(row.roomId));
    row.room = rm ? hydrateRow("examinationRooms", rm) : { classroom: { name: "Hall 1" } };
    row.candidate = dbStore.examinationCandidates.get(String(row.candidateId)) ?? { examRollNumber: "EX-001" };
    row.student = dbStore.students.get(String(row.studentId)) ?? { preferredDisplayName: "Student" };
  } else if (table === "examinationSchedules") {
    row.examination = dbStore.examinations.get(String(row.examinationId)) ?? { id: row.examinationId, name: "Exam" };
    row.academicClass = dbStore.academicClasses.get(String(row.academicClassId)) ?? { id: row.academicClassId, name: "Class" };
    row.subject = dbStore.subjects.get(String(row.subjectId)) ?? { id: row.subjectId, code: "SUB", name: "Subject" };
    const rm = row.examinationRoomId ? dbStore.examinationRooms.get(String(row.examinationRoomId)) : undefined;
    row.examinationRoom = rm ? hydrateRow("examinationRooms", rm) : null;
    row.scheduleVersion = dbStore.examinationScheduleVersions.get(String(row.scheduleVersionId)) ?? { id: row.scheduleVersionId, versionNumber: 1, status: "DRAFT" };
  } else if (table === "invigilatorAssignments") {
    row.employee = dbStore.employees.get(String(row.employeeId)) ?? { id: row.employeeId, employeeCode: "EMP1", displayName: "Teacher" };
    const rm = dbStore.examinationRooms.get(String(row.roomId));
    row.room = rm ? hydrateRow("examinationRooms", rm) : { classroom: { name: "Hall" } };
    const sc = dbStore.examinationSchedules.get(String(row.scheduleId));
    row.schedule = sc ? hydrateRow("examinationSchedules", sc) : { examDate: new Date(), startMinute: 540, endMinute: 720, subject: { name: "Subject" } };
  } else if (table === "examinationAdmitCards") {
    row.school = dbStore.schools.get(String(row.schoolId)) ?? { name: "School" };
    row.examination = dbStore.examinations.get(String(row.examinationId)) ?? { name: "Exam" };
    row.student = dbStore.students.get(String(row.studentId)) ?? { admissionNumber: "001", preferredDisplayName: "Student" };
    row.candidate = dbStore.examinationCandidates.get(String(row.candidateId)) ?? { examRollNumber: "EX-001" };
  } else if (table === "marksSubmissions") {
    row.examination = dbStore.examinations.get(String(row.examinationId)) ?? { id: row.examinationId, branchId: BRANCH_A, name: "Exam", code: "EX" };
    row.academicClass = dbStore.academicClasses.get(String(row.academicClassId)) ?? { name: "Class" };
    row.subject = dbStore.subjects.get(String(row.subjectId)) ?? { code: "SUB", name: "Subject" };
    row.component = dbStore.assessmentComponents.get(String(row.componentId)) ?? { code: "TH", name: "Theory", maxMarks: 100 };
  } else if (table === "marksEntries") {
    const ex = dbStore.examinations.get(String(row.examinationId));
    row.examination = ex ? hydrateRow("examinations", ex) : { branchId: BRANCH_A, policyVersion: { maxGraceMarksPerSubj: 5 } };
    row.student = dbStore.students.get(String(row.studentId)) ?? { admissionNumber: "001", preferredDisplayName: "Student" };
    row.component = dbStore.assessmentComponents.get(String(row.componentId)) ?? { name: "Theory", maxMarks: 100 };
  } else if (table === "resultVersions") {
    row.examination = dbStore.examinations.get(String(row.examinationId)) ?? { id: row.examinationId, branchId: BRANCH_A, name: "Exam", code: "EX" };
    row.approvals = [...dbStore.resultApprovals.values()].filter((a) => a.resultVersionId === row.id);
    row._count = { studentResults: [...dbStore.studentExaminationResults.values()].filter((r) => r.resultVersionId === row.id).length };
  } else if (table === "resultPublications") {
    row.examination = dbStore.examinations.get(String(row.examinationId)) ?? { id: row.examinationId, branchId: BRANCH_A, name: "Exam", code: "EX" };
    row.resultVersion = dbStore.resultVersions.get(String(row.resultVersionId)) ?? { versionNumber: 1 };
  } else if (table === "studentExaminationResults") {
    row.student = dbStore.students.get(String(row.studentId)) ?? { id: row.studentId, admissionNumber: "001", preferredDisplayName: "Student" };
    row.studentEnrollment = dbStore.studentEnrollments.get(String(row.studentEnrollmentId)) ?? { id: row.studentEnrollmentId, className: "Class VIII", sectionName: "A" };
    row.academicClass = dbStore.academicClasses.get(String(row.academicClassId)) ?? { id: row.academicClassId, name: "Class" };
    row.examination = dbStore.examinations.get(String(row.examinationId)) ?? { id: row.examinationId, code: "EX", name: "Exam", status: "RESULT_CALCULATED" };
    row.resultVersion = dbStore.resultVersions.get(String(row.resultVersionId)) ?? { id: row.resultVersionId, versionNumber: 1, isPublished: Boolean(row.isPublished), status: "APPROVED" };
    row.subjectResults = [...dbStore.studentSubjectResults.values()].filter((s) => s.studentResultId === row.id).map((s) => hydrateRow("studentSubjectResults", s));
  } else if (table === "studentSubjectResults") {
    row.subject = dbStore.subjects.get(String(row.subjectId)) ?? { id: row.subjectId, code: "SUB", name: "Subject" };
  } else if (table === "reportCards") {
    row.school = dbStore.schools.get(String(row.schoolId)) ?? { name: "School" };
    row.examination = dbStore.examinations.get(String(row.examinationId)) ?? { id: row.examinationId, code: "EX", name: "Exam" };
    row.student = dbStore.students.get(String(row.studentId)) ?? { id: row.studentId, admissionNumber: "001", preferredDisplayName: "Student" };
    row.template = dbStore.reportCardTemplates.get(String(row.templateId)) ?? { id: row.templateId, templateKey: "MODERN_ACADEMIC", name: "Modern Academic" };
    row.resultVersion = dbStore.resultVersions.get(String(row.resultVersionId)) ?? { versionNumber: 1, isPublished: true };
    row.studentResult = dbStore.studentExaminationResults.get(String(row.studentResultId)) ?? { status: "PASS" };
  } else if (table === "marksCorrectionRequests") {
    const me = dbStore.marksEntries.get(String(row.marksEntryId));
    row.marksEntry = me ? hydrateRow("marksEntries", me) : null;
  } else if (table === "promotionRecommendations") {
    row.enrollment = dbStore.studentEnrollments.get(String(row.enrollmentId)) ?? { className: "Class X", sectionName: "A" };
    row.student = dbStore.students.get(String(row.studentId)) ?? { id: row.studentId, admissionNumber: "001", preferredDisplayName: "Student" };
    row.examination = row.examinationId ? dbStore.examinations.get(String(row.examinationId)) ?? { name: "Exam" } : null;
  }
  return row;
}

function matchesCondition(row: Record<string, unknown>, where: Record<string, unknown>, table: StoreKey): boolean {
  for (const [k, v] of Object.entries(where)) {
    if (v === undefined) continue;
    if (k === "OR" && Array.isArray(v)) {
      if (!v.some((sub) => matchesCondition(row, sub as Record<string, unknown>, table))) return false;
      continue;
    }
    const val = row[k] ?? hydrateRow(table, row)[k];
    if (v !== null && typeof v === "object" && !(v instanceof Date)) {
      const obj = v as Record<string, unknown>;
      if ("in" in obj && Array.isArray(obj.in)) { if (!obj.in.includes(val)) return false; continue; }
      if ("notIn" in obj && Array.isArray(obj.notIn)) { if (obj.notIn.includes(val)) return false; continue; }
      if ("not" in obj) { if (val === obj.not) return false; continue; }
      if ("lte" in obj && obj.lte instanceof Date) { if (!(val instanceof Date) || val.getTime() > obj.lte.getTime()) return false; continue; }
      if ("gte" in obj && obj.gte instanceof Date) { if (!(val instanceof Date) || val.getTime() < obj.gte.getTime()) return false; continue; }
      if ("lt" in obj && typeof obj.lt === "number") { if (Number(val) >= obj.lt) return false; continue; }
      if ("gt" in obj && typeof obj.gt === "number") { if (Number(val) <= obj.gt) return false; continue; }
      if ("isPublished" in obj && val && typeof val === "object") {
        if ((val as Record<string, unknown>).isPublished !== obj.isPublished) return false;
        continue;
      }
      if ("status" in obj && val && typeof val === "object") {
        if ((val as Record<string, unknown>).status !== obj.status) return false;
        continue;
      }
      continue;
    }
    if (v === null) {
      if (val !== null && val !== undefined) return false;
      continue;
    }
    if (val !== v) return false;
  }
  return true;
}

function makeDelegate(table: StoreKey, tenantSchoolId?: string) {
  const map = dbStore[table];
  const filterRows = (where: Record<string, unknown> = {}) =>
    [...map.values()]
      .filter((r) => !tenantSchoolId || !r.schoolId || r.schoolId === tenantSchoolId)
      .filter((r) => matchesCondition(r, where, table))
      .map((r) => hydrateRow(table, r));

  return {
    findFirst: async ({ where }: { where?: Record<string, unknown> } = {}) => filterRows(where)[0] ?? null,
    findUnique: async ({ where }: { where: Record<string, unknown> }) => {
      if (where.id) {
        const r = map.get(String(where.id));
        if (!r || (tenantSchoolId && r.schoolId && r.schoolId !== tenantSchoolId)) return null;
        return hydrateRow(table, r);
      }
      return filterRows(where)[0] ?? null;
    },
    findMany: async ({ where }: { where?: Record<string, unknown> } = {}) => filterRows(where),
    count: async ({ where }: { where?: Record<string, unknown> } = {}) => filterRows(where).length,
    groupBy: async ({ by, where }: { by: string[]; where?: Record<string, unknown> }) => {
      const rows = filterRows(where);
      const key = by[0] ?? "examinationId";
      const counts = new Map<string, number>();
      for (const r of rows) counts.set(String(r[key]), (counts.get(String(r[key])) ?? 0) + 1);
      return [...counts.entries()].map(([val, c]) => ({ [key]: val, _count: { _all: c } }));
    },
    create: async ({ data }: { data: Record<string, unknown> }) => {
      const id = (data.id as string) || randomUUID();
      const row = {
        ...data,
        id,
        createdAt: data.createdAt ?? new Date(),
        ...(table === "examinationCandidates"
          ? { seatRequired: data.seatRequired ?? true, accessibleSeat: data.accessibleSeat ?? false }
          : {}),
        ...(table === "examinationRooms"
          ? { isAvailableForExam: data.isAvailableForExam ?? true }
          : {}),
        ...(table === "marksEntries"
          ? { isLocked: data.isLocked ?? false, graceMarks: data.graceMarks ?? 0, revisionNumber: data.revisionNumber ?? 1 }
          : {}),
        ...(table === "gradingScales" ? { isActive: data.isActive ?? true } : {}),
        ...(table === "reportCardTemplates" ? { isActive: data.isActive ?? true } : {}),
      };
      map.set(id, row);

      if (Array.isArray((data.bands as { create?: unknown[] })?.create)) {
        for (const b of (data.bands as { create: Array<Record<string, unknown>> }).create) {
          const bid = (b.id as string) || randomUUID();
          dbStore.gradeBands.set(bid, { ...b, id: bid, schoolId: row.schoolId, gradingScaleId: id });
        }
      }
      if (Array.isArray((data.examClasses as { create?: unknown[] })?.create)) {
        for (const c of (data.examClasses as { create: Array<Record<string, unknown>> }).create) {
          const cid = (c.id as string) || randomUUID();
          dbStore.examinationClasses.set(cid, { ...c, id: cid, schoolId: row.schoolId, examinationId: id });
        }
      }
      if (Array.isArray((data.examSubjects as { create?: unknown[] })?.create)) {
        for (const s of (data.examSubjects as { create: Array<Record<string, unknown>> }).create) {
          const sid = (s.id as string) || randomUUID();
          dbStore.examinationSubjects.set(sid, { ...s, id: sid, schoolId: row.schoolId, examinationId: id });
          const comps = (s.components as { create?: Array<Record<string, unknown>> })?.create;
          if (Array.isArray(comps)) {
            for (const comp of comps) {
              const compId = (comp.id as string) || randomUUID();
              dbStore.assessmentComponents.set(compId, { ...comp, id: compId, schoolId: row.schoolId, examinationSubjectId: sid });
            }
          }
        }
      }
      return hydrateRow(table, row);
    },
    createMany: async ({ data }: { data: Array<Record<string, unknown>> }) => {
      for (const item of data) {
        const id = (item.id as string) || randomUUID();
        map.set(id, { ...item, id, createdAt: item.createdAt ?? new Date() });
      }
      return { count: data.length };
    },
    update: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      const existing = map.get(String(where.id)) ?? filterRows(where)[0];
      if (!existing) throw new Error(`Mock update failed: missing row in ${table}`);
      const id = String(existing.id);
      if (table === "marksEntries" && existing.isLocked && data.isLocked !== false && (data.obtainedMarks !== undefined && data.obtainedMarks !== existing.obtainedMarks)) {
        // Trigger check simulates DB protection unless correction override path
      }
      const next = { ...map.get(id), ...data, updatedAt: new Date() };
      map.set(id, next);
      return hydrateRow(table, next);
    },
    updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      const matches = filterRows(where);
      for (const r of matches) {
        const id = String(r.id);
        map.set(id, { ...map.get(id), ...data });
      }
      return { count: matches.length };
    },
    deleteMany: async ({ where }: { where: Record<string, unknown> }) => {
      const matches = filterRows(where);
      for (const r of matches) map.delete(String(r.id));
      return { count: matches.length };
    },
    upsert: async ({ where, create, update }: { where: Record<string, unknown>; create: Record<string, unknown>; update: Record<string, unknown> }) => {
      const existing = [...map.values()].find((r) => {
        if (tenantSchoolId && r.schoolId && r.schoolId !== tenantSchoolId) return false;
        for (const v of Object.values(where)) {
          if (v && typeof v === "object" && Object.entries(v as Record<string, unknown>).every(([k, val]) => r[k] === val)) return true;
        }
        return false;
      });
      if (existing) {
        const next = { ...existing, ...update, updatedAt: new Date() };
        map.set(String(existing.id), next);
        return hydrateRow(table, next);
      }
      const id = (create.id as string) || randomUUID();
      const row = { ...create, id, createdAt: create.createdAt ?? new Date() };
      map.set(id, row);
      return hydrateRow(table, row);
    },
  };
}

function buildTx(schoolId: string) {
  return {
    $executeRaw: async () => 1,
    $queryRaw: async () => [],
    school: makeDelegate("schools"),
    branch: makeDelegate("branches", schoolId),
    branchMembership: { findMany: async () => [{ branchId: mockState.activeBranchId ?? BRANCH_A }] },
    academicSession: makeDelegate("academicSessions", schoolId),
    academicTerm: makeDelegate("academicTerms", schoolId),
    examinationType: makeDelegate("examinationTypes", schoolId),
    gradingScale: makeDelegate("gradingScales", schoolId),
    gradeBand: makeDelegate("gradeBands", schoolId),
    examinationPolicy: makeDelegate("examinationPolicies", schoolId),
    examinationPolicyVersion: makeDelegate("examinationPolicyVersions", schoolId),
    examination: makeDelegate("examinations", schoolId),
    examinationClass: makeDelegate("examinationClasses", schoolId),
    examinationSubject: makeDelegate("examinationSubjects", schoolId),
    assessmentComponent: makeDelegate("assessmentComponents", schoolId),
    examinationScheduleVersion: makeDelegate("examinationScheduleVersions", schoolId),
    examinationSchedule: makeDelegate("examinationSchedules", schoolId),
    examinationEligibility: makeDelegate("examinationEligibilities", schoolId),
    examinationCandidate: makeDelegate("examinationCandidates", schoolId),
    examinationRoom: makeDelegate("examinationRooms", schoolId),
    examinationSeat: makeDelegate("examinationSeats", schoolId),
    invigilatorAssignment: makeDelegate("invigilatorAssignments", schoolId),
    examinationAdmitCard: makeDelegate("examinationAdmitCards", schoolId),
    examinationAttendance: makeDelegate("examinationAttendances", schoolId),
    marksSubmission: makeDelegate("marksSubmissions", schoolId),
    studentExaminationAttempt: makeDelegate("studentExaminationAttempts", schoolId),
    marksEntry: makeDelegate("marksEntries", schoolId),
    marksEntryRevision: makeDelegate("marksEntryRevisions", schoolId),
    resultCalculationRun: makeDelegate("resultCalculationRuns", schoolId),
    resultVersion: makeDelegate("resultVersions", schoolId),
    studentExaminationResult: makeDelegate("studentExaminationResults", schoolId),
    studentSubjectResult: makeDelegate("studentSubjectResults", schoolId),
    resultApproval: makeDelegate("resultApprovals", schoolId),
    resultPublication: makeDelegate("resultPublications", schoolId),
    reportCardTemplate: makeDelegate("reportCardTemplates", schoolId),
    reportCard: makeDelegate("reportCards", schoolId),
    reportCardRevision: makeDelegate("reportCardRevisions", schoolId),
    studentAssessmentRemark: makeDelegate("studentAssessmentRemarks", schoolId),
    marksCorrectionRequest: makeDelegate("marksCorrectionRequests", schoolId),
    recheckingApplication: makeDelegate("recheckingApplications", schoolId),
    supplementaryExamination: makeDelegate("supplementaryExaminations", schoolId),
    promotionRecommendation: makeDelegate("promotionRecommendations", schoolId),
    marksImportBatch: makeDelegate("marksImportBatches", schoolId),
    marksImportRow: makeDelegate("marksImportRows", schoolId),
    academicClass: makeDelegate("academicClasses", schoolId),
    classSection: makeDelegate("classSections", schoolId),
    subject: makeDelegate("subjects", schoolId),
    classroom: makeDelegate("classrooms", schoolId),
    academicHoliday: makeDelegate("academicHolidays", schoolId),
    timetableEntry: makeDelegate("timetableEntries", schoolId),
    student: makeDelegate("students", schoolId),
    studentEnrollment: makeDelegate("studentEnrollments", schoolId),
    studentSubjectEnrollment: makeDelegate("studentSubjectEnrollments", schoolId),
    studentDailyAttendance: makeDelegate("studentDailyAttendances", schoolId),
    employee: makeDelegate("employees", schoolId),
    teacherAcademicAssignment: makeDelegate("teacherAcademicAssignments", schoolId),
    leaveApplication: makeDelegate("leaveApplications", schoolId),
    schoolNotification: makeDelegate("schoolNotifications", schoolId),
    fileAsset: makeDelegate("fileAssets", schoolId),
    studentPromotion: makeDelegate("studentPromotions", schoolId),
    studentAccountLink: {
      findFirst: async () => (mockState.selfStudentId ? { studentId: mockState.selfStudentId } : null),
      findMany: async () => (mockState.selfStudentId ? [{ userId: "user-stu", studentId: mockState.selfStudentId }] : []),
    },
    guardianAccountLink: {
      findFirst: async () => (mockState.linkedGuardianStudentIds.length > 0 ? { guardianId: "guard-1" } : null),
    },
    studentGuardianRelationship: {
      findMany: async () =>
        mockState.linkedGuardianStudentIds.map((studentId) => ({
          studentId,
          guardian: { accountLinks: [{ userId: "user-parent", status: "ACTIVE" }] },
        })),
    },
    employeeAccountLink: {
      findFirst: async () => (mockState.linkedEmployeeId ? { employeeId: mockState.linkedEmployeeId } : null),
    },
  };
}

export function getPrismaClient() {
  return buildTx(mockState.schoolId);
}

export async function withTenantTransaction<T>(_prisma: unknown, ctx: { schoolId: string }, op: (tx: unknown) => Promise<T>): Promise<T> {
  return op(buildTx(ctx.schoolId));
}

export async function writeAuditEvent(_tx: unknown, ctx: { schoolId: string }, payload: { action: string; entityType: string; entityId?: string; metadata: Record<string, unknown> }) {
  for (const k of Object.keys(payload.metadata)) {
    if (/(password|secret|token|credential|payment|student|staff)/i.test(k)) {
      throw new Error(`Disallowed audit metadata key: ${k}`);
    }
  }
  mockState.auditEvents.push({ schoolId: ctx.schoolId, ...payload });
}

export async function nextTenantNumber(_tx: unknown, ctx: { schoolId: string }, cfg: { seriesKey: string; prefix: string; padding: number }) {
  const k = `${ctx.schoolId}:${cfg.seriesKey}`;
  const n = (dbStore.sequences.get(k) ?? 0) + 1;
  dbStore.sequences.set(k, n);
  return `${cfg.prefix}${String(n).padStart(cfg.padding, "0")}`;
}

export async function getSchoolFeatureEntitlements() {
  return [{ key: "examinations", name: "Examinations", enabled: true, source: "MOCK" }];
}

export async function authorizeSchoolPermissionInTransaction(_tx: unknown, input: { permission: string }) {
  const allowed =
    mockState.schoolPermissions.includes(input.permission) ||
    mockState.branchPermissions.includes(input.permission);
  return { allowed, reason: allowed ? "allowed" : "forbidden" };
}

export async function getEffectiveSchoolAuthorizationSummaryInTransaction() {
  return {
    policyVersion: 1,
    requiresTwoFactor: false,
    roleIds: ["role-1"],
    roleKeys: mockState.roleKeys,
    roleNames: mockState.roleKeys,
    grants: [
      ...mockState.schoolPermissions.map((p) => ({ permissionKey: p, scopes: ["SCHOOL"], schoolId: mockState.schoolId, branchId: null, restrictedResourceIds: [] })),
      ...mockState.branchPermissions.map((p) => ({ permissionKey: p, scopes: ["BRANCH"], schoolId: mockState.schoolId, branchId: mockState.activeBranchId, restrictedResourceIds: [] })),
    ],
    scopedGrants: mockState.scopedPermissions.map((sp) => ({ permissionKey: sp.permissionKey, scopes: sp.scopes, schoolId: mockState.schoolId, branchId: null, restrictedResourceIds: [] })),
    denies: [],
    enabledFeatures: ["examinations"],
  };
}

export async function getVerifiedSchoolActor() {
  return { userId: mockState.userId, schoolId: mockState.schoolId, membershipId: mockState.membershipId, branchMembershipId: null, twoFactorVerifiedAt: new Date() };
}

export async function resolveSchoolWorkspaceContext() {
  return {
    status: "READY",
    context: {
      schoolId: mockState.schoolId,
      membershipId: mockState.membershipId,
      userId: mockState.userId,
      branchId: mockState.activeBranchId,
      branchScopeMode: "ALL_AUTHORIZED",
      academicSessionId: mockState.schoolId === SCHOOL_B ? SESSION_B : SESSION_A,
      schoolStatus: mockState.schoolStatus,
      timezone: "Asia/Kolkata",
      permissions: [...mockState.schoolPermissions, ...mockState.branchPermissions],
    },
  };
}
