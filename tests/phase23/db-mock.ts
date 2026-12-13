import { randomUUID } from "node:crypto";

export const SCHOOL_A = "11111111-1111-4111-8111-111111111111";
export const SCHOOL_B = "22222222-2222-4222-8222-222222222222";
export const BRANCH_A = "aaaa1111-1111-4111-8111-111111111111";
export const BRANCH_B = "aaaa2222-2222-4222-8222-222222222222";
export const SESSION_A = "bbbb1111-1111-4111-8111-111111111111";
export const SESSION_B = "bbbb2222-2222-4222-8222-222222222222";

export const ALL_LMS_OWNER_PERMISSIONS = [
  "homework.view",
  "homework.create",
  "homework.update",
  "homework.archive",
  "homework.review",
  "study_materials.view",
  "study_materials.create",
  "study_materials.update",
  "study_materials.archive",
  "study_materials.publish",
  "curriculum.manage",
  "curriculum.view",
  "school.exams.marks.enter",
  "school.lms.view",
  "school.lms.classrooms.manage",
  "school.lms.courses.create",
  "school.lms.courses.edit",
  "school.lms.courses.publish",
  "school.lms.lessons.create",
  "school.lms.lessons.publish",
  "school.lms.materials.manage",
  "school.lms.lesson_plans.manage",
  "school.lms.lesson_plans.approve",
  "school.lms.homework.create",
  "school.lms.homework.publish",
  "school.lms.assignments.create",
  "school.lms.assignments.submit",
  "school.lms.assignments.review",
  "school.lms.assignments.grade",
  "school.lms.assignments.publish_feedback",
  "school.lms.questions.manage",
  "school.lms.questions.view_answers",
  "school.lms.quizzes.create",
  "school.lms.quizzes.publish",
  "school.lms.quizzes.attempt",
  "school.lms.quizzes.review",
  "school.lms.discussions.participate",
  "school.lms.discussions.moderate",
  "school.lms.progress.view",
  "school.lms.reports.view",
  "school.lms.reports.export",
];

export interface MockLmsSessionState {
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

export const mockState: MockLmsSessionState = {
  userId: "00000000-0000-4000-8000-000000000101",
  schoolId: SCHOOL_A,
  membershipId: "00000000-0000-4000-8000-000000000201",
  roleKeys: ["SCHOOL_OWNER"],
  schoolPermissions: [...ALL_LMS_OWNER_PERMISSIONS],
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
  "digitalClassrooms",
  "learningCourses",
  "courseEnrollments",
  "syllabuses",
  "syllabusVersions",
  "syllabusChapters",
  "syllabusTopics",
  "digitalLessons",
  "lessonRevisions",
  "lessonResources",
  "learningMaterials",
  "learningContentPublications",
  "gradingRubrics",
  "rubricCriteria",
  "assignments",
  "assignmentVersions",
  "assignmentAudiences",
  "assignmentAttachments",
  "assignmentSubmissions",
  "submissionRevisions",
  "submissionAttachments",
  "assignmentGrades",
  "assignmentFeedbacks",
  "questionBanks",
  "questions",
  "questionVersions",
  "questionOptions",
  "quizzes",
  "quizVersions",
  "quizQuestions",
  "quizAttempts",
  "quizAttemptQuestions",
  "quizAnswers",
  "quizResults",
  "teacherLessonPlans",
  "lessonPlanActivities",
  "syllabusProgressRecords",
  "studentLessonProgressRecords",
  "learningDiscussions",
  "discussionMessages",
  "discussionModerationEvents",
  "learningCalendarEntries",
  "learningExportJobs",
  "examinations",
  "examinationSubjects",
  "assessmentComponents",
  "marksSubmissions",
  "studentExaminationAttempts",
  "marksEntries",
  "marksEntryRevisions",
  "academicClasses",
  "subjects",
  "students",
  "studentEnrollments",
  "studentSubjectEnrollments",
  "teacherAcademicAssignments",
  "fileAssets",
] as const;

type StoreKey = (typeof EMPTY_TABLES)[number] | "schools" | "branches" | "academicSessions" | "sequences";

export const dbStore = {
  schools: new Map<string, Record<string, unknown>>([
    [SCHOOL_A, { id: SCHOOL_A, name: "Greenwood Academy", code: "GWA", defaultCurrency: "INR" }],
    [SCHOOL_B, { id: SCHOOL_B, name: "Riverside Public School", code: "RPS", defaultCurrency: "INR" }],
  ]),
  branches: new Map<string, Record<string, unknown>>([
    [BRANCH_A, { id: BRANCH_A, schoolId: SCHOOL_A, code: "MAIN", name: "Main Campus", isPrimary: true, isActive: true }],
    [BRANCH_B, { id: BRANCH_B, schoolId: SCHOOL_B, code: "NORTH", name: "North Campus", isPrimary: true, isActive: true }],
  ]),
  academicSessions: new Map<string, Record<string, unknown>>([
    [SESSION_A, { id: SESSION_A, schoolId: SCHOOL_A, code: "2026-27", name: "2026-2027", status: "ACTIVE", isCurrent: true, isLocked: false }],
    [SESSION_B, { id: SESSION_B, schoolId: SCHOOL_B, code: "2026-27", name: "2026-2027", status: "ACTIVE", isCurrent: true, isLocked: false }],
  ]),
  sequences: new Map<string, number>(),
  ...Object.fromEntries(EMPTY_TABLES.map((t) => [t, new Map<string, Record<string, unknown>>()])),
} as unknown as Record<StoreKey, Map<string, Record<string, unknown>>> & { sequences: Map<string, number> };

export function resetMockLmsDb() {
  dbStore.sequences.clear();
  for (const t of EMPTY_TABLES) dbStore[t].clear();
  mockState.userId = "00000000-0000-4000-8000-000000000101";
  mockState.schoolId = SCHOOL_A;
  mockState.membershipId = "00000000-0000-4000-8000-000000000201";
  mockState.roleKeys = ["SCHOOL_OWNER"];
  mockState.schoolPermissions = [...ALL_LMS_OWNER_PERMISSIONS];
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
  if (table === "digitalClassrooms") {
    row.subject = dbStore.subjects.get(String(row.subjectId)) ?? { id: row.subjectId, code: "MATH", name: "Mathematics" };
    row.academicClass = dbStore.academicClasses.get(String(row.academicClassId)) ?? { id: row.academicClassId, name: "Class VIII" };
  } else if (table === "syllabuses") {
    row.versions = [...dbStore.syllabusVersions.values()].filter((v) => v.syllabusId === row.id).map((v) => hydrateRow("syllabusVersions", v));
  } else if (table === "syllabusVersions") {
    row.chapters = [...dbStore.syllabusChapters.values()].filter((c) => c.syllabusVersionId === row.id).map((c) => hydrateRow("syllabusChapters", c));
  } else if (table === "syllabusChapters") {
    row.topics = [...dbStore.syllabusTopics.values()].filter((t) => t.chapterId === row.id);
    row.progressRecords = [...dbStore.syllabusProgressRecords.values()].filter((p) => p.chapterId === row.id);
  } else if (table === "digitalLessons") {
    row.revisions = [...dbStore.lessonRevisions.values()].filter((r) => r.lessonId === row.id);
  } else if (table === "assignments") {
    row.rubric = row.rubricId ? hydrateRow("gradingRubrics", dbStore.gradingRubrics.get(String(row.rubricId)) ?? { id: row.rubricId, totalMaxMarks: row.maxMarks ?? 20 }) : null;
  } else if (table === "gradingRubrics") {
    row.criteria = [...dbStore.rubricCriteria.values()].filter((c) => c.rubricId === row.id);
  } else if (table === "assignmentSubmissions") {
    row.assignment = row.assignmentId ? hydrateRow("assignments", dbStore.assignments.get(String(row.assignmentId)) ?? { id: row.assignmentId }) : null;
    row.student = row.studentId ? dbStore.students.get(String(row.studentId)) ?? { id: row.studentId, firstName: "Aarav", lastName: "Sharma", admissionNumber: "ADM01" } : null;
    row.revisions = [...dbStore.submissionRevisions.values()].filter((r) => r.submissionId === row.id);
    row.grade = [...dbStore.assignmentGrades.values()].find((g) => g.submissionId === row.id) ?? null;
    row.feedbacks = [...dbStore.assignmentFeedbacks.values()].filter((f) => f.submissionId === row.id);
  } else if (table === "assignmentGrades") {
    row.submission = dbStore.assignmentSubmissions.get(String(row.submissionId)) ?? { id: row.submissionId, studentEnrollmentId: "enr-1" };
    row.assignment = dbStore.assignments.get(String(row.assignmentId)) ?? { title: "Assignment", assignmentType: "HOMEWORK" };
  } else if (table === "questions") {
    row.bank = dbStore.questionBanks.get(String(row.bankId)) ?? { id: row.bankId, subjectId: "sub-1", title: "Bank" };
    row.versions = [...dbStore.questionVersions.values()].filter((v) => v.questionId === row.id).map((v) => hydrateRow("questionVersions", v));
  } else if (table === "questionVersions") {
    row.question = dbStore.questions.get(String(row.questionId)) ?? { id: row.questionId, questionType: "SINGLE_CHOICE_MCQ" };
    row.options = [...dbStore.questionOptions.values()].filter((o) => o.questionVersionId === row.id);
  } else if (table === "quizQuestions") {
    const qv = dbStore.questionVersions.get(String(row.questionVersionId));
    row.questionVersion = qv ? hydrateRow("questionVersions", qv) : { options: [], question: { questionType: "SINGLE_CHOICE_MCQ" } };
  } else if (table === "quizAttemptQuestions") {
    const qv = dbStore.questionVersions.get(String(row.questionVersionId));
    row.questionVersion = qv ? hydrateRow("questionVersions", qv) : { options: [], question: { questionType: "SINGLE_CHOICE_MCQ" } };
    row.answer = [...dbStore.quizAnswers.values()].find((a) => a.attemptQuestionId === row.id) ?? null;
  } else if (table === "quizAttempts") {
    row.quiz = dbStore.quizzes.get(String(row.quizId)) ?? { id: row.quizId, title: "Quiz", negativeMarking: false, passingMarks: 4, releaseAnswersMode: "AFTER_TEACHER_PUBLISH", quizType: "GRADED" };
    row.questions = [...dbStore.quizAttemptQuestions.values()].filter((aq) => aq.attemptId === row.id).map((aq) => hydrateRow("quizAttemptQuestions", aq));
    row.result = [...dbStore.quizResults.values()].find((r) => r.attemptId === row.id) ?? null;
  } else if (table === "assessmentComponents") {
    row.examinationSubject = dbStore.examinationSubjects.get(String(row.examinationSubjectId)) ?? { id: row.examinationSubjectId, examinationId: "ex-1" };
  } else if (table === "learningDiscussions") {
    row.messages = [...dbStore.discussionMessages.values()].filter((m) => m.discussionId === row.id);
    row.moderationEvents = [...dbStore.discussionModerationEvents.values()].filter((e) => e.discussionId === row.id);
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
      if ("not" in obj && obj.not === null) { if (val === null || val === undefined) return false; continue; }
      continue;
    }
    if (v === null) { if (val !== null && val !== undefined) return false; continue; }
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
    findFirstOrThrow: async ({ where }: { where?: Record<string, unknown> } = {}) => {
      const hit = filterRows(where)[0];
      if (!hit) throw new Error(`Missing required row in ${table}`);
      return hit;
    },
    findMany: async ({ where }: { where?: Record<string, unknown> } = {}) => filterRows(where),
    count: async ({ where }: { where?: Record<string, unknown> } = {}) => filterRows(where).length,
    aggregate: async () => ({ _sum: { sizeBytes: 0n } }),
    create: async ({ data }: { data: Record<string, unknown> }) => {
      const id = (data.id as string) || randomUUID();
      const row = {
        ...data,
        id,
        revisionNumber: data.revisionNumber ?? 1,
        currentVersionNumber: data.currentVersionNumber ?? 1,
        isLocked: data.isLocked ?? false,
        isHidden: data.isHidden ?? false,
        isResolved: data.isResolved ?? false,
        isAnnouncement: data.isAnnouncement ?? false,
        isLate: data.isLate ?? false,
        status: data.status ?? (table === "quizAttempts" ? "IN_PROGRESS" : "DRAFT"),
        createdAt: data.createdAt ?? new Date(),
        updatedAt: new Date(),
      };
      map.set(id, row);
      return hydrateRow(table, row);
    },
    update: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      const composite = (where.id_schoolId as { id?: string } | undefined)?.id ?? where.id;
      const existing = composite ? map.get(String(composite)) : filterRows(where)[0];
      if (!existing) throw new Error(`Mock update failed: missing row in ${table}`);
      const id = String(existing.id);
      const next = { ...map.get(id), ...data, updatedAt: new Date() };
      map.set(id, next);
      return hydrateRow(table, next);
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
      const row = { ...create, id, createdAt: create.createdAt ?? new Date(), updatedAt: new Date() };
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
    digitalClassroom: makeDelegate("digitalClassrooms", schoolId),
    learningCourse: makeDelegate("learningCourses", schoolId),
    courseEnrollment: makeDelegate("courseEnrollments", schoolId),
    syllabus: makeDelegate("syllabuses", schoolId),
    syllabusVersion: makeDelegate("syllabusVersions", schoolId),
    syllabusChapter: makeDelegate("syllabusChapters", schoolId),
    syllabusTopic: makeDelegate("syllabusTopics", schoolId),
    digitalLesson: makeDelegate("digitalLessons", schoolId),
    lessonRevision: makeDelegate("lessonRevisions", schoolId),
    lessonResource: makeDelegate("lessonResources", schoolId),
    learningMaterial: makeDelegate("learningMaterials", schoolId),
    learningContentPublication: makeDelegate("learningContentPublications", schoolId),
    gradingRubric: makeDelegate("gradingRubrics", schoolId),
    rubricCriterion: makeDelegate("rubricCriteria", schoolId),
    assignment: makeDelegate("assignments", schoolId),
    assignmentVersion: makeDelegate("assignmentVersions", schoolId),
    assignmentAudience: makeDelegate("assignmentAudiences", schoolId),
    assignmentAttachment: makeDelegate("assignmentAttachments", schoolId),
    assignmentSubmission: makeDelegate("assignmentSubmissions", schoolId),
    submissionRevision: makeDelegate("submissionRevisions", schoolId),
    submissionAttachment: makeDelegate("submissionAttachments", schoolId),
    assignmentGrade: makeDelegate("assignmentGrades", schoolId),
    assignmentFeedback: makeDelegate("assignmentFeedbacks", schoolId),
    questionBank: makeDelegate("questionBanks", schoolId),
    question: makeDelegate("questions", schoolId),
    questionVersion: makeDelegate("questionVersions", schoolId),
    questionOption: makeDelegate("questionOptions", schoolId),
    quiz: makeDelegate("quizzes", schoolId),
    quizVersion: makeDelegate("quizVersions", schoolId),
    quizQuestion: makeDelegate("quizQuestions", schoolId),
    quizAttempt: makeDelegate("quizAttempts", schoolId),
    quizAttemptQuestion: makeDelegate("quizAttemptQuestions", schoolId),
    quizAnswer: makeDelegate("quizAnswers", schoolId),
    quizResult: makeDelegate("quizResults", schoolId),
    teacherLessonPlan: makeDelegate("teacherLessonPlans", schoolId),
    lessonPlanActivity: makeDelegate("lessonPlanActivities", schoolId),
    syllabusProgress: makeDelegate("syllabusProgressRecords", schoolId),
    studentLessonProgress: makeDelegate("studentLessonProgressRecords", schoolId),
    learningDiscussion: makeDelegate("learningDiscussions", schoolId),
    discussionMessage: makeDelegate("discussionMessages", schoolId),
    discussionModerationEvent: makeDelegate("discussionModerationEvents", schoolId),
    learningCalendarEntry: makeDelegate("learningCalendarEntries", schoolId),
    learningExportJob: makeDelegate("learningExportJobs", schoolId),
    examination: makeDelegate("examinations", schoolId),
    examinationSubject: makeDelegate("examinationSubjects", schoolId),
    assessmentComponent: makeDelegate("assessmentComponents", schoolId),
    marksSubmission: makeDelegate("marksSubmissions", schoolId),
    studentExaminationAttempt: makeDelegate("studentExaminationAttempts", schoolId),
    marksEntry: makeDelegate("marksEntries", schoolId),
    marksEntryRevision: makeDelegate("marksEntryRevisions", schoolId),
    academicClass: makeDelegate("academicClasses", schoolId),
    subject: makeDelegate("subjects", schoolId),
    student: makeDelegate("students", schoolId),
    studentEnrollment: makeDelegate("studentEnrollments", schoolId),
    studentSubjectEnrollment: makeDelegate("studentSubjectEnrollments", schoolId),
    teacherAcademicAssignment: makeDelegate("teacherAcademicAssignments", schoolId),
    fileAsset: makeDelegate("fileAssets", schoolId),
    studentAccountLink: {
      findFirst: async () => (mockState.selfStudentId ? { studentId: mockState.selfStudentId } : null),
    },
    guardianAccountLink: {
      findFirst: async () => (mockState.linkedGuardianStudentIds.length > 0 ? { guardianId: "guard-1" } : null),
    },
    studentGuardianRelationship: {
      findMany: async () => mockState.linkedGuardianStudentIds.map((studentId) => ({ studentId })),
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
  mockState.auditEvents.push({ schoolId: ctx.schoolId, ...payload });
}

export async function nextTenantNumber(_tx: unknown, ctx: { schoolId: string }, cfg: { seriesKey: string; prefix: string; padding: number }) {
  const k = `${ctx.schoolId}:${cfg.seriesKey}`;
  const n = (dbStore.sequences.get(k) ?? 0) + 1;
  dbStore.sequences.set(k, n);
  return `${cfg.prefix}${String(n).padStart(cfg.padding, "0")}`;
}

export async function getSchoolFeatureEntitlements() {
  return [
    { key: "lms", name: "LMS", enabled: true, source: "MOCK" },
    { key: "homework", name: "Homework", enabled: true, source: "MOCK" },
  ];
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
    enabledFeatures: ["lms", "homework"],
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
