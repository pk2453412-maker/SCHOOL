export class TenantAccessError extends Error {}

let activeTx: Record<string, unknown> = {};

export function __setMockTx(tx: Record<string, unknown>) {
  activeTx = tx;
}

export function getPrismaClient() {
  return {};
}

export async function withTenantTransaction<T>(
  _prisma: unknown,
  _context: unknown,
  operation: (tx: unknown) => Promise<T>,
): Promise<T> {
  return operation(activeTx);
}

export async function writeAuditEvent() {
  return undefined;
}

export async function canDelegatePermissionInTransaction() {
  return false;
}

export async function createSchoolInvitation() {
  return { verificationToken: "test-hidden" };
}

export const SESSION_COOKIE_NAME = "arclivo_session";
export const REFRESH_COOKIE_NAME = "arclivo_refresh";
export const sessionCookieOptions = () => ({});
export async function getAuthSessionFromRawToken() { return null; }
export async function listUserSchoolWorkspaces() { return []; }
export async function getEffectiveSchoolAuthorizationSummaryInTransaction() {
  return {
    policyVersion: 1,
    requiresTwoFactor: false,
    roleIds: [],
    roleKeys: [],
    roleNames: [],
    grants: [{ permissionKey: "school.dashboard.view", scopes: ["SCHOOL"] }],
    denies: [],
    enabledFeatures: [],
  };
}
