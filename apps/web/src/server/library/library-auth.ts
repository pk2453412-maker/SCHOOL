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

function libraryTimezone(timezone: string): string {
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
    return timezone;
  } catch {
    return "UTC";
  }
}

export class LibraryServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "LibraryServiceError";
  }
}

export interface LibraryTransactionScope {
  actor: VerifiedSchoolActor;
  timezone: string;
  schoolId: string;
  branchId: string | null;
}

export async function assertLibraryBranchAccess(
  transaction: Prisma.TransactionClient,
  scope: LibraryTransactionScope,
  permission: string,
  branchId: string | null,
): Promise<void> {
  if (!branchId) {
    const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(
      transaction,
      scope.actor,
    );
    if (
      summary.grants.some(
        (grant) => grant.permissionKey === permission && grant.scopes.includes("SCHOOL"),
      )
    ) {
      return;
    }
    throw new LibraryServiceError(
      "School-wide library access is required for an unassigned library.",
      403,
      "BRANCH_FORBIDDEN",
    );
  }
  if (branchId === scope.branchId) return;
  const decision = await authorizeSchoolPermissionInTransaction(transaction, {
    actor: scope.actor,
    permission,
    branchId,
  });
  if (!decision.allowed) {
    throw new LibraryServiceError(
      "You are not authorized for this library branch.",
      403,
      "BRANCH_FORBIDDEN",
    );
  }
}

export async function runLibraryTransaction<Result>(
  permission: string,
  operation: (
    transaction: Prisma.TransactionClient,
    scope: LibraryTransactionScope,
  ) => Promise<Result>,
  options?: { requestedBranchId?: string | null; allowSuspendedSchoolReadOnly?: boolean },
): Promise<Result> {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) {
    throw new LibraryServiceError(
      "A verified school workspace session is required.",
      401,
      "UNAUTHENTICATED",
    );
  }

  const resolved = await resolveSchoolWorkspaceContext();
  if (resolved.status !== "READY" || resolved.context.schoolId !== actor.schoolId) {
    throw new LibraryServiceError(
      "Active school workspace context is unavailable.",
      403,
      "WORKSPACE_UNAVAILABLE",
    );
  }

  const workspace = resolved.context;
  if (workspace.schoolStatus === "SUSPENDED" && !options?.allowSuspendedSchoolReadOnly) {
    throw new LibraryServiceError(
      "This school workspace is currently suspended.",
      403,
      "SCHOOL_SUSPENDED",
    );
  }

  const branchId =
    options?.requestedBranchId !== undefined ? options.requestedBranchId : workspace.branchId;

  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: actor.schoolId,
      branchId: branchId ?? undefined,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId,
    },
    async (transaction) => {
      const decision = await authorizeSchoolPermissionInTransaction(transaction, {
        actor,
        permission,
        branchId: branchId ?? undefined,
      });
      if (!decision.allowed) {
        throw new LibraryServiceError(
          "You do not have permission to access this library resource.",
          decision.reason === "inactive_membership" ? 401 : 403,
          decision.reason === "feature_disabled" ? "FEATURE_NOT_ENTITLED" : "FORBIDDEN",
        );
      }

      return operation(transaction, {
        actor,
        schoolId: actor.schoolId!,
        timezone: libraryTimezone(workspace.timezone || "UTC"),
        branchId: branchId ?? null,
      });
    },
  );
}
