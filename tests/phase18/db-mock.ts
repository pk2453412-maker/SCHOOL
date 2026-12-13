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
} = {
  userId: "00000000-0000-4000-8000-000000000001",
  schoolId: "00000000-0000-4000-8000-000000000010",
  membershipId: "00000000-0000-4000-8000-000000000020",
  permissions: [
    "school.dashboard.view",
    "employees.view",
    "employees.create",
    "employees.update",
    "employees.archive",
    "employees.import",
    "employees.export",
    "employees.view_sensitive",
    "employees.manage_documents",
    "employees.verify_documents",
    "employees.manage_accounts",
    "teachers.view",
    "teachers.create",
    "teachers.update",
    "teachers.manage",
    "teachers.manage_assignments",
    "hr.view",
    "hr.departments.manage",
    "hr.designations.manage",
    "hr.recruitment.view",
    "hr.recruitment.manage",
    "hr.recruitment.approve",
    "hr.onboarding.manage",
    "hr.contracts.manage",
    "hr.compensation.view",
    "hr.compensation.manage",
    "hr.compensation.approve",
    "hr.bank_details.view",
    "hr.bank_details.manage",
    "hr.performance.view",
    "hr.performance.review",
    "hr.training.manage",
    "hr.promotions.manage",
    "hr.transfers.manage",
    "hr.separation.manage",
    "hr.separation.approve",
    "hr.id_cards.generate",
    "hr.certificates.issue",
    "hr.reports.view",
  ],
  authorizedBranchIds: ["00000000-0000-4000-8000-000000000101"],
  hasSchoolWideAccess: true,
  schoolStatus: "ACTIVE",
};

export const recordedAuditEvents: Array<{ action: string; entityType: string; metadata?: unknown }> = [];
export const recordedInvitations: Array<Record<string, unknown>> = [];

export function __setMockTx(tx: Record<string, unknown>) {
  activeTx = {
    school: {
      findUnique: async () => ({ name: "Demo School", schoolCode: "DEMO" }),
    },
    featureDefinition: {
      findMany: async () => [
        { id: "f-hr", key: "hr-management", name: "HR Management", defaultEnabled: true },
        { id: "f-tch", key: "teacher-management", name: "Teacher Management", defaultEnabled: true },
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

export function __resetPhase18Mocks() {
  recordedAuditEvents.length = 0;
  recordedInvitations.length = 0;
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
    roleIds: ["role-1"],
    roleKeys: ["HR_MANAGER"],
    roleNames: ["HR Manager"],
    permissions: activeActor.permissions ?? [],
    authorizedBranchIds: activeActor.authorizedBranchIds ?? [],
    hasSchoolWideAccess: activeActor.hasSchoolWideAccess ?? true,
    grants: (activeActor.permissions ?? []).map((p) => ({ permissionKey: p, scopes: ["SCHOOL"] })),
    denies: [],
    enabledFeatures: ["hr-management", "teacher-management"],
  };
}

export async function canDelegatePermissionInTransaction() {
  return false;
}

let numberSeq = 0;
export async function nextTenantNumber(
  _tx: unknown,
  _context: unknown,
  input: { prefix: string; padding: number },
): Promise<string> {
  numberSeq += 1;
  return `${input.prefix}${String(numberSeq).padStart(input.padding, "0")}`;
}

export async function createSchoolInvitation(input: Record<string, unknown>) {
  recordedInvitations.push(input);
  return { verificationToken: `raw-secret-token-${randomUUID()}` };
}

export const SESSION_COOKIE_NAME = "arclivo_session";
export const REFRESH_COOKIE_NAME = "arclivo_refresh";
export const sessionCookieOptions = () => ({});
export async function getAuthSessionFromRawToken() { return null; }
export async function listUserSchoolWorkspaces() { return []; }
