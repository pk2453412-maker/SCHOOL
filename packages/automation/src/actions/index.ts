import { assertNodeAllowedInAutomation } from "../registry/index.js";

const BLOCKED_TARGET_OPERATIONS = new Set([
  "TRANSFER_MONEY",
  "DISBURSE_PAYROLL",
  "APPROVE_OWN_REFUND",
  "EDIT_FINAL_MARKS",
  "PUBLISH_UNAPPROVED_RESULTS",
  "MODIFY_LOCKED_ATTENDANCE",
  "RELEASE_STUDENT",
  "GRANT_ROLE_PERMISSIONS",
  "DELETE_FINANCIAL_LEDGER",
  "RAW_SQL_QUERY",
  "SHELL_COMMAND",
  "UNRESTRICTED_HTTP_FETCH",
]);

export interface ActionAuthorizationCheckInput {
  nodeType: string;
  config: Record<string, unknown>;
  actorPermissions: ReadonlySet<string>;
  serviceIdentityPermissions?: ReadonlySet<string>;
  isIdentityRevoked?: boolean;
}

export function assertAutomationActionAuthorized(input: ActionAuthorizationCheckInput): void {
  if (input.isIdentityRevoked) {
    throw new Error("EXECUTION_BLOCKED: Automation service identity has been revoked.");
  }

  const requestedOp = String(input.config.operation ?? "").trim().toUpperCase();
  if (requestedOp && BLOCKED_TARGET_OPERATIONS.has(requestedOp)) {
    throw new Error(
      `SECURITY_VIOLATION: High-risk operation "${requestedOp}" cannot be performed autonomously by automation.`,
    );
  }

  const def = assertNodeAllowedInAutomation(input.nodeType);

  for (const perm of def.requiredPermissions) {
    if (!input.actorPermissions.has(perm)) {
      throw new Error(
        `PERMISSION_DENIED: Automation node "${def.nodeType}" requires missing permission "${perm}".`,
      );
    }
    if (input.serviceIdentityPermissions && !input.serviceIdentityPermissions.has(perm)) {
      throw new Error(
        `IDENTITY_SCOPE_DENIED: Scoped automation service identity lacks permission "${perm}".`,
      );
    }
  }
}
