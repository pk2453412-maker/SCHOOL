import "server-only";
import { writeSchoolFiles } from "@/server/school/storage-quota";
import { createHash } from "node:crypto";
import { dirname } from "node:path";
import Redis from "ioredis";
import {
  invalidateSchoolCommunicationCache,
  invalidateSchoolDashboardCache,
  type RedisCacheClient,
} from "@arclivo/cache";
import {
  type CommAnnouncementPriority,
  type CommCampaignStatus,
  type CommChannelType,
  type CommDeliveryStatus,
  type CommFailureClass,
  type CommProviderType,
  type CommPurpose,
} from "@arclivo/communication/types";
import { writeAuditEvent } from "@arclivo/database/audit";
import { $Enums, getPrismaClient, type Prisma } from "@arclivo/database/client";
import { getSchoolFeatureEntitlements } from "@arclivo/database/features";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  authorizeSchoolPermissionInTransaction,
  getEffectiveSchoolAuthorizationSummaryInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import {
  createCommunicationPrivateStorageKey,
  ensureStorageDirectory,
  getStorageRoot,
  inspectUploadedFileSignature,
  resolveCommunicationPrivateStoragePath,
  type CommunicationPrivateBucket,
} from "@arclivo/storage";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  resolveSchoolWorkspaceContext,
  type SchoolWorkspaceContext,
} from "@/server/workspace/workspace.service";

export class CommunicationServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "CommunicationServiceError";
  }
}

export interface CommunicationTransactionScope {
  actor: VerifiedSchoolActor;
  workspace: SchoolWorkspaceContext;
  schoolId: string;
  actorId: string;
  actorMembershipId: string;
  permissions: Set<string>;
  scopedPermissions: Set<string>;
  accessMode:
    | "SCHOOL_ADMIN"
    | "BRANCH_STAFF"
    | "TEACHER_ASSIGNED"
    | "SELF_STUDENT"
    | "LINKED_GUARDIAN";
  employeeId: string | null;
  selfStudentId: string | null;
  linkedStudentIds: string[];
  roleKeys: string[];
  authorizedBranchIds: string[];
  hasSchoolWideAccess: boolean;
  activeBranchId: string | null;
  branchScopeMode: "SINGLE_BRANCH" | "ALL_AUTHORIZED";
  activeAcademicSessionId: string | null;
  timezone: string;
}

function getOptionalRedis(): Redis | undefined {
  const url = process.env.REDIS_URL;
  if (!url) return undefined;
  try {
    return new Redis(url, {
      lazyConnect: true,
      connectTimeout: 500,
      maxRetriesPerRequest: 1,
    });
  } catch {
    return undefined;
  }
}

export async function runCommunicationTransaction<T>(
  requiredPermission: string | string[],
  callback: (tx: Prisma.TransactionClient, scope: CommunicationTransactionScope) => Promise<T>,
  options?: {
    allowSuspendedSchoolReadOnly?: boolean;
    requestedBranchId?: string | null;
    ignoreWorkspaceBranchCookie?: boolean;
    requireFeatureKey?: "communication" | "notifications";
    allowTeacherAssignedScope?: boolean;
    allowSelfStudentAccess?: boolean;
    allowLinkedGuardianAccess?: boolean;
  },
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor || !actor.schoolId || !actor.membershipId) {
    throw new CommunicationServiceError(
      "A verified school workspace session is required.",
      401,
      "UNAUTHENTICATED",
    );
  }

  const resolved = await resolveSchoolWorkspaceContext();
  if (resolved.status !== "READY" || resolved.context.schoolId !== actor.schoolId) {
    throw new CommunicationServiceError(
      "Active school workspace context is unavailable.",
      403,
      "WORKSPACE_UNAVAILABLE",
    );
  }
  const workspace = resolved.context;

  if (!options?.allowSuspendedSchoolReadOnly && workspace.schoolStatus === "SUSPENDED") {
    throw new CommunicationServiceError(
      "This school workspace is currently suspended.",
      403,
      "SCHOOL_SUSPENDED",
    );
  }

  const tenantContext = {
    schoolId: actor.schoolId,
    actorId: actor.userId,
    actorMembershipId: actor.membershipId,
  };

  return withTenantTransaction(getPrismaClient(), tenantContext, async (tx) => {
    const permList = Array.isArray(requiredPermission) ? requiredPermission : [requiredPermission];
    const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor);

    const permissions = new Set(summary.grants.map((g) => g.permissionKey));
    const scopedPermissions = new Set((summary.scopedGrants ?? []).map((g) => g.permissionKey));
    const hasSchoolWideAccess = summary.grants.some((g) => g.scopes.includes("SCHOOL"));

    let authorized = false;
    const matchingGrants = summary.grants.filter((g) => permList.includes(g.permissionKey));
    const hasStaffScopeGrant = matchingGrants.some((g) =>
      g.scopes.some((s) => s !== "OWN" && s !== "LINKED"),
    );
    if (hasStaffScopeGrant) {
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
    }

    const employeeLink = await tx.employeeAccountLink.findFirst({
      where: {
        schoolId: actor.schoolId!,
        userId: actor.userId,
        membershipId: actor.membershipId!,
        status: "ACTIVE",
      },
      select: { employeeId: true },
    });

    let accessMode: CommunicationTransactionScope["accessMode"] = hasSchoolWideAccess
      ? "SCHOOL_ADMIN"
      : "BRANCH_STAFF";
    let selfStudentId: string | null = null;
    let linkedStudentIds: string[] = [];

    if (!authorized && options?.allowTeacherAssignedScope && employeeLink) {
      if (permList.some((p) => scopedPermissions.has(p) || permissions.has(p))) {
        authorized = true;
        accessMode = "TEACHER_ASSIGNED";
      }
    }

    if (!authorized && options?.allowSelfStudentAccess) {
      if (permList.some((p) => scopedPermissions.has(p) || permissions.has(p))) {
        const studentLink = await tx.studentAccountLink.findFirst({
          where: {
            schoolId: actor.schoolId!,
            userId: actor.userId,
            membershipId: actor.membershipId!,
            status: "ACTIVE",
          },
          select: { studentId: true },
        });
        if (studentLink) {
          selfStudentId = studentLink.studentId;
          linkedStudentIds = [studentLink.studentId];
          authorized = true;
          accessMode = "SELF_STUDENT";
        }
      }
    }

    if (!authorized && options?.allowLinkedGuardianAccess) {
      if (permList.some((p) => scopedPermissions.has(p) || permissions.has(p))) {
        const guardianLink = await tx.guardianAccountLink.findFirst({
          where: {
            schoolId: actor.schoolId!,
            userId: actor.userId,
            membershipId: actor.membershipId!,
            status: "ACTIVE",
          },
          select: { guardianId: true },
        });
        if (guardianLink) {
          const relations = await tx.studentGuardianRelationship.findMany({
            where: {
              schoolId: actor.schoolId!,
              guardianId: guardianLink.guardianId,
              status: "ACTIVE",
              verifiedAt: { not: null },
              revokedAt: null,
              canReceiveNotifications: true,
            },
            select: { studentId: true },
          });
          linkedStudentIds = relations.map((r) => r.studentId);
          if (linkedStudentIds.length > 0) {
            authorized = true;
            accessMode = "LINKED_GUARDIAN";
          }
        }
      }
    }

    if (!authorized) {
      throw new CommunicationServiceError(
        "You do not have permission to perform this communication operation.",
        403,
        "FORBIDDEN",
      );
    }

    if (options?.requireFeatureKey) {
      const entitlements = await getSchoolFeatureEntitlements(tx, { schoolId: actor.schoolId! }).catch(
        () => [],
      );
      if (Array.isArray(entitlements) && entitlements.length > 0) {
        const target = entitlements.find((f) => f.key === options.requireFeatureKey);
        if (target && !target.enabled) {
          throw new CommunicationServiceError(
            `Active subscription does not include the ${options.requireFeatureKey} feature.`,
            403,
            "FEATURE_NOT_ENTITLED",
          );
        }
      }
    }

    const branchGrantIds = Array.from(
      new Set(summary.grants.map((g) => g.branchId).filter((b): b is string => Boolean(b))),
    );
    const branchMemberships = await tx.branchMembership.findMany({
      where: { schoolId: actor.schoolId!, membershipId: actor.membershipId!, isActive: true },
      select: { branchId: true },
    });
    const authorizedBranchIds = Array.from(
      new Set([...branchGrantIds, ...branchMemberships.map((m) => m.branchId)]),
    );

    if (
      options?.requestedBranchId &&
      !hasSchoolWideAccess &&
      accessMode !== "SELF_STUDENT" &&
      accessMode !== "LINKED_GUARDIAN"
    ) {
      if (!authorizedBranchIds.includes(options.requestedBranchId)) {
        throw new CommunicationServiceError(
          "Branch access denied for this communication request.",
          403,
          "BRANCH_FORBIDDEN",
        );
      }
    }

    const scope: CommunicationTransactionScope = {
      actor,
      workspace,
      schoolId: actor.schoolId!,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId!,
      permissions,
      scopedPermissions,
      accessMode,
      employeeId: employeeLink?.employeeId ?? null,
      selfStudentId,
      linkedStudentIds,
      roleKeys: summary.roleKeys,
      authorizedBranchIds,
      hasSchoolWideAccess,
      activeBranchId: options?.ignoreWorkspaceBranchCookie ? null : workspace.branchId,
      branchScopeMode: workspace.branchScopeMode,
      activeAcademicSessionId: workspace.academicSessionId ?? null,
      timezone: workspace.timezone || "Asia/Kolkata",
    };

    return callback(tx, scope);
  });
}

export function assertCommunicationBranchAuthorized(
  scope: CommunicationTransactionScope,
  branchId: string | null | undefined,
): void {
  if (
    !branchId ||
    scope.hasSchoolWideAccess ||
    scope.accessMode === "SELF_STUDENT" ||
    scope.accessMode === "LINKED_GUARDIAN"
  ) {
    return;
  }
  if (!scope.authorizedBranchIds.includes(branchId)) {
    throw new CommunicationServiceError(
      "Branch access denied for this communication resource.",
      403,
      "BRANCH_FORBIDDEN",
    );
  }
}

export async function recordCommunicationAudit(
  tx: Prisma.TransactionClient,
  scope: Pick<CommunicationTransactionScope, "schoolId" | "actorId" | "actorMembershipId">,
  input: {
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Record<string, string | number | boolean | null | undefined>;
  },
): Promise<void> {
  const safeMeta: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(input.metadata ?? {})) {
    if (v === null || v === undefined) continue;
    safeMeta[k] = v;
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

export async function invalidateCommunicationCaches(schoolId: string): Promise<void> {
  const redis = getOptionalRedis();
  if (!redis) return;
  const env = (
    process.env.NODE_ENV === "production"
      ? "production"
      : process.env.NODE_ENV === "test"
        ? "test"
        : "development"
  ) as "development" | "test" | "production";
  try {
    await redis.connect().catch(() => undefined);
    const cacheClient = redis as unknown as RedisCacheClient & {
      scan?: (cursor: string, ...args: string[]) => Promise<[string, string[]]>;
      del(...keys: string[]): Promise<number>;
    };
    await invalidateSchoolCommunicationCache(cacheClient, env, schoolId).catch(() => 0);
    await invalidateSchoolDashboardCache(cacheClient, env, schoolId).catch(() => 0);
  } finally {
    redis.disconnect();
  }
}

export async function publishRealtimeCommunicationEvent(
  schoolId: string,
  payload: {
    kind: "NOTIFICATION" | "INBOX_MESSAGE" | "ANNOUNCEMENT" | "DELIVERY_STATUS";
    userId?: string;
    entityId: string;
    title?: string;
  },
): Promise<void> {
  const redis = getOptionalRedis();
  if (!redis) return;
  try {
    await redis.connect().catch(() => undefined);
    await redis.publish(
      `arclivo:comm:realtime:${schoolId}`,
      JSON.stringify({ ...payload, emittedAtIso: new Date().toISOString() }),
    );
  } catch {
    // PostgreSQL remains authoritative durable source when Redis Pub/Sub is unavailable.
  } finally {
    redis.disconnect();
  }
}

export async function saveCommunicationPrivateFile(input: {
  tx: Prisma.TransactionClient;
  schoolId: string;
  branchId?: string | null;
  bucket: CommunicationPrivateBucket;
  originalName: string;
  mimeType: string;
  data: Buffer;
}): Promise<{ fileAssetId: string; storageKey: string }> {
  const sig = inspectUploadedFileSignature(input.mimeType, input.data);
  if (!sig.valid) {
    throw new CommunicationServiceError(
      `Rejected unsupported or disguised attachment (${input.mimeType}).`,
      400,
      "INVALID_FILE_TYPE",
    );
  }
  const root = getStorageRoot();
  const { storageKey, fileId } = createCommunicationPrivateStorageKey(input.schoolId, input.bucket);
  const absPath = resolveCommunicationPrivateStoragePath(root, input.schoolId, input.bucket, fileId);
  await ensureStorageDirectory(dirname(absPath), root);
  await writeSchoolFiles(input.tx, input.schoolId, [{ path: absPath, bytes: input.data }], CommunicationServiceError);

  const asset = await input.tx.fileAsset.create({
    data: {
      id: fileId,
      schoolId: input.schoolId,
      branchId: input.branchId ?? null,
      storageKey,
      originalFilename: input.originalName.slice(0, 200),
      mimeType: input.mimeType,
      sizeBytes: BigInt(input.data.length),
      checksumSha256: createHash("sha256").update(input.data).digest("hex"),
      visibility: "PRIVATE",
      category: "COMMUNICATION",
      lifecycleStatus: "ACTIVE",
    },
    select: { id: true, storageKey: true },
  });
  return { fileAssetId: asset.id, storageKey: asset.storageKey };
}

// =========================================================================
// Bidirectional Mappers: @arclivo/communication domain types <-> Prisma enums
// =========================================================================

export function toPrismaPurpose(purpose: CommPurpose): $Enums.CommPurpose {
  switch (purpose) {
    case "EMERGENCY":
      return "EMERGENCY_NOTICE";
    case "ATTENDANCE":
      return "ATTENDANCE_ALERT";
    case "FEE_FINANCE":
      return "FEE_REMINDER";
    case "EXAM_RESULT":
      return "EXAM_NOTICE";
    case "LMS_HOMEWORK":
      return "HOMEWORK_LMS";
    case "OPERATIONS_TRANSPORT":
      return "TRANSPORT_HOSTEL";
    case "ANNOUNCEMENT":
      return "SCHOOL_ANNOUNCEMENT";
    case "GENERAL_SUPPORT":
      return "GENERAL_INFO";
    case "PROMOTIONAL":
      return "PROMOTIONAL";
  }
}

export function fromPrismaPurpose(purpose: string): CommPurpose {
  switch (purpose) {
    case "EMERGENCY_NOTICE":
      return "EMERGENCY";
    case "ATTENDANCE_ALERT":
      return "ATTENDANCE";
    case "FEE_REMINDER":
      return "FEE_FINANCE";
    case "EXAM_NOTICE":
      return "EXAM_RESULT";
    case "HOMEWORK_LMS":
      return "LMS_HOMEWORK";
    case "TRANSPORT_HOSTEL":
    case "LIBRARY_NOTICE":
      return "OPERATIONS_TRANSPORT";
    case "SCHOOL_ANNOUNCEMENT":
      return "ANNOUNCEMENT";
    case "PROMOTIONAL":
      return "PROMOTIONAL";
    default:
      return "GENERAL_SUPPORT";
  }
}

export function toPrismaProviderType(
  provider: CommProviderType,
): $Enums.CommProviderType {
  switch (provider) {
    case "META_WHATSAPP":
      return "META_WHATSAPP_CLOUD";
    case "SMTP_EMAIL":
      return "SMTP";
    case "SMS_DLT_GATEWAY":
      return "SMS_DLT_GATEWAY";
    case "WEB_PUSH_VAPID":
      return "WEB_PUSH_VAPID";
    case "MOBILE_FCM_APNS":
      return "MOBILE_FCM_APNS";
    case "INTERNAL_IN_APP":
      return "INTERNAL_IN_APP";
  }
}

export function fromPrismaProviderType(provider: string): CommProviderType {
  switch (provider) {
    case "META_WHATSAPP_CLOUD":
      return "META_WHATSAPP";
    case "SMTP":
      return "SMTP_EMAIL";
    case "SMS_DLT_GATEWAY":
      return "SMS_DLT_GATEWAY";
    case "WEB_PUSH_VAPID":
      return "WEB_PUSH_VAPID";
    case "MOBILE_FCM_APNS":
      return "MOBILE_FCM_APNS";
    default:
      return "INTERNAL_IN_APP";
  }
}

export function toPrismaDeliveryStatus(
  status: CommDeliveryStatus,
): $Enums.CommDeliveryStatus {
  switch (status) {
    case "BOUNCED":
    case "EXPIRED":
      return "FAILED";
    default:
      return status as $Enums.CommDeliveryStatus;
  }
}

export function fromPrismaDeliveryStatus(status: string): CommDeliveryStatus {
  switch (status) {
    case "SENT":
    case "SUBMITTED_TO_PROVIDER":
      return "PROVIDER_ACCEPTED";
    case "UNKNOWN":
      return "PENDING";
    default:
      return status as CommDeliveryStatus;
  }
}

export function toPrismaFailureClass(
  failureClass: CommFailureClass,
): $Enums.CommFailureClass | null {
  switch (failureClass) {
    case "NONE":
      return null;
    case "TRANSIENT":
      return "TRANSIENT_NETWORK";
    case "RATE_LIMIT":
      return "PROVIDER_RATE_LIMIT";
    case "AUTH_ERROR":
    case "CHANNEL_DISABLED":
      return "INVALID_CREDENTIALS";
    case "PERMANENT_INVALID_RECIPIENT":
      return "PERMANENT_RECIPIENT";
    case "POLICY_REJECTED":
    case "WINDOW_EXPIRED":
      return "TEMPLATE_FAILURE";
    case "BUDGET_EXHAUSTED" as never:
      return "BUDGET_EXHAUSTED";
    default:
      return "UNKNOWN_OUTCOME";
  }
}

export function toPrismaCampaignStatus(
  status: CommCampaignStatus,
): $Enums.CommCampaignStatus {
  switch (status) {
    case "DISPATCHING":
      return "SENDING";
    case "PARTIALLY_FAILED":
      return "PARTIALLY_COMPLETED";
    default:
      return status as $Enums.CommCampaignStatus;
  }
}

export function toPrismaAnnouncementPriority(
  priority: CommAnnouncementPriority,
): $Enums.CommAnnouncementPriority {
  switch (priority) {
    case "HIGH":
    case "URGENT":
      return "IMPORTANT";
    case "EMERGENCY":
      return "EMERGENCY";
    default:
      return "NORMAL";
  }
}

export function toPrismaChannel(channel: CommChannelType): $Enums.CommChannelType {
  return channel as $Enums.CommChannelType;
}
