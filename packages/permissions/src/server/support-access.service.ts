import "server-only";
import { randomUUID } from "node:crypto";
import { getSchoolFeatureEntitlements } from "@arclivo/database/features";
import { writeAuditEvent, writePlatformAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withPlatformTransaction, withTenantTransaction } from "@arclivo/database/tenant";
import { z } from "zod";
import { getPermissionDefinition } from "../registry/permission-registry";
import type { AuthorizationScope } from "../types/authorization";
import { authorizePlatformPermissionInTransaction, type VerifiedPlatformActor } from "./platform-authorization.service";

const supportPermissionSchema = z.object({
  permissionKey: z.string().trim().min(1).max(120),
  scope: z.enum(["SCHOOL", "BRANCH"]),
  branchId: z.uuid().optional(),
}).strict();
const requestSchema = z.object({
  schoolId: z.uuid(),
  ticketReference: z.string().trim().min(3).max(100),
  justification: z.string().trim().min(20).max(1000),
  permissions: z.array(supportPermissionSchema).min(1).max(20),
  expiresAt: z.coerce.date(),
  requestId: z.string().trim().min(1).max(128).optional(),
}).strict().superRefine((input, context) => {
  const seen = new Set<string>();
  input.permissions.forEach((permission, index) => {
    if ((permission.scope === "BRANCH") !== Boolean(permission.branchId)) {
      context.addIssue({ code: "custom", path: ["permissions", index], message: "Branch scope requires exactly one branch." });
    }
    const key = `${permission.permissionKey}:${permission.scope}:${permission.branchId ?? ""}`;
    if (seen.has(key)) {
      context.addIssue({ code: "custom", path: ["permissions", index], message: "Duplicate support permission scope." });
    }
    seen.add(key);
  });
});
const decisionSchema = z.object({
  reason: z.string().trim().min(5).max(500),
  requestId: z.string().trim().min(1).max(128).optional(),
}).strict();

export class SupportAccessError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409,
  ) {
    super(message);
    this.name = "SupportAccessError";
  }
}

function assertPlatformActor(actor: VerifiedPlatformActor): asserts actor is VerifiedPlatformActor & {
  platformMembershipId: string;
} {
  if (!actor.platformMembershipId) {
    throw new SupportAccessError("A verified platform session is required.", 403);
  }
}

function requireFreshTwoFactor(actor: VerifiedPlatformActor): void {
  const now = Date.now();
  if (
    !actor.twoFactorVerifiedAt ||
    actor.twoFactorVerifiedAt.getTime() > now ||
    now - actor.twoFactorVerifiedAt.getTime() > 15 * 60 * 1000
  ) {
    throw new SupportAccessError("Recent two-factor verification is required.", 403);
  }
}

async function requirePlatformPermission(
  transaction: Prisma.TransactionClient,
  actor: VerifiedPlatformActor,
  permission: string,
  requestId?: string,
): Promise<void> {
  const decision = await authorizePlatformPermissionInTransaction(transaction, {
    actor,
    permission,
    requestId,
  });
  if (!decision.allowed || decision.scope !== "PLATFORM") {
    throw new SupportAccessError("The support-access operation is not authorized.", 403);
  }
}

function assertSupportedPermission(permissionKey: string, scope: AuthorizationScope): void {
  const definition = getPermissionDefinition(permissionKey);
  if (
    !definition ||
    definition.status !== "IMPLEMENTED" ||
    !definition.contexts.includes("SCHOOL") ||
    definition.action !== "view" ||
    definition.risk !== "LOW" ||
    !definition.allowedScopes.includes(scope) ||
    !["SCHOOL", "BRANCH"].includes(scope)
  ) {
    throw new SupportAccessError(
      "Support grants are limited to implemented low-risk school read permissions.",
      400,
    );
  }
}

export async function listSupportAccessGrants(actor: VerifiedPlatformActor) {
  assertPlatformActor(actor);
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId },
    async (transaction) => {
      const [requestPermission, approvalPermission, revokePermission] = await Promise.all([
        authorizePlatformPermissionInTransaction(transaction, {
          actor,
          permission: "platform.support.grant_access",
        }),
        authorizePlatformPermissionInTransaction(transaction, {
          actor,
          permission: "platform.support.approve_access",
        }),
        authorizePlatformPermissionInTransaction(transaction, {
          actor,
          permission: "platform.support.revoke_access",
        }),
      ]);
      if (!requestPermission.allowed && !approvalPermission.allowed && !revokePermission.allowed) {
        throw new SupportAccessError("The support-access operation is not authorized.", 403);
      }
      return transaction.supportAccessGrant.findMany({
        where: {
          OR: [
            { platformMembershipId: actor.platformMembershipId },
            ...(approvalPermission.allowed ? [{ status: "PENDING" as const }] : []),
            ...(revokePermission.allowed ? [{ status: "ACTIVE" as const }] : []),
          ],
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          schoolId: true,
          platformMembershipId: true,
          ticketReference: true,
          justification: true,
          status: true,
          workflowVersion: true,
          startsAt: true,
          expiresAt: true,
          revokedAt: true,
          permissions: {
            select: {
              scopes: true,
              branchId: true,
              permission: { select: { key: true, displayName: true } },
            },
          },
        },
      });
    },
  );
}

export async function requestSupportAccess(actor: VerifiedPlatformActor, input: unknown) {
  assertPlatformActor(actor);
  const parsedInput = requestSchema.safeParse(input);
  if (!parsedInput.success) throw new SupportAccessError("Support-access request data is invalid.", 400);
  const parsed = parsedInput.data;
  const now = new Date();
  if (parsed.expiresAt <= now || parsed.expiresAt.getTime() > now.getTime() + 2 * 60 * 60 * 1000) {
    throw new SupportAccessError("Support access must expire within two hours.", 400);
  }
  const requestId = parsed.requestId ?? randomUUID();

  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId, requestId },
    async (transaction) => {
      await requirePlatformPermission(transaction, actor, "platform.support.grant_access", requestId);
      requireFreshTwoFactor(actor);
      const school = await transaction.school.findFirst({
        where: { id: parsed.schoolId, status: "ACTIVE" },
        select: { id: true },
      });
      if (!school) throw new SupportAccessError("Target school is unavailable.", 404);

      const featureKeys = new Set<string>();
      const permissionRows: Array<{
        permissionId: string;
        scope: "SCHOOL" | "BRANCH";
        branchId?: string;
      }> = [];
      for (const requested of parsed.permissions) {
        assertSupportedPermission(requested.permissionKey, requested.scope);
        const permission = await transaction.permission.findFirst({
          where: { key: requested.permissionKey, status: "IMPLEMENTED" },
          select: { id: true },
        });
        if (!permission) throw new SupportAccessError("Requested permission is unavailable.", 400);
        if (requested.branchId) {
          const branch = await transaction.branch.findFirst({
            where: { id: requested.branchId, schoolId: parsed.schoolId, isActive: true },
            select: { id: true },
          });
          if (!branch) throw new SupportAccessError("Requested branch is unavailable.", 400);
        }
        permissionRows.push({
          permissionId: permission.id,
          scope: requested.scope,
          ...(requested.branchId ? { branchId: requested.branchId } : {}),
        });
        const definition = getPermissionDefinition(requested.permissionKey);
        if (definition?.featureKey) featureKeys.add(definition.featureKey);
      }
      if (featureKeys.size > 0) {
        const entitlements = await getSchoolFeatureEntitlements(transaction, {
          schoolId: parsed.schoolId,
          actorId: actor.userId,
          requestId,
        });
        if ([...featureKeys].some((key) => !entitlements.some((item) => item.key === key && item.enabled))) {
          throw new SupportAccessError("A requested feature is unavailable for the target school.", 400);
        }
      }
      const grant = await transaction.supportAccessGrant.create({
        data: {
          id: randomUUID(),
          schoolId: parsed.schoolId,
          platformMembershipId: actor.platformMembershipId,
          workflowVersion: 2,
          ticketReference: parsed.ticketReference,
          justification: parsed.justification,
          status: "PENDING",
          expiresAt: parsed.expiresAt,
          permissions: {
            create: permissionRows.map((permission) => ({
              id: randomUUID(),
              schoolId: parsed.schoolId,
              permissionId: permission.permissionId,
              scopes: [permission.scope],
              branchId: permission.branchId,
            })),
          },
        },
        select: { id: true, status: true, expiresAt: true },
      });
      await writePlatformAuditEvent(transaction, {
        actorId: actor.userId,
        platformMembershipId: actor.platformMembershipId,
        requestId,
      }, {
        action: "authorization.support_access.requested",
        entityType: "support_access_grant",
        entityId: grant.id,
        metadata: { ticketReference: parsed.ticketReference, permissionCount: permissionRows.length },
      });
      return grant;
    },
  );
}

export async function approveSupportAccess(
  actor: VerifiedPlatformActor,
  grantId: string,
  input: unknown,
) {
  assertPlatformActor(actor);
  const parsedInput = decisionSchema.safeParse(input);
  if (!parsedInput.success) throw new SupportAccessError("Support-access decision data is invalid.", 400);
  const parsed = parsedInput.data;
  const requestId = parsed.requestId ?? randomUUID();
  const now = new Date();
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId, requestId },
    async (transaction) => {
      await requirePlatformPermission(transaction, actor, "platform.support.approve_access", requestId);
      requireFreshTwoFactor(actor);
      const grant = await transaction.supportAccessGrant.findFirst({
        where: {
          id: grantId,
          status: "PENDING",
          workflowVersion: 2,
          expiresAt: { gt: now },
          platformMembershipId: { not: actor.platformMembershipId },
          school: { status: "ACTIVE" },
        },
        select: { id: true, permissions: { select: { id: true } } },
      });
      if (!grant) throw new SupportAccessError("Pending support-access request not found.", 404);
      if (grant.permissions.length === 0) {
        throw new SupportAccessError("Support access request has no scoped permissions.", 400);
      }
      const updated = await transaction.supportAccessGrant.update({
        where: { id: grant.id },
        data: {
          status: "ACTIVE",
          approvedByMembershipId: actor.platformMembershipId,
          startsAt: now,
        },
        select: { id: true, status: true, startsAt: true, expiresAt: true },
      });
      await writePlatformAuditEvent(transaction, {
        actorId: actor.userId,
        platformMembershipId: actor.platformMembershipId,
        requestId,
      }, {
        action: "authorization.support_access.approved",
        entityType: "support_access_grant",
        entityId: grant.id,
        metadata: { permissionCount: grant.permissions.length },
      });
      return updated;
    },
  );
}

export async function rejectSupportAccess(
  actor: VerifiedPlatformActor,
  grantId: string,
  input: unknown,
) {
  assertPlatformActor(actor);
  const parsedInput = decisionSchema.safeParse(input);
  if (!parsedInput.success) throw new SupportAccessError("Support-access decision data is invalid.", 400);
  const parsed = parsedInput.data;
  const requestId = parsed.requestId ?? randomUUID();
  const now = new Date();
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId, requestId },
    async (transaction) => {
      await requirePlatformPermission(transaction, actor, "platform.support.approve_access", requestId);
      requireFreshTwoFactor(actor);
      const grant = await transaction.supportAccessGrant.findFirst({
        where: {
          id: grantId,
          status: "PENDING",
          workflowVersion: 2,
          expiresAt: { gt: now },
          platformMembershipId: { not: actor.platformMembershipId },
        },
        select: { id: true },
      });
      if (!grant) throw new SupportAccessError("Pending support-access request not found.", 404);
      const updated = await transaction.supportAccessGrant.update({
        where: { id: grant.id },
        data: {
          status: "REJECTED",
          approvedByMembershipId: actor.platformMembershipId,
        },
        select: { id: true, status: true },
      });
      await writePlatformAuditEvent(transaction, {
        actorId: actor.userId,
        platformMembershipId: actor.platformMembershipId,
        requestId,
      }, {
        action: "authorization.support_access.rejected",
        entityType: "support_access_grant",
        entityId: grant.id,
        metadata: { reason: parsed.reason },
      });
      return updated;
    },
  );
}

export async function revokeSupportAccess(
  actor: VerifiedPlatformActor,
  grantId: string,
  input: unknown,
) {
  assertPlatformActor(actor);
  const parsedInput = decisionSchema.safeParse(input);
  if (!parsedInput.success) throw new SupportAccessError("Support-access decision data is invalid.", 400);
  const parsed = parsedInput.data;
  const requestId = parsed.requestId ?? randomUUID();
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId, requestId },
    async (transaction) => {
      await requirePlatformPermission(transaction, actor, "platform.support.revoke_access", requestId);
      requireFreshTwoFactor(actor);
      const grant = await transaction.supportAccessGrant.findFirst({
        where: { id: grantId, status: "ACTIVE", revokedAt: null },
        select: { id: true },
      });
      if (!grant) throw new SupportAccessError("Active support-access grant not found.", 404);
      const updated = await transaction.supportAccessGrant.update({
        where: { id: grant.id },
        data: { status: "REVOKED", revokedAt: new Date() },
        select: { id: true, status: true, revokedAt: true },
      });
      await writePlatformAuditEvent(transaction, {
        actorId: actor.userId,
        platformMembershipId: actor.platformMembershipId,
        requestId,
      }, {
        action: "authorization.support_access.revoked",
        entityType: "support_access_grant",
        entityId: grant.id,
        metadata: { reason: parsed.reason },
      });
      return updated;
    },
  );
}

export async function withSupportAccessTransaction<Result>(
  actor: VerifiedPlatformActor,
  input: {
    grantId: string;
    schoolId: string;
    permissionKey: string;
    scope: "SCHOOL" | "BRANCH";
    branchId?: string;
    requestId?: string;
  },
  operation: (transaction: Prisma.TransactionClient) => Promise<Result>,
): Promise<Result> {
  assertPlatformActor(actor);
  assertSupportedPermission(input.permissionKey, input.scope);
  if ((input.scope === "BRANCH") !== Boolean(input.branchId)) {
    throw new SupportAccessError("Branch support access requires exactly one branch.", 400);
  }
  const now = new Date();
  const requestId = input.requestId ?? randomUUID();
  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: input.schoolId,
      actorId: actor.userId,
      platformMembershipId: actor.platformMembershipId,
      ...(input.scope === "BRANCH" && input.branchId ? { branchId: input.branchId } : {}),
      requestId,
    },
    async (transaction) => {
      requireFreshTwoFactor(actor);
      const [school, permission, grant] = await Promise.all([
        transaction.school.findFirst({
          where: { id: input.schoolId, status: "ACTIVE" },
          select: { id: true },
        }),
        transaction.permission.findFirst({
          where: { key: input.permissionKey, status: "IMPLEMENTED" },
          select: { id: true },
        }),
        transaction.supportAccessGrant.findFirst({
          where: {
            id: input.grantId,
            schoolId: input.schoolId,
            platformMembershipId: actor.platformMembershipId,
            approvedByMembershipId: { not: actor.platformMembershipId },
            workflowVersion: 2,
            status: "ACTIVE",
            revokedAt: null,
            startsAt: { lte: now },
            expiresAt: { gt: now },
            permissions: {
              some: {
                permission: { key: input.permissionKey, status: "IMPLEMENTED" },
                scopes: { has: input.scope },
                branchId: input.scope === "BRANCH" ? input.branchId : null,
              },
            },
          },
          select: { id: true },
        }),
      ]);
      if (!school || !permission || !grant) {
        throw new SupportAccessError("No active scoped support grant authorizes this operation.", 403);
      }
      const definition = getPermissionDefinition(input.permissionKey);
      if (definition?.featureKey) {
        const entitlements = await getSchoolFeatureEntitlements(transaction, {
          schoolId: input.schoolId,
          actorId: actor.userId,
          requestId,
        });
        if (!entitlements.some((feature) => feature.key === definition.featureKey && feature.enabled)) {
          throw new SupportAccessError("The requested feature is unavailable.", 403);
        }
      }
      await writeAuditEvent(transaction, {
        schoolId: input.schoolId,
        actorId: actor.userId,
        requestId,
      }, {
        action: "authorization.support_access.used",
        entityType: "support_access_grant",
        entityId: grant.id,
        metadata: {
          permissionKey: input.permissionKey,
          scope: input.scope,
        },
      });
      return operation(transaction);
    },
  );
}
