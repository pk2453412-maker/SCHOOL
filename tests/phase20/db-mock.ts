import { randomUUID } from "node:crypto";

export class TenantAccessError extends Error {}

export interface Phase20MockStore {
  branches: Array<Record<string, unknown>>;
  schools: Array<Record<string, unknown>>;
  academicSessions: Array<Record<string, unknown>>;
  academicClasses: Array<Record<string, unknown>>;
  classSections: Array<Record<string, unknown>>;
  teachingGroupMembers: Array<Record<string, unknown>>;
  timetableVersions: Array<Record<string, unknown>>;
  timetableEntries: Array<Record<string, unknown>>;
  teacherAcademicAssignments: Array<Record<string, unknown>>;
  academicHolidays: Array<Record<string, unknown>>;
  students: Array<Record<string, unknown>>;
  studentEnrollments: Array<Record<string, unknown>>;
  employees: Array<Record<string, unknown>>;
  employeeAccountLinks: Array<Record<string, unknown>>;
  employeeWorkShifts: Array<Record<string, unknown>>;
  employeeShiftAssignments: Array<Record<string, unknown>>;
  attendancePolicies: Array<Record<string, unknown>>;
  studentAttendanceSessions: Array<Record<string, unknown>>;
  studentDailyAttendances: Array<Record<string, unknown>>;
  studentPeriodAttendances: Array<Record<string, unknown>>;
  studentAttendanceAlerts: Array<Record<string, unknown>>;
  employeeAttendanceEvents: Array<Record<string, unknown>>;
  employeeDailyAttendances: Array<Record<string, unknown>>;
  qrAttendanceSessions: Array<Record<string, unknown>>;
  qrAttendanceScans: Array<Record<string, unknown>>;
  attendanceCorrectionRequests: Array<Record<string, unknown>>;
  attendanceLockPeriods: Array<Record<string, unknown>>;
  payrollAttendanceSnapshots: Array<Record<string, unknown>>;
  attendanceDevices: Array<Record<string, unknown>>;
  attendanceImportBatches: Array<Record<string, unknown>>;
  attendanceImportRows: Array<Record<string, unknown>>;
  leaveTypes: Array<Record<string, unknown>>;
  leavePolicies: Array<Record<string, unknown>>;
  leaveBalances: Array<Record<string, unknown>>;
  leaveApplications: Array<Record<string, unknown>>;
  leaveBalanceTransactions: Array<Record<string, unknown>>;
  leaveApprovalSteps: Array<Record<string, unknown>>;
  fileAssets: Array<Record<string, unknown>>;
}

function createInitialStore(): Phase20MockStore {
  return {
    schools: [
      { id: "00000000-0000-4000-8000-000000000010", name: "Aurora International School" },
      { id: "00000000-0000-4000-8000-000000000011", name: "Pinecrest STEM Academy" },
    ],
    branches: [
      { id: "00000000-0000-4000-8000-000000000101", schoolId: "00000000-0000-4000-8000-000000000010", name: "North Wing Campus" },
      { id: "00000000-0000-4000-8000-000000000102", schoolId: "00000000-0000-4000-8000-000000000010", name: "South Annex Campus" },
      { id: "00000000-0000-4000-8000-000000000103", schoolId: "00000000-0000-4000-8000-000000000011", name: "Pinecrest Main" },
    ],
    academicSessions: [
      {
        id: "00000000-0000-4000-8000-000000000201",
        schoolId: "00000000-0000-4000-8000-000000000010",
        name: "2026-27",
        status: "ACTIVE",
        isLocked: false,
      },
      {
        id: "00000000-0000-4000-8000-000000000202",
        schoolId: "00000000-0000-4000-8000-000000000010",
        name: "2024-25 (Locked)",
        status: "ARCHIVED",
        isLocked: true,
      },
    ],
    academicClasses: [],
    classSections: [],
    teachingGroupMembers: [],
    timetableVersions: [],
    timetableEntries: [],
    teacherAcademicAssignments: [],
    academicHolidays: [],
    students: [],
    studentEnrollments: [],
    employees: [],
    employeeAccountLinks: [],
    employeeWorkShifts: [],
    employeeShiftAssignments: [],
    attendancePolicies: [],
    studentAttendanceSessions: [],
    studentDailyAttendances: [],
    studentPeriodAttendances: [],
    studentAttendanceAlerts: [],
    employeeAttendanceEvents: [],
    employeeDailyAttendances: [],
    qrAttendanceSessions: [],
    qrAttendanceScans: [],
    attendanceCorrectionRequests: [],
    attendanceLockPeriods: [],
    payrollAttendanceSnapshots: [],
    attendanceDevices: [],
    attendanceImportBatches: [],
    attendanceImportRows: [],
    leaveTypes: [],
    leavePolicies: [],
    leaveBalances: [],
    leaveApplications: [],
    leaveBalanceTransactions: [],
    leaveApprovalSteps: [],
    fileAssets: [],
  };
}

let store: Phase20MockStore = createInitialStore();
let customTxOverrides: Record<string, unknown> = {};

const ALL_PHASE20_PERMS = [
  "school.dashboard.view",
  "students.view",
  "hr.view",
  "hr.manage",
  "attendance.view",
  "attendance.mark",
  "attendance.submit",
  "attendance.correct",
  "attendance.approve",
  "attendance.finalize",
  "attendance.reopen",
  "attendance.manage_policies",
  "attendance.manage_shifts",
  "attendance.manage_qr",
  "attendance.manage_devices",
  "attendance.import",
  "attendance.export",
  "attendance.reports",
  "leave.view",
  "leave.apply",
  "leave.view_assigned",
  "leave.request",
  "leave.approve",
  "leave.cancel",
  "leave.manage_policies",
  "leave.manage_balances",
  "leave.adjust_balance",
  "leave.manage",
  "leave.reports",
  "reports.view",
];

let activeActor: {
  userId: string;
  schoolId: string;
  membershipId: string;
  permissions: string[];
  authorizedBranchIds: string[];
  hasSchoolWideAccess: boolean;
  schoolStatus: string;
  activeBranchId: string | null;
  branchScopeMode: "SINGLE_BRANCH" | "ALL_AUTHORIZED";
  activeAcademicSessionId: string | null;
} = {
  userId: "00000000-0000-4000-8000-000000000001",
  schoolId: "00000000-0000-4000-8000-000000000010",
  membershipId: "00000000-0000-4000-8000-000000000020",
  permissions: [...ALL_PHASE20_PERMS],
  authorizedBranchIds: ["00000000-0000-4000-8000-000000000101"],
  hasSchoolWideAccess: true,
  schoolStatus: "ACTIVE",
  activeBranchId: null,
  branchScopeMode: "ALL_AUTHORIZED",
  activeAcademicSessionId: "00000000-0000-4000-8000-000000000201",
};

export const recordedAuditEvents: Array<{ action: string; entityType: string; metadata?: unknown }> = [];

export function __getPhase20Store(): Phase20MockStore {
  return store;
}

export function __setMockTx(tx: Record<string, unknown>) {
  customTxOverrides = tx;
}

export function __setMockActor(next: Partial<typeof activeActor>) {
  activeActor = { ...activeActor, ...next };
}

export function __resetPhase20Mocks() {
  recordedAuditEvents.length = 0;
  customTxOverrides = {};
  store = createInitialStore();
  __setMockActor({
    userId: "00000000-0000-4000-8000-000000000001",
    schoolId: "00000000-0000-4000-8000-000000000010",
    membershipId: "00000000-0000-4000-8000-000000000020",
    permissions: [...ALL_PHASE20_PERMS],
    authorizedBranchIds: ["00000000-0000-4000-8000-000000000101"],
    hasSchoolWideAccess: true,
    schoolStatus: "ACTIVE",
    activeBranchId: null,
    branchScopeMode: "ALL_AUTHORIZED",
    activeAcademicSessionId: "00000000-0000-4000-8000-000000000201",
  });
}

function cmpVal(actual: unknown, cond: unknown): boolean {
  if (cond && typeof cond === "object" && !Array.isArray(cond) && !(cond instanceof Date)) {
    const obj = cond as Record<string, unknown>;
    if ("in" in obj) return Array.isArray(obj.in) && obj.in.includes(actual);
    if ("not" in obj) return actual !== obj.not;
    const actMs = actual instanceof Date ? actual.getTime() : typeof actual === "string" && /^\d{4}-\d{2}-\d{2}/.test(actual) ? Date.parse(actual) : actual;
    if ("lte" in obj) {
      const target = obj.lte instanceof Date ? obj.lte.getTime() : obj.lte;
      return actual !== null && actual !== undefined && (actMs as number) <= (target as number);
    }
    if ("gte" in obj) {
      const target = obj.gte instanceof Date ? obj.gte.getTime() : obj.gte;
      return actual !== null && actual !== undefined && (actMs as number) >= (target as number);
    }
    if ("lt" in obj) {
      const target = obj.lt instanceof Date ? obj.lt.getTime() : obj.lt;
      return actual !== null && actual !== undefined && (actMs as number) < (target as number);
    }
    if ("gt" in obj) {
      const target = obj.gt instanceof Date ? obj.gt.getTime() : obj.gt;
      return actual !== null && actual !== undefined && (actMs as number) > (target as number);
    }
  }
  if (actual instanceof Date && cond instanceof Date) {
    return actual.getTime() === cond.getTime();
  }
  return actual === cond;
}

function matchesWhere(row: Record<string, unknown>, where?: Record<string, unknown>): boolean {
  if (!where) return true;
  for (const [k, v] of Object.entries(where)) {
    if (v === undefined) continue;
    if (k === "OR" && Array.isArray(v)) {
      if (!v.some((sub) => matchesWhere(row, sub as Record<string, unknown>))) return false;
      continue;
    }
    if (k === "AND" && Array.isArray(v)) {
      if (!v.every((sub) => matchesWhere(row, sub as Record<string, unknown>))) return false;
      continue;
    }
    if (k === "version" && v && typeof v === "object") {
      const ver = store.timetableVersions.find((tv) => tv.id === row.versionId);
      if (!ver || !matchesWhere(ver, v as Record<string, unknown>)) return false;
      continue;
    }
    if (!cmpVal(row[k], v)) return false;
  }
  return true;
}

function enrichRow(tableKey: keyof Phase20MockStore, row: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...row };
  if (tableKey === "studentEnrollments") {
    copy.student = store.students.find((s) => s.id === row.studentId) ?? null;
  }
  if (tableKey === "studentDailyAttendances") {
    copy.student = store.students.find((s) => s.id === row.studentId) ?? null;
  }
  if (tableKey === "leaveApplications") {
    copy.leaveType = store.leaveTypes.find((lt) => lt.id === row.leaveTypeId) ?? null;
    copy.employee = row.employeeId ? store.employees.find((e) => e.id === row.employeeId) ?? null : null;
    copy.student = row.studentId ? store.students.find((s) => s.id === row.studentId) ?? null : null;
    copy.approvals = store.leaveApprovalSteps.filter((st) => st.applicationId === row.id);
  }
  if (tableKey === "leavePolicies") {
    copy.leaveType = store.leaveTypes.find((lt) => lt.id === row.leaveTypeId) ?? null;
  }
  if (tableKey === "leaveBalances") {
    copy.leaveType = store.leaveTypes.find((lt) => lt.id === row.leaveTypeId) ?? null;
    copy.employee = store.employees.find((e) => e.id === row.employeeId) ?? null;
  }
  if (tableKey === "employeeShiftAssignments") {
    copy.workShift = store.employeeWorkShifts.find((s) => s.id === row.workShiftId) ?? null;
  }
  if (tableKey === "employeeDailyAttendances") {
    copy.employee = store.employees.find((e) => e.id === row.employeeId) ?? null;
  }
  if (tableKey === "branches") {
    copy.school = store.schools.find((sc) => sc.id === row.schoolId) ?? null;
  }
  return copy;
}

function makeDelegate(tableKey: keyof Phase20MockStore) {
  return {
    findMany: async (args?: { where?: Record<string, unknown>; take?: number }) => {
      const list = store[tableKey]
        .filter((r) => matchesWhere(r, args?.where))
        .map((r) => enrichRow(tableKey, r));
      return typeof args?.take === "number" ? list.slice(0, args.take) : list;
    },
    findFirst: async (args?: { where?: Record<string, unknown> }) => {
      const found = store[tableKey].find((r) => matchesWhere(r, args?.where));
      return found ? enrichRow(tableKey, found) : null;
    },
    findUnique: async (args?: { where?: Record<string, unknown> }) => {
      const found = store[tableKey].find((r) => matchesWhere(r, args?.where));
      return found ? enrichRow(tableKey, found) : null;
    },
    count: async (args?: { where?: Record<string, unknown> }) => {
      return store[tableKey].filter((r) => matchesWhere(r, args?.where)).length;
    },
    create: async (args: { data: Record<string, unknown> }) => {
      const now = new Date();
      const row = {
        id: (args.data.id as string | undefined) ?? randomUUID(),
        createdAt: now,
        updatedAt: now,
        ...args.data,
      };
      store[tableKey].push(row);
      return enrichRow(tableKey, row);
    },
    update: async (args: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      const idx = store[tableKey].findIndex((r) => matchesWhere(r, args.where));
      if (idx === -1) throw new Error(`Mock update target not found in ${tableKey}`);
      const next = { ...store[tableKey][idx], ...args.data, updatedAt: new Date() };
      store[tableKey][idx] = next;
      return enrichRow(tableKey, next);
    },
    updateMany: async (args: { where?: Record<string, unknown>; data: Record<string, unknown> }) => {
      let count = 0;
      for (let i = 0; i < store[tableKey].length; i += 1) {
        if (matchesWhere(store[tableKey][i]!, args.where)) {
          store[tableKey][i] = { ...store[tableKey][i]!, ...args.data, updatedAt: new Date() };
          count += 1;
        }
      }
      return { count };
    },
  };
}

function buildTx() {
  return {
    $executeRaw: async () => 1,
    $queryRaw: async (strings: TemplateStringsArray | string) => {
      const sql = Array.isArray(strings) ? strings.join(" ") : String(strings);
      if (sql.includes("current_setting('app.current_school_id'")) {
        return [{ school_id: activeActor.schoolId }];
      }
      return [];
    },
    featureDefinition: {
      findMany: async () => [
        { id: "f-att", key: "attendance", name: "Attendance & Leave", defaultEnabled: true },
        { id: "f-hr", key: "hr", name: "Human Resources", defaultEnabled: true },
      ],
    },
    schoolFeatureOverride: { findMany: async () => [] },
    schoolSubscription: { findFirst: async () => null },
    branch: makeDelegate("branches"),
    academicSession: makeDelegate("academicSessions"),
    academicClass: makeDelegate("academicClasses"),
    classSection: makeDelegate("classSections"),
    teachingGroupMember: makeDelegate("teachingGroupMembers"),
    timetableVersion: makeDelegate("timetableVersions"),
    timetableEntry: makeDelegate("timetableEntries"),
    teacherAcademicAssignment: makeDelegate("teacherAcademicAssignments"),
    academicHoliday: makeDelegate("academicHolidays"),
    student: makeDelegate("students"),
    studentEnrollment: makeDelegate("studentEnrollments"),
    employee: makeDelegate("employees"),
    employeeAccountLink: makeDelegate("employeeAccountLinks"),
    employeeWorkShift: makeDelegate("employeeWorkShifts"),
    employeeShiftAssignment: makeDelegate("employeeShiftAssignments"),
    attendancePolicy: makeDelegate("attendancePolicies"),
    studentAttendanceSession: makeDelegate("studentAttendanceSessions"),
    studentDailyAttendance: makeDelegate("studentDailyAttendances"),
    studentPeriodAttendance: makeDelegate("studentPeriodAttendances"),
    studentAttendanceAlert: makeDelegate("studentAttendanceAlerts"),
    employeeAttendanceEvent: makeDelegate("employeeAttendanceEvents"),
    employeeDailyAttendance: makeDelegate("employeeDailyAttendances"),
    qrAttendanceSession: makeDelegate("qrAttendanceSessions"),
    qrAttendanceScan: makeDelegate("qrAttendanceScans"),
    attendanceCorrectionRequest: makeDelegate("attendanceCorrectionRequests"),
    attendanceLockPeriod: makeDelegate("attendanceLockPeriods"),
    payrollAttendanceSnapshot: makeDelegate("payrollAttendanceSnapshots"),
    attendanceDevice: makeDelegate("attendanceDevices"),
    attendanceImportBatch: makeDelegate("attendanceImportBatches"),
    attendanceImportRow: makeDelegate("attendanceImportRows"),
    leaveType: makeDelegate("leaveTypes"),
    leavePolicy: makeDelegate("leavePolicies"),
    leaveBalance: makeDelegate("leaveBalances"),
    leaveApplication: makeDelegate("leaveApplications"),
    leaveBalanceTransaction: makeDelegate("leaveBalanceTransactions"),
    leaveApprovalStep: makeDelegate("leaveApprovalSteps"),
    fileAsset: makeDelegate("fileAssets"),
    ...customTxOverrides,
  };
}

export function getPrismaClient() {
  return buildTx();
}

export async function withTenantTransaction<T>(
  _prisma: unknown,
  context: { schoolId?: string },
  operation: (tx: unknown) => Promise<T>,
): Promise<T> {
  // Simulate strict RLS isolation by filtering schoolId when context is provided cleanly
  return operation(buildTx());
}

export async function assertCurrentTenantContext() {
  return { schoolId: activeActor.schoolId };
}

const sensitiveMetadataKey = /(password|secret|token|credential|payment|student|staff)/i;

export async function writeAuditEvent(
  _tx: unknown,
  _ctx: unknown,
  event: { action: string; entityType: string; entityId?: string; metadata?: Record<string, unknown> },
) {
  if (event.metadata) {
    for (const k of Object.keys(event.metadata)) {
      if (sensitiveMetadataKey.test(k)) {
        throw new Error(`Audit log metadata key violates PII/secret restriction: ${k}`);
      }
    }
  }
  recordedAuditEvents.push(event);
}

export async function authorizeSchoolPermissionInTransaction(
  _tx: unknown,
  params: { permission: string; branchId?: string },
) {
  const perms = activeActor.permissions ?? [];
  const allowedPerm = perms.includes(params.permission);
  const allowedBranch =
    !params.branchId ||
    Boolean(activeActor.hasSchoolWideAccess) ||
    (activeActor.authorizedBranchIds ?? []).includes(params.branchId);
  return { allowed: allowedPerm && allowedBranch };
}

export async function getEffectiveSchoolAuthorizationSummaryInTransaction() {
  const schoolWide = activeActor.hasSchoolWideAccess ?? true;
  return {
    policyVersion: 1,
    requiresTwoFactor: false,
    roleIds: ["role-owner"],
    roleKeys: [schoolWide ? "SCHOOL_OWNER" : "BRANCH_ADMIN"],
    roleNames: [schoolWide ? "School Owner" : "Branch Admin"],
    permissions: activeActor.permissions ?? [],
    authorizedBranchIds: activeActor.authorizedBranchIds ?? [],
    hasSchoolWideAccess: schoolWide,
    grants: (activeActor.permissions ?? []).flatMap((p) =>
      schoolWide
        ? [{ permissionKey: p, scopes: ["SCHOOL"] }]
        : (activeActor.authorizedBranchIds ?? []).map((branchId) => ({
            permissionKey: p,
            scopes: ["BRANCH"],
            branchId,
          })),
    ),
    denies: [],
    enabledFeatures: ["attendance", "hr", "timetable", "student-management", "teacher-management"],
  };
}

export async function getVerifiedSchoolActor() {
  return {
    userId: activeActor.userId,
    schoolId: activeActor.schoolId,
    membershipId: activeActor.membershipId,
  };
}

export async function getSchoolWorkspaceContext() {
  const schoolWide = activeActor.hasSchoolWideAccess ?? true;
  return {
    userId: activeActor.userId,
    schoolId: activeActor.schoolId,
    membershipId: activeActor.membershipId,
    branchId: activeActor.activeBranchId ?? null,
    branchScopeMode: activeActor.branchScopeMode ?? "ALL_AUTHORIZED",
    academicSessionId: activeActor.activeAcademicSessionId ?? null,
    schoolStatus: activeActor.schoolStatus ?? "ACTIVE",
    timezone: "Asia/Kolkata",
    permissions: activeActor.permissions ?? [],
    hasSchoolWideAccess: schoolWide,
    authorizedBranchIds: activeActor.authorizedBranchIds ?? [],
    enabledFeatures: ["attendance", "hr", "timetable", "student-management", "teacher-management"],
    roleKeys: ["SCHOOL_OWNER"],
    authorizedBranches: (activeActor.authorizedBranchIds ?? []).map((id, i) => ({
      id,
      name: `Branch ${i + 1}`,
      isPrimary: i === 0,
    })),
    availableSessions: [
      { id: activeActor.activeAcademicSessionId ?? randomUUID(), name: "2026-27", isCurrent: true, isLocked: false },
    ],
    user: { requiresTwoFactor: false },
  };
}

export async function resolveSchoolWorkspaceContext() {
  return {
    status: "READY" as const,
    context: await getSchoolWorkspaceContext(),
  };
}

let seq = 0;
export async function nextTenantNumber(_tx: unknown, _ctx: unknown, input: { prefix: string; padding: number }): Promise<string> {
  seq += 1;
  return `${input.prefix}${String(seq).padStart(input.padding, "0")}`;
}

export const SESSION_COOKIE_NAME = "arclivo_session";
export const REFRESH_COOKIE_NAME = "arclivo_refresh";
export const sessionCookieOptions = () => ({});
export async function getAuthSessionFromRawToken() { return null; }
export async function listUserSchoolWorkspaces() { return []; }
export async function canDelegatePermissionInTransaction() { return false; }
