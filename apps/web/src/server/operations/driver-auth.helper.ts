import "server-only";
import type { Prisma } from "@arclivo/database/client";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  authorizeSchoolPermissionInTransaction,
  getEffectiveSchoolAuthorizationSummaryInTransaction,
} from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
import {
  assertOperationsBranchAccess,
  OperationsServiceError,
  type OperationsTransactionScope,
} from "./operations-auth";

export async function getActiveDriverEmployeeLinks(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
): Promise<{
  activeEmployeeIds: string[];
  hasAnyLink: boolean;
  hasInactiveOrDisabledEmployee: boolean;
}> {
  const links = await tx.employeeAccountLink.findMany({
    where: { schoolId: scope.schoolId, userId: scope.actor.userId },
    select: {
      id: true,
      status: true,
      employeeId: true,
      employee: {
        select: {
          id: true,
          status: true,
          archivedAt: true,
        },
      },
    },
  });
  const activeEmployeeIds = links
    .filter(
      (link) =>
        link.status === "ACTIVE" &&
        link.employee.status === "ACTIVE" &&
        link.employee.archivedAt === null,
    )
    .map((link) => link.employeeId);
  return {
    activeEmployeeIds,
    hasAnyLink: links.length > 0,
    hasInactiveOrDisabledEmployee: links.length > 0 && activeEmployeeIds.length === 0,
  };
}

/**
 * Verifies driver/attendant employee assignment for ASSIGNED transport permissions
 * without weakening RBAC for non-driver roles or granting manager-level fleet scope.
 */
export async function verifyDriverOrManagerWorkspaceAssignment(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
): Promise<boolean> {
  const { activeEmployeeIds, hasInactiveOrDisabledEmployee } =
    await getActiveDriverEmployeeLinks(tx, scope);
  if (activeEmployeeIds.length > 0) {
    return true;
  }

  const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, scope.actor);
  const hasBroadTransportGrant = summary.grants.some(
    (grant) =>
      (grant.permissionKey === "transport.view" ||
        grant.permissionKey === "transport.record_attendance" ||
        grant.permissionKey === "transport.manage_trips") &&
      (grant.scopes.includes("SCHOOL") || grant.scopes.includes("BRANCH")),
  );
  if (hasBroadTransportGrant) {
    return false;
  }

  const hasAssignedTransportGrant = (summary.scopedGrants ?? []).some(
    (grant) =>
      (grant.permissionKey === "transport.view" ||
        grant.permissionKey === "transport.record_attendance") &&
      grant.scopes.includes("ASSIGNED"),
  );
  if (!hasAssignedTransportGrant) {
    return false;
  }

  if (hasInactiveOrDisabledEmployee) {
    throw new OperationsServiceError(
      "Your driver employee account is currently inactive or suspended. Contact dispatch.",
      403,
      "DRIVER_ACCOUNT_DISABLED",
    );
  }
  throw new OperationsServiceError(
    "Your driver login is not linked to an active employee profile yet. Contact your school administrator.",
    403,
    "EMPLOYEE_LINK_REQUIRED",
  );
}

/**
 * Executes a driver/attendant operations transaction, resolving branch scope safely
 * for ALL_AUTHORIZED mobile contexts while strictly enforcing branch and assignment isolation.
 */
export async function runDriverOperationsTransaction<Result>(
  permission: string,
  operation: (transaction: Prisma.TransactionClient, scope: OperationsTransactionScope) => Promise<Result>,
  options?: {
    requestedBranchId?: string | null;
    tripId?: string;
    allowSuspendedSchoolReadOnly?: boolean;
  },
): Promise<Result> {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) {
    throw new OperationsServiceError("A verified school workspace session is required.", 401, "UNAUTHENTICATED");
  }
  const resolved = await resolveSchoolWorkspaceContext();
  if (resolved.status !== "READY" || resolved.context.schoolId !== actor.schoolId) {
    throw new OperationsServiceError("Active school workspace context is unavailable.", 403, "WORKSPACE_UNAVAILABLE");
  }
  if (resolved.context.schoolStatus === "SUSPENDED" && !options?.allowSuspendedSchoolReadOnly) {
    throw new OperationsServiceError("This school workspace is currently suspended.", 403, "SCHOOL_SUSPENDED");
  }

  const initialBranchId =
    options?.requestedBranchId !== undefined ? options.requestedBranchId : resolved.context.branchId;

  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: actor.schoolId,
      branchId: initialBranchId ?? undefined,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId,
    },
    async (transaction) => {
      let effectiveBranchId = initialBranchId;

      if (effectiveBranchId === null) {
        const branchMemberships = await transaction.branchMembership.findMany({
          where: { schoolId: actor.schoolId!, membershipId: actor.membershipId!, isActive: true },
          select: { branchId: true },
          orderBy: { createdAt: "asc" },
        });
        const memberBranchIds = new Set(branchMemberships.map((m) => m.branchId));

        if (memberBranchIds.size > 0) {
          if (options?.tripId) {
            const trip = await transaction.transportTrip.findFirst({
              where: { schoolId: actor.schoolId!, id: options.tripId },
              select: { branchId: true },
            });
            if (trip?.branchId && memberBranchIds.has(trip.branchId)) {
              effectiveBranchId = trip.branchId;
            }
          }
          if (effectiveBranchId === null) {
            const empLink = await transaction.employeeAccountLink.findFirst({
              where: {
                schoolId: actor.schoolId!,
                userId: actor.userId,
                status: "ACTIVE",
                employee: { status: "ACTIVE", archivedAt: null },
              },
              select: { employee: { select: { currentBranchId: true } } },
            });
            const empBranch = empLink?.employee.currentBranchId ?? null;
            if (empBranch && memberBranchIds.has(empBranch)) {
              effectiveBranchId = empBranch;
            }
          }
          if (effectiveBranchId === null && branchMemberships.length === 1) {
            effectiveBranchId = branchMemberships[0]?.branchId ?? null;
          }
        }
      }

      const scope: OperationsTransactionScope = {
        actor,
        schoolId: actor.schoolId!,
        branchId: effectiveBranchId ?? null,
      };
      const decision = await authorizeSchoolPermissionInTransaction(transaction, {
        actor,
        permission,
        branchId: effectiveBranchId ?? undefined,
        verifyAssignment: () => verifyDriverOrManagerWorkspaceAssignment(transaction, scope),
      });
      if (!decision.allowed) {
        throw new OperationsServiceError(
          "You do not have permission to access this operations resource.",
          decision.reason === "inactive_membership" ? 401 : 403,
          decision.reason === "feature_disabled" ? "FEATURE_NOT_ENTITLED" : "FORBIDDEN",
        );
      }
      return operation(transaction, scope);
    },
  ).catch((err) => {
    if (!(err instanceof OperationsServiceError)) {
      console.error("[runDriverOperationsTransaction error]", err);
    }
    throw err;
  });
}

export async function assertDriverTripBranchAccess(
  transaction: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  permission: string,
  branchId: string | null,
): Promise<void> {
  await assertOperationsBranchAccess(
    transaction,
    scope,
    permission,
    branchId,
    verifyDriverOrManagerWorkspaceAssignment,
  );
}
