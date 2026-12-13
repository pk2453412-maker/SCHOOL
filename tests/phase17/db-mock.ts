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
    "students.view",
    "students.create",
    "students.update",
    "students.archive",
    "students.export",
    "students.import",
    "students.view_sensitive",
    "students.manage_documents",
    "students.verify_documents",
    "students.manage_accounts",
    "students.manage_enrollment",
    "students.promote",
    "students.transfer",
    "students.withdraw",
    "students.generate_id_card",
    "students.issue_certificate",
    "students.approve_certificate",
    "students.reports.view",
    "admissions.view",
    "admissions.create",
    "admissions.review",
    "admissions.approve",
    "admissions.convert",
    "admissions.enroll",
    "admissions.manage",
    "guardians.view",
    "guardians.manage",
    "guardians.manage_access",
    "settings.update",
    "school.admission_applications.view",
  ],
  authorizedBranchIds: ["00000000-0000-4000-8000-000000000101"],
  hasSchoolWideAccess: true,
  schoolStatus: "ACTIVE",
};

export const recordedAuditEvents: Array<{ action: string; entityType: string; metadata?: unknown }> = [];
export const recordedInvitations: Array<Record<string, unknown>> = [];

export function __setMockTx(tx: Record<string, unknown>) {
  activeTx = tx;
}

export function __setMockActor(next: Partial<typeof activeActor>) {
  activeActor = { ...activeActor, ...next };
}

export function __resetPhase17Mocks() {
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
    const useSchoolScope = activeActor.hasSchoolWideAccess ?? true;
    return {
    policyVersion: 1,
    requiresTwoFactor: false,
    roleIds: ["role-1"],
    roleKeys: [useSchoolScope ? "SCHOOL_OWNER" : "BRANCH_ADMIN"],
    roleNames: [useSchoolScope ? "School Owner" : "Branch Admin"],
    permissions: activeActor.permissions ?? [],
    authorizedBranchIds: activeActor.authorizedBranchIds ?? [],
    hasSchoolWideAccess: useSchoolScope,
    grants: (activeActor.permissions ?? []).flatMap((p) =>
      useSchoolScope
        ? [{ permissionKey: p, scopes: ["SCHOOL"] }]
        : (activeActor.authorizedBranchIds ?? []).map((branchId) => ({
            permissionKey: p,
            scopes: ["BRANCH"],
            branchId,
          })),
    ),
    denies: [],
    enabledFeatures: ["student-management", "admissions"],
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
) {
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

export async function __getVerifiedMockActor() {
  return activeActor;
}
