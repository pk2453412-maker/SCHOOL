import "server-only";
import { randomUUID } from "node:crypto";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { activePlatformRoleKeys, platformAdminRoleKey } from "../registry/role-registry";
import { z } from "zod";
import {
  authorizePlatformPermissionInTransaction,
  canDelegatePlatformPermissionInTransaction,
  type VerifiedPlatformActor,
} from "./platform-authorization.service";

const reasonSchema = z.string().trim().min(5).max(500);
const assignmentInputSchema = z.object({
  targetMembershipId: z.uuid(),
  roleKey: z.enum(activePlatformRoleKeys),
  reason: reasonSchema,
  startsAt: z.coerce.date().optional(),
  expiresAt: z.coerce.date().optional(),
  requestId: z.string().trim().min(1).max(128).optional(),
}).strict();
const revokeInputSchema = z.object({
  assignmentId: z.uuid(),
  reason: reasonSchema,
  requestId: z.string().trim().min(1).max(128).optional(),
}).strict();

export class PlatformRoleManagementError extends Error {
  readonly status: number;

  constructor(
    message: string,
    readonly code:
      | "FORBIDDEN"
      | "INVALID_TARGET"
      | "INVALID_ROLE"
      | "INVALID_ASSIGNMENT"
      | "SELF_MODIFICATION"
      | "LAST_PLATFORM_OWNER"
      | "AUTHORIZATION_STATE",
  ) {
    super(message);
    this.name = "PlatformRoleManagementError";
    this.status =
      code === "FORBIDDEN" || code === "SELF_MODIFICATION"
        ? 403
        : code === "INVALID_TARGET"
          ? 404
          : code === "LAST_PLATFORM_OWNER"
            ? 409
            : code === "AUTHORIZATION_STATE"
              ? 500
              : 400;
  }
}

function assertFreshTwoFactor(actor: VerifiedPlatformActor, now: Date): void {
  const verifiedAt = actor.twoFactorVerifiedAt;
  if (
    !verifiedAt ||
    verifiedAt.getTime() > now.getTime() ||
    now.getTime() - verifiedAt.getTime() > 15 * 60 * 1000
  ) {
    throw new PlatformRoleManagementError("Recent two-factor verification is required", "FORBIDDEN");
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
  if (!decision.allowed) {
    throw new PlatformRoleManagementError("Platform role operation is not authorized", "FORBIDDEN");
  }
}

async function lockPlatformAuthorizationVersion(
  transaction: Prisma.TransactionClient,
): Promise<void> {
  const rows = await transaction.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "authorization_versions"
    WHERE "scope_key" = 'PLATFORM'
    FOR UPDATE
  `;
  if (rows.length !== 1) {
    throw new PlatformRoleManagementError(
      "Platform authorization version is not initialized",
      "AUTHORIZATION_STATE",
    );
  }
}

async function invalidatePlatformAuthorization(
  transaction: Prisma.TransactionClient,
): Promise<void> {
  const version = await transaction.authorizationVersion.update({
    where: { scopeKey: "PLATFORM" },
    data: { version: { increment: 1 } },
    select: { version: true },
  });
  if (!Number.isSafeInteger(version.version) || version.version < 1) {
    throw new PlatformRoleManagementError(
      "Platform authorization version is invalid",
      "AUTHORIZATION_STATE",
    );
  }
}

async function recordPlatformAssignmentHistory(
  transaction: Prisma.TransactionClient,
  input: {
    assignmentId: string;
    actorMembershipId: string;
    action: string;
    reason: string;
    changes: Prisma.InputJsonValue;
    requestId?: string;
  },
): Promise<void> {
  await transaction.roleAssignmentHistory.create({
    data: {
      id: randomUUID(),
      platformAssignmentId: input.assignmentId,
      action: input.action,
      actorPlatformMembershipId: input.actorMembershipId,
      reason: input.reason,
      changes: input.changes,
      requestId: input.requestId,
    },
  });
}

export async function listPlatformRoles(actor: VerifiedPlatformActor) {
  if (!actor.platformMembershipId) {
    throw new PlatformRoleManagementError("A verified platform context is required", "FORBIDDEN");
  }
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId },
    async (transaction) => {
      await requirePlatformPermission(transaction, actor, "platform.roles.view");
      return transaction.role.findMany({
        where: {
          key: { in: [...activePlatformRoleKeys] },
          context: "PLATFORM",
          schoolId: null,
          isSystem: true,
          isActive: true,
          archivedAt: null,
        },
        orderBy: { key: "asc" },
        select: {
          key: true,
          displayName: true,
          description: true,
          isProtected: true,
          requiresTwoFactor: true,
          permissions: {
            orderBy: { permission: { key: "asc" } },
            select: {
              allowedScopes: true,
              permission: { select: { key: true, status: true } },
            },
          },
        },
      });
    },
  );
}

export async function listPlatformRoleAssignments(actor: VerifiedPlatformActor) {
  if (!actor.platformMembershipId) {
    throw new PlatformRoleManagementError("A verified platform context is required", "FORBIDDEN");
  }
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId },
    async (transaction) => {
      await requirePlatformPermission(transaction, actor, "platform.roles.view");
      const now = new Date();
      return transaction.platformRoleAssignment.findMany({
        where: {
          status: "ACTIVE",
          startsAt: { lte: now },
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          membership: { status: "ACTIVE", user: { status: "ACTIVE" } },
        },
        orderBy: [{ role: { key: "asc" } }, { createdAt: "desc" }],
        select: {
          id: true,
          membershipId: true,
          role: { select: { key: true, displayName: true, isProtected: true } },
          startsAt: true,
          expiresAt: true,
        },
      });
    },
  );
}

export async function listPlatformRoleAssignmentOptions(actor: VerifiedPlatformActor) {
  if (!actor.platformMembershipId) {
    throw new PlatformRoleManagementError("A verified platform context is required", "FORBIDDEN");
  }
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId },
    async (transaction) => {
      await requirePlatformPermission(transaction, actor, "platform.roles.assign");
      return transaction.platformMembership.findMany({
        where: {
          status: "ACTIVE",
          userId: { not: actor.userId },
          user: { status: "ACTIVE" },
        },
        orderBy: [{ user: { displayName: "asc" } }, { id: "asc" }],
        select: {
          id: true,
          type: true,
          user: { select: { displayName: true, email: true } },
        },
      });
    },
  );
}

export async function assignPlatformRole(
  actor: VerifiedPlatformActor,
  input: unknown,
) {
  const parsed = assignmentInputSchema.parse(input);
  const actorMembershipId = actor.platformMembershipId;
  if (!actorMembershipId) {
    throw new PlatformRoleManagementError("A verified platform context is required", "FORBIDDEN");
  }
  const now = new Date();
  const startsAt = parsed.startsAt ?? now;
  if (startsAt.getTime() < now.getTime() - 60_000 || (parsed.expiresAt && parsed.expiresAt <= startsAt)) {
    throw new PlatformRoleManagementError("Role assignment dates are invalid", "INVALID_ASSIGNMENT");
  }
  return withPlatformTransaction(
    getPrismaClient(),
    {
      userId: actor.userId,
      platformMembershipId: actorMembershipId,
      requestId: parsed.requestId,
    },
    async (transaction) => {
      await requirePlatformPermission(
        transaction,
        actor,
        "platform.roles.assign",
        parsed.requestId,
      );
      assertFreshTwoFactor(actor, now);
      await lockPlatformAuthorizationVersion(transaction);

      const [target, role] = await Promise.all([
        transaction.platformMembership.findFirst({
          where: {
            id: parsed.targetMembershipId,
            status: "ACTIVE",
            user: { status: "ACTIVE" },
          },
          select: { id: true, userId: true },
        }),
        transaction.role.findFirst({
          where: {
            key: parsed.roleKey,
            context: "PLATFORM",
            schoolId: null,
            isSystem: true,
            isActive: true,
            archivedAt: null,
          },
          select: {
            id: true,
            key: true,
            isProtected: true,
            permissions: {
              select: {
                allowedScopes: true,
                permission: { select: { key: true, status: true } },
              },
            },
          },
        }),
      ]);
      if (!target) {
        throw new PlatformRoleManagementError("Target platform membership is unavailable", "INVALID_TARGET");
      }
      if (target.userId === actor.userId) {
        throw new PlatformRoleManagementError("Actors cannot modify their own platform roles", "SELF_MODIFICATION");
      }
      if (!role) {
        throw new PlatformRoleManagementError("Platform role is unavailable", "INVALID_ROLE");
      }

      if (role.isProtected || role.key === platformAdminRoleKey) {
        await requirePlatformPermission(transaction, actor, "platform.roles.manage", parsed.requestId);
      }
      if (role.key === platformAdminRoleKey) {
        await requirePlatformPermission(transaction, actor, "platform.roles.assign_admin", parsed.requestId);
      }
      for (const rolePermission of role.permissions) {
        if (rolePermission.permission.status !== "IMPLEMENTED") continue;
        if (!rolePermission.allowedScopes.includes("PLATFORM")) {
          throw new PlatformRoleManagementError("Role contains an invalid platform scope", "INVALID_ROLE");
        }
        if (role.key === platformAdminRoleKey) {
          await requirePlatformPermission(transaction, actor, rolePermission.permission.key, parsed.requestId);
          continue;
        }
        const mayDelegate = await canDelegatePlatformPermissionInTransaction(transaction, {
          actor,
          permission: rolePermission.permission.key,
          scope: "PLATFORM",
        });
        if (!mayDelegate) {
          throw new PlatformRoleManagementError(
            "Actor cannot delegate every implemented permission in this role",
            "FORBIDDEN",
          );
        }
      }

      const existing = await transaction.platformRoleAssignment.findFirst({
        where: {
          membershipId: target.id,
          roleId: role.id,
          status: "ACTIVE",
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: { id: true },
      });
      if (existing) {
        throw new PlatformRoleManagementError("An active assignment already exists", "INVALID_ASSIGNMENT");
      }

      const expiredAssignments = await transaction.platformRoleAssignment.findMany({
        where: {
          membershipId: target.id,
          roleId: role.id,
          status: "ACTIVE",
          expiresAt: { lte: now },
        },
        select: { id: true },
      });
      if (expiredAssignments.length > 0) {
        await transaction.platformRoleAssignment.updateMany({
          where: { id: { in: expiredAssignments.map(({ id }) => id) }, status: "ACTIVE" },
          data: { status: "EXPIRED" },
        });
        for (const expired of expiredAssignments) {
          await recordPlatformAssignmentHistory(transaction, {
            assignmentId: expired.id,
            actorMembershipId,
            action: "EXPIRED",
            reason: "Expired assignment superseded during role assignment",
            changes: { status: "EXPIRED" },
            requestId: parsed.requestId,
          });
        }
      }

      const assignment = await transaction.platformRoleAssignment.create({
        data: {
          id: randomUUID(),
          membershipId: target.id,
          roleId: role.id,
          assignedByMembershipId: actorMembershipId,
          reason: parsed.reason,
          startsAt,
          expiresAt: parsed.expiresAt,
        },
        select: { id: true, membershipId: true, roleId: true, startsAt: true, expiresAt: true },
      });
      await recordPlatformAssignmentHistory(transaction, {
        assignmentId: assignment.id,
        actorMembershipId,
        action: "ASSIGNED",
        reason: parsed.reason,
        changes: { roleKey: role.key, targetMembershipId: target.id },
        requestId: parsed.requestId,
      });
      await invalidatePlatformAuthorization(transaction);
      return assignment;
    },
  );
}

export async function revokePlatformRole(
  actor: VerifiedPlatformActor,
  input: unknown,
) {
  const parsed = revokeInputSchema.parse(input);
  const actorMembershipId = actor.platformMembershipId;
  if (!actorMembershipId) {
    throw new PlatformRoleManagementError("A verified platform context is required", "FORBIDDEN");
  }
  const now = new Date();
  return withPlatformTransaction(
    getPrismaClient(),
    {
      userId: actor.userId,
      platformMembershipId: actorMembershipId,
      requestId: parsed.requestId,
    },
    async (transaction) => {
      await requirePlatformPermission(transaction, actor, "platform.roles.assign", parsed.requestId);
      assertFreshTwoFactor(actor, now);
      await lockPlatformAuthorizationVersion(transaction);
      const assignment = await transaction.platformRoleAssignment.findFirst({
        where: { id: parsed.assignmentId, status: "ACTIVE" },
        select: {
          id: true,
          membershipId: true,
          startsAt: true,
          expiresAt: true,
          membership: { select: { userId: true } },
          role: {
            select: {
              key: true,
              isProtected: true,
            },
          },
        },
      });
      if (!assignment || assignment.startsAt > now || (assignment.expiresAt && assignment.expiresAt <= now)) {
        throw new PlatformRoleManagementError("Active platform role assignment not found", "INVALID_ASSIGNMENT");
      }
      if (assignment.membership.userId === actor.userId) {
        throw new PlatformRoleManagementError("Actors cannot modify their own platform roles", "SELF_MODIFICATION");
      }
      if (assignment.role.isProtected) {
        await requirePlatformPermission(transaction, actor, "platform.roles.manage", parsed.requestId);
      }
      if (assignment.role.key === platformAdminRoleKey) {
        const activeOwnerCount = await transaction.platformRoleAssignment.count({
          where: {
            id: { not: assignment.id },
            status: "ACTIVE",
            startsAt: { lte: now },
            expiresAt: null,
            membership: { status: "ACTIVE", user: { status: "ACTIVE" } },
            role: {
              key: platformAdminRoleKey,
              context: "PLATFORM",
              schoolId: null,
              isSystem: true,
              isActive: true,
              archivedAt: null,
            },
          },
        });
        if (activeOwnerCount === 0) {
          throw new PlatformRoleManagementError(
            "An active permanent Admin assignment must remain",
            "LAST_PLATFORM_OWNER",
          );
        }
      }

      await transaction.platformRoleAssignment.update({
        where: { id: assignment.id },
        data: {
          status: "REVOKED",
          revokedAt: now,
          revokedByMembershipId: actorMembershipId,
          revocationReason: parsed.reason,
        },
      });
      await recordPlatformAssignmentHistory(transaction, {
        assignmentId: assignment.id,
        actorMembershipId,
        action: "REVOKED",
        reason: parsed.reason,
        changes: { status: "REVOKED", targetMembershipId: assignment.membershipId },
        requestId: parsed.requestId,
      });
      await invalidatePlatformAuthorization(transaction);
      return { id: assignment.id, status: "REVOKED" as const };
    },
  );
}
