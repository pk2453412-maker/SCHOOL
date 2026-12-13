import { randomUUID } from "node:crypto";

export class TenantAccessError extends Error {}

let activeTx: Record<string, unknown> = {};
let activeActor: {
  userId: string;
  schoolId: string;
  membershipId: string;
  permissions?: string[];
  authorizedBranchIds?: string[];
  hasSchoolWideAccess?: boolean;
  schoolStatus?: string;
  activeBranchId?: string | null;
  branchScopeMode?: "SINGLE_BRANCH" | "ALL_AUTHORIZED";
  activeAcademicSessionId?: string | null;
} = {
  userId: "00000000-0000-4000-8000-000000000001",
  schoolId: "00000000-0000-4000-8000-000000000010",
  membershipId: "00000000-0000-4000-8000-000000000020",
  permissions: [
    "school.dashboard.view",
    "academic_sessions.view",
    "academic_sessions.manage",
    "academics.view",
    "academics.manage_grades",
    "academics.manage_streams",
    "academics.manage_classrooms",
    "academics.manage_periods",
    "academics.manage_calendar",
    "academics.allocate_students",
    "academics.manage_student_subjects",
    "academics.assign_teachers",
    "academics.assign_class_teachers",
    "academics.view_workload",
    "academics.import",
    "academics.reports",
    "classes.view",
    "classes.create",
    "classes.update",
    "classes.manage",
    "sections.view",
    "sections.create",
    "sections.update",
    "sections.manage",
    "subjects.view",
    "subjects.create",
    "subjects.update",
    "subjects.manage",
    "curriculum.view",
    "curriculum.create",
    "curriculum.update",
    "curriculum.manage",
    "timetable.view",
    "timetable.create",
    "timetable.update",
    "timetable.generate",
    "timetable.validate",
    "timetable.approve",
    "timetable.publish",
    "timetable.manage_overrides",
    "timetable.manage_substitutions",
    "timetable.export",
    "timetable.manage",
  ],
  authorizedBranchIds: ["00000000-0000-4000-8000-000000000101"],
  hasSchoolWideAccess: true,
  schoolStatus: "ACTIVE",
  activeBranchId: null,
  branchScopeMode: "ALL_AUTHORIZED",
  activeAcademicSessionId: "00000000-0000-4000-8000-000000000201",
};

export const recordedAuditEvents: Array<{ action: string; entityType: string; metadata?: unknown }> = [];

export function __setMockTx(tx: Record<string, unknown>) {
  activeTx = {
    featureDefinition: {
      findMany: async () => [
        { id: "f-tt", key: "timetable", name: "Timetable Scheduler", defaultEnabled: true },
      ],
    },
    schoolFeatureOverride: { findMany: async () => [] },
    schoolSubscription: { findFirst: async () => null },
    ...tx,
  };
}

export function __setMockActor(next: Partial<typeof activeActor>) {
  activeActor = { ...activeActor, ...next };
}

export function __resetPhase19Mocks() {
  recordedAuditEvents.length = 0;
  __setMockActor({
    userId: "00000000-0000-4000-8000-000000000001",
    schoolId: "00000000-0000-4000-8000-000000000010",
    membershipId: "00000000-0000-4000-8000-000000000020",
    authorizedBranchIds: ["00000000-0000-4000-8000-000000000101"],
    hasSchoolWideAccess: true,
    schoolStatus: "ACTIVE",
  });
}

export function getPrismaClient() {
  return {
    $queryRaw: (...args: unknown[]) =>
      typeof activeTx.$queryRaw === "function" ? (activeTx.$queryRaw as (...a: unknown[]) => unknown)(...args) : Promise.resolve([]),
  };
}

export async function withTenantTransaction<T>(
  _prisma: unknown,
  _context: unknown,
  operation: (tx: unknown) => Promise<T>,
): Promise<T> {
  return operation(activeTx);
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
  return {
    policyVersion: 1,
    requiresTwoFactor: false,
    roleIds: ["role-acad"],
    roleKeys: ["ACADEMIC_COORDINATOR"],
    roleNames: ["Academic Coordinator"],
    permissions: activeActor.permissions ?? [],
    authorizedBranchIds: activeActor.authorizedBranchIds ?? [],
    hasSchoolWideAccess: activeActor.hasSchoolWideAccess ?? true,
    grants: (activeActor.permissions ?? []).map((p) => ({ permissionKey: p, scopes: ["SCHOOL"] })),
    denies: [],
    enabledFeatures: ["timetable", "student-management", "teacher-management"],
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
    enabledFeatures: ["timetable", "student-management", "teacher-management"],
    roleKeys: ["ACADEMIC_COORDINATOR"],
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

let seq = 0;
export async function nextTenantNumber(
  _tx: unknown,
  _ctx: unknown,
  input: { prefix: string; padding: number },
): Promise<string> {
  seq += 1;
  return `${input.prefix}${String(seq).padStart(input.padding, "0")}`;
}

export const SESSION_COOKIE_NAME = "arclivo_session";
export const REFRESH_COOKIE_NAME = "arclivo_refresh";
export const sessionCookieOptions = () => ({});
export async function getAuthSessionFromRawToken() { return null; }
export async function listUserSchoolWorkspaces() { return []; }
export async function canDelegatePermissionInTransaction() { return false; }
