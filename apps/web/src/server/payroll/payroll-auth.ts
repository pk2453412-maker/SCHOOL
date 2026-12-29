import "server-only";
import { writeSchoolFiles } from "@/server/school/storage-quota";
import { dirname } from "node:path";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { getSchoolFeatureEntitlements } from "@arclivo/database/features";
import { nextTenantNumber } from "@arclivo/database/numbering";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  authorizeSchoolPermissionInTransaction,
  getEffectiveSchoolAuthorizationSummaryInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import {
  createPayrollPrivateStorageKey,
  ensureStorageDirectory,
  getStorageRoot,
  resolvePayrollPrivateStoragePath,
  type PayrollPrivateBucket,
} from "@arclivo/storage";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  resolveSchoolWorkspaceContext,
  type SchoolWorkspaceContext,
} from "@/server/workspace/workspace.service";

export class PayrollServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "PayrollServiceError";
  }
}

export interface PayrollTransactionScope {
  actor: VerifiedSchoolActor;
  workspace: SchoolWorkspaceContext;
  schoolId: string;
  actorId: string;
  actorMembershipId: string;
  permissions: Set<string>;
  scopedPermissions: Set<string>;
  accessMode: "PAYROLL_OPERATOR" | "SELF_EMPLOYEE";
  linkedEmployeeId: string | null;
  roleKeys: string[];
  authorizedBranchIds: string[];
  hasSchoolWideAccess: boolean;
  activeBranchId: string | null;
  currency: "INR" | "USD" | "EUR" | "GBP" | "AED" | "SGD";
}

export async function runPayrollTransaction<T>(
  requiredPermission: string | string[],
  callback: (tx: Prisma.TransactionClient, scope: PayrollTransactionScope) => Promise<T>,
  options?: {
    allowSuspendedSchoolReadOnly?: boolean;
    requestedBranchId?: string | null;
    allowSelfEmployeePayslipAccess?: boolean;
  },
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor || !actor.schoolId || !actor.membershipId) {
    throw new PayrollServiceError(
      "A verified school workspace session is required.",
      401,
      "UNAUTHENTICATED",
    );
  }

  const resolved = await resolveSchoolWorkspaceContext();
  if (resolved.status !== "READY" || resolved.context.schoolId !== actor.schoolId) {
    throw new PayrollServiceError(
      "Active school workspace context is unavailable.",
      403,
      "WORKSPACE_UNAVAILABLE",
    );
  }
  const workspace = resolved.context;

  if (!options?.allowSuspendedSchoolReadOnly && workspace.schoolStatus === "SUSPENDED") {
    throw new PayrollServiceError(
      "This school workspace is currently suspended.",
      403,
      "SCHOOL_SUSPENDED",
    );
  }

  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: actor.schoolId,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId,
    },
    async (tx) => {
      const permList = Array.isArray(requiredPermission)
        ? requiredPermission
        : [requiredPermission];
      const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor);

      const permissions = new Set(summary.grants.map((g) => g.permissionKey));
      const scopedPermissions = new Set((summary.scopedGrants ?? []).map((g) => g.permissionKey));
      const hasSchoolWideAccess = summary.grants.some((g) => g.scopes.includes("SCHOOL"));

      let authorized = false;
      for (const perm of permList) {
        const decision = await authorizeSchoolPermissionInTransaction(tx, {
          actor,
          permission: perm,
          branchId: options?.requestedBranchId ?? workspace.branchId ?? undefined,
        });
        if (decision.allowed) {
          authorized = true;
          break;
        }
      }

      let accessMode: PayrollTransactionScope["accessMode"] = "PAYROLL_OPERATOR";
      let linkedEmployeeId: string | null = null;

      if (!authorized && options?.allowSelfEmployeePayslipAccess) {
        const hasOwnGrant = permList.some((p) => scopedPermissions.has(p));
        if (hasOwnGrant) {
          const empLink = await tx.employeeAccountLink.findFirst({
            where: {
              schoolId: actor.schoolId!,
              userId: actor.userId,
              membershipId: actor.membershipId!,
              status: "ACTIVE",
            },
            select: { employeeId: true },
          });
          if (empLink) {
            authorized = true;
            accessMode = "SELF_EMPLOYEE";
            linkedEmployeeId = empLink.employeeId;
          }
        }
      }

      if (!authorized) {
        throw new PayrollServiceError(
          "You do not have permission to access payroll records.",
          403,
          "FORBIDDEN",
        );
      }

      const entitlements = await getSchoolFeatureEntitlements(tx, {
        schoolId: actor.schoolId!,
      }).catch(() => []);
      if (Array.isArray(entitlements) && entitlements.length > 0) {
        const payFeature = entitlements.find((f) => f.key === "payroll");
        if (payFeature && !payFeature.enabled) {
          throw new PayrollServiceError(
            "Active subscription does not include the payroll module.",
            403,
            "FEATURE_NOT_ENTITLED",
          );
        }
      }

      const branchMemberships = await tx.branchMembership.findMany({
        where: { schoolId: actor.schoolId!, membershipId: actor.membershipId!, isActive: true },
        select: { branchId: true },
      });
      const authorizedBranchIds = Array.from(
        new Set([
          ...summary.grants.map((g) => g.branchId).filter((b): b is string => Boolean(b)),
          ...branchMemberships.map((m) => m.branchId),
        ]),
      );

      if (options?.requestedBranchId && !hasSchoolWideAccess && accessMode !== "SELF_EMPLOYEE") {
        if (!authorizedBranchIds.includes(options.requestedBranchId)) {
          throw new PayrollServiceError(
            "You are not authorized for the requested payroll branch.",
            403,
            "BRANCH_FORBIDDEN",
          );
        }
      }

      const settings = await tx.schoolFinanceSettings.findUnique({
        where: { schoolId: actor.schoolId! },
        select: { currency: true },
      });

      const scope: PayrollTransactionScope = {
        actor,
        workspace,
        schoolId: actor.schoolId!,
        actorId: actor.userId,
        actorMembershipId: actor.membershipId!,
        permissions,
        scopedPermissions,
        accessMode,
        linkedEmployeeId,
        roleKeys: summary.roleKeys,
        authorizedBranchIds,
        hasSchoolWideAccess,
        activeBranchId: workspace.branchId,
        currency: ((settings?.currency ?? "INR").trim() ||
          "INR") as PayrollTransactionScope["currency"],
      };

      return callback(tx, scope);
    },
  );
}

export async function writePayrollAudit(
  tx: Prisma.TransactionClient,
  scope: Pick<PayrollTransactionScope, "schoolId" | "actorId" | "actorMembershipId">,
  input: {
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Record<string, string | number | boolean | null>;
  },
): Promise<void> {
  const safeMeta: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(input.metadata ?? {})) {
    if (/(password|secret|token|credential|payment|student|staff)/i.test(k)) {
      safeMeta[
        `ref_${k.replace(/(password|secret|token|credential|payment|student|staff)/gi, "item")}`
      ] = v;
    } else {
      safeMeta[k] = v;
    }
  }
  await writeAuditEvent(
    tx,
    {
      schoolId: scope.schoolId,
      actorId: scope.actorId,
      actorMembershipId: scope.actorMembershipId,
    },
    {
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? undefined,
      metadata: safeMeta,
    },
  );
}

export async function nextPayrollSequenceNumber(
  tx: Prisma.TransactionClient,
  schoolId: string,
  seriesKey: string,
  prefix: string,
  padding = 6,
): Promise<string> {
  return nextTenantNumber(tx, { schoolId }, { seriesKey, prefix, padding });
}

export async function savePayrollPrivateFile(input: {
  tx: Prisma.TransactionClient;
  schoolId: string;
  branchId?: string | null;
  actorUserId: string;
  bucket: PayrollPrivateBucket;
  originalName: string;
  mimeType: string;
  data: Buffer;
}): Promise<{ fileAssetId: string; storageKey: string }> {
  const root = getStorageRoot();
  const { storageKey, fileId } = createPayrollPrivateStorageKey(input.schoolId, input.bucket);
  const absPath = resolvePayrollPrivateStoragePath(root, input.schoolId, input.bucket, fileId);
  await ensureStorageDirectory(dirname(absPath), root);
  await writeSchoolFiles(input.tx, input.schoolId, [{ path: absPath, bytes: input.data }], PayrollServiceError);

  const asset = await input.tx.fileAsset.create({
    data: {
      id: fileId,
      schoolId: input.schoolId,
      branchId: input.branchId ?? null,
      storageKey,
      originalFilename: input.originalName,
      mimeType: input.mimeType,
      sizeBytes: BigInt(input.data.length),
      visibility: "PRIVATE",
      category: "PAYROLL",
      lifecycleStatus: "ACTIVE",
    },
    select: { id: true, storageKey: true },
  });
  return { fileAssetId: asset.id, storageKey: asset.storageKey };
}
