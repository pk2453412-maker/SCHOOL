import "server-only";
import type { Prisma } from "@arclivo/database/client";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  authorizeSchoolPermissionInTransaction,
  getEffectiveSchoolAuthorizationSummaryInTransaction,
} from "@arclivo/permissions/server";
import type { VerifiedSchoolActor } from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export class OperationsServiceError extends Error {
  constructor(message: string, readonly status: number, readonly code: string, readonly details?: unknown) {
    super(message);
    this.name = "OperationsServiceError";
  }
}

export interface OperationsTransactionScope {
  actor: VerifiedSchoolActor;
  schoolId: string;
  branchId: string | null;
}

export async function lockOperationsIdempotencyKey(
  transaction: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  idempotencyKey: string,
): Promise<void> {
  const lockKey = `${scope.schoolId}:${idempotencyKey}`;
  await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
}

export async function assertOperationsBranchAccess(
  transaction: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  permission: string,
  branchId: string | null,
  verifyAssignment?: (transaction: Prisma.TransactionClient, scope: OperationsTransactionScope) => Promise<boolean>,
): Promise<void> {
  if (branchId === scope.branchId && branchId !== null) return;
  if (branchId === null) {
    const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(transaction, scope.actor);
    if (summary.grants.some((grant) => grant.permissionKey === permission && grant.scopes.includes("SCHOOL"))) return;
  } else {
    const decision = await authorizeSchoolPermissionInTransaction(transaction, {
      actor: scope.actor,
      permission,
      branchId,
      ...(verifyAssignment ? { verifyAssignment: () => verifyAssignment(transaction, scope) } : {}),
    });
    if (decision.allowed) return;
  }
  throw new OperationsServiceError("You are not authorized for this operational branch.", 403, "BRANCH_FORBIDDEN");
}

export async function runOperationsTransaction<Result>(
  permission: string,
  operation: (transaction: Prisma.TransactionClient, scope: OperationsTransactionScope) => Promise<Result>,
  options?: {
    requestedBranchId?: string | null;
    allowSuspendedSchoolReadOnly?: boolean;
    verifyAssignment?: (transaction: Prisma.TransactionClient, scope: OperationsTransactionScope) => Promise<boolean>;
  },
): Promise<Result> {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) throw new OperationsServiceError("A verified school workspace session is required.", 401, "UNAUTHENTICATED");
  const resolved = await resolveSchoolWorkspaceContext();
  if (resolved.status !== "READY" || resolved.context.schoolId !== actor.schoolId) throw new OperationsServiceError("Active school workspace context is unavailable.", 403, "WORKSPACE_UNAVAILABLE");
  if (resolved.context.schoolStatus === "SUSPENDED" && !options?.allowSuspendedSchoolReadOnly) throw new OperationsServiceError("This school workspace is currently suspended.", 403, "SCHOOL_SUSPENDED");
  const branchId = options?.requestedBranchId !== undefined ? options.requestedBranchId : resolved.context.branchId;
  return withTenantTransaction(getPrismaClient(), {
    schoolId: actor.schoolId,
    branchId: branchId ?? undefined,
    actorId: actor.userId,
    actorMembershipId: actor.membershipId,
  }, async (transaction) => {
    const scope = { actor, schoolId: actor.schoolId!, branchId: branchId ?? null };
    const verifyAssignment = options?.verifyAssignment;
    const decision = await authorizeSchoolPermissionInTransaction(transaction, {
      actor, permission, branchId: branchId ?? undefined,
      ...(verifyAssignment ? { verifyAssignment: () => verifyAssignment(transaction, scope) } : {}),
    });
    if (!decision.allowed) throw new OperationsServiceError("You do not have permission to access this operations resource.", decision.reason === "inactive_membership" ? 401 : 403, decision.reason === "feature_disabled" ? "FEATURE_NOT_ENTITLED" : "FORBIDDEN");
    return operation(transaction, scope);
  });
}
