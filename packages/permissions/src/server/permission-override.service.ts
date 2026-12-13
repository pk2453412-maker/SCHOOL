import "server-only";
import { randomUUID } from "node:crypto";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { z } from "zod";
import {
  authorizeSchoolPermissionInTransaction,
  canDelegatePermissionInTransaction,
  type VerifiedSchoolActor,
} from "./authorization.service";
import { RoleManagementError } from "./role-management.service";

const requestSchema = z.object({
  membershipId: z.uuid(),
  permissionKey: z.string().trim().min(1).max(120),
  effect: z.enum(["ALLOW", "DENY"]),
  scope: z.enum(["SCHOOL", "BRANCH"]),
  branchId: z.uuid().optional(),
  startsAt: z.coerce.date().optional(),
  expiresAt: z.coerce.date(),
  reason: z.string().trim().min(5).max(500),
  requestId: z.string().trim().min(1).max(128).optional(),
}).strict();
const decisionSchema = z.object({
  reason: z.string().trim().min(5).max(500),
  requestId: z.string().trim().min(1).max(128).optional(),
}).strict();

function assertActor(actor: VerifiedSchoolActor): asserts actor is VerifiedSchoolActor & {
  schoolId: string;
  membershipId: string;
} {
  if (!actor.schoolId || !actor.membershipId) {
    throw new RoleManagementError("An active school session is required.", 403);
  }
}

function requireRecentTwoFactor(actor: VerifiedSchoolActor): void {
  const now = Date.now();
  if (
    !actor.twoFactorVerifiedAt ||
    actor.twoFactorVerifiedAt.getTime() > now ||
    now - actor.twoFactorVerifiedAt.getTime() > 15 * 60 * 1000
  ) {
    throw new RoleManagementError("Recent two-factor verification is required.", 403);
  }
}

async function requireOverrideManagement(
  transaction: Prisma.TransactionClient,
  actor: VerifiedSchoolActor,
  requestId?: string,
): Promise<void> {
  const decision = await authorizeSchoolPermissionInTransaction(transaction, {
    actor,
    permission: "roles.manage_permissions",
    requestId,
  });
  if (!decision.allowed || decision.scope !== "SCHOOL") {
    throw new RoleManagementError("You are not authorized to manage permission overrides.", 403);
  }
}

async function bumpAuthorizationVersion(
  transaction: Prisma.TransactionClient,
  schoolId: string,
): Promise<void> {
  await transaction.authorizationVersion.upsert({
    where: { schoolId },
    create: { context: "SCHOOL", scopeKey: schoolId, schoolId, version: 2 },
    update: { version: { increment: 1 } },
  });
}

function auditContext(actor: VerifiedSchoolActor & { schoolId: string; membershipId: string }, requestId?: string) {
  return {
    schoolId: actor.schoolId,
    actorId: actor.userId,
    actorMembershipId: actor.membershipId,
    requestId: requestId ?? randomUUID(),
  };
}

export async function listPermissionOverrides(actor: VerifiedSchoolActor) {
  assertActor(actor);
  return withTenantTransaction(
    getPrismaClient(),
    auditContext(actor),
    async (transaction) => {
      const decision = await authorizeSchoolPermissionInTransaction(transaction, {
        actor,
        permission: "roles.view",
      });
      if (!decision.allowed || decision.scope !== "SCHOOL") {
        throw new RoleManagementError("You are not authorized to view permission overrides.", 403);
      }
      return transaction.permissionOverride.findMany({
        where: { schoolId: actor.schoolId },
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        select: {
          id: true,
          membershipId: true,
          member: { select: { user: { select: { displayName: true } } } },
          requestedByMembershipId: true,
          permission: { select: { key: true, displayName: true } },
          effect: true,
          scope: true,
          branchId: true,
          reason: true,
          status: true,
          startsAt: true,
          expiresAt: true,
          approvedAt: true,
          decisionReason: true,
          revokedAt: true,
        },
      });
    },
  );
}

export async function listPermissionOverrideMemberOptions(actor: VerifiedSchoolActor) {
  assertActor(actor);
  return withTenantTransaction(
    getPrismaClient(),
    auditContext(actor),
    async (transaction) => {
      await requireOverrideManagement(transaction, actor);
      const usersDecision = await authorizeSchoolPermissionInTransaction(transaction, {
        actor,
        permission: "users.view",
      });
      if (!usersDecision.allowed || usersDecision.scope !== "SCHOOL") {
        throw new RoleManagementError("You are not authorized to review school-wide override targets.", 403);
      }
      const [memberships, branches] = await Promise.all([
        transaction.schoolMembership.findMany({
          where: {
            schoolId: actor.schoolId,
            status: "ACTIVE",
            id: { not: actor.membershipId },
            user: { is: { status: "ACTIVE" } },
          },
          orderBy: { user: { displayName: "asc" } },
          select: {
            id: true,
            user: { select: { displayName: true } },
            branches: {
              where: { isActive: true, branch: { is: { isActive: true } } },
              select: { branch: { select: { id: true, name: true, code: true } } },
            },
          },
        }),
        transaction.branch.findMany({
          where: { schoolId: actor.schoolId, isActive: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true, code: true },
        }),
      ]);
      return { memberships, branches };
    },
  );
}

export async function requestPermissionOverride(actor: VerifiedSchoolActor, input: unknown) {
  assertActor(actor);
  const parsedInput = requestSchema.safeParse(input);
  if (!parsedInput.success) throw new RoleManagementError("Permission override data is invalid.", 400);
  const parsed = parsedInput.data;
  const now = new Date();
  const startsAt = parsed.startsAt ?? now;
  if (parsed.expiresAt <= now || parsed.expiresAt <= startsAt) {
    throw new RoleManagementError("Permission overrides must have a future expiration.", 400);
  }
  if ((parsed.scope === "BRANCH") !== Boolean(parsed.branchId)) {
    throw new RoleManagementError("A branch override must name exactly one branch.", 400);
  }
  const requestId = parsed.requestId ?? randomUUID();

  return withTenantTransaction(
    getPrismaClient(),
    auditContext(actor, requestId),
    async (transaction) => {
      await requireOverrideManagement(transaction, actor, requestId);
      requireRecentTwoFactor(actor);
      if (parsed.membershipId === actor.membershipId) {
        throw new RoleManagementError("Actors cannot request overrides for their own membership.", 403);
      }
      const target = await transaction.schoolMembership.findFirst({
        where: {
          id: parsed.membershipId,
          schoolId: actor.schoolId,
          status: "ACTIVE",
          user: { status: "ACTIVE" },
        },
        select: { id: true },
      });
      if (!target) throw new RoleManagementError("Target membership is unavailable.", 404);
      if (parsed.scope === "BRANCH") {
        const [branch, targetBranch] = await Promise.all([
          transaction.branch.findFirst({
            where: { id: parsed.branchId, schoolId: actor.schoolId, isActive: true },
            select: { id: true },
          }),
          transaction.branchMembership.findFirst({
            where: {
              membershipId: target.id,
              schoolId: actor.schoolId,
              branchId: parsed.branchId,
              isActive: true,
            },
            select: { id: true },
          }),
        ]);
        if (!branch || !targetBranch) {
          throw new RoleManagementError("The target is not an active member of the requested branch.", 400);
        }
      }
      const mayDelegate = await canDelegatePermissionInTransaction(transaction, {
        actor,
        permission: parsed.permissionKey,
        scope: parsed.scope,
        branchId: parsed.branchId,
      });
      if (!mayDelegate) {
        throw new RoleManagementError("The requested permission and scope cannot be delegated.", 403);
      }
      const permission = await transaction.permission.findUnique({
        where: { key: parsed.permissionKey },
        select: { id: true },
      });
      if (!permission) throw new RoleManagementError("The requested permission is unavailable.", 400);

      const override = await transaction.permissionOverride.create({
        data: {
          id: randomUUID(),
          schoolId: actor.schoolId,
          membershipId: target.id,
          permissionId: permission.id,
          effect: parsed.effect,
          scope: parsed.scope,
          branchId: parsed.branchId,
          reason: parsed.reason,
          status: "PENDING",
          requestedByMembershipId: actor.membershipId,
          startsAt,
          expiresAt: parsed.expiresAt,
        },
        select: { id: true, status: true, expiresAt: true },
      });
      await writeAuditEvent(transaction, auditContext(actor, requestId), {
        action: "authorization.permission_override.requested",
        entityType: "permission_override",
        entityId: override.id,
        metadata: {
          permissionKey: parsed.permissionKey,
          effect: parsed.effect,
          scope: parsed.scope,
        },
      });
      return override;
    },
  );
}

async function decidePermissionOverride(
  actor: VerifiedSchoolActor,
  overrideId: string,
  input: unknown,
  decision: "APPROVED" | "REJECTED",
) {
  assertActor(actor);
  const parsedInput = decisionSchema.safeParse(input);
  if (!parsedInput.success) throw new RoleManagementError("Permission override decision data is invalid.", 400);
  const parsed = parsedInput.data;
  const requestId = parsed.requestId ?? randomUUID();
  return withTenantTransaction(
    getPrismaClient(),
    auditContext(actor, requestId),
    async (transaction) => {
      await requireOverrideManagement(transaction, actor, requestId);
      requireRecentTwoFactor(actor);
      const override = await transaction.permissionOverride.findFirst({
        where: {
          id: overrideId,
          schoolId: actor.schoolId,
          status: "PENDING",
          expiresAt: { gt: new Date() },
        },
        select: {
          id: true,
          membershipId: true,
          requestedByMembershipId: true,
          permission: { select: { key: true } },
          effect: true,
          scope: true,
          branchId: true,
        },
      });
      if (!override) throw new RoleManagementError("Pending permission override not found.", 404);
      if (!override.requestedByMembershipId && decision === "APPROVED") {
        throw new RoleManagementError("This legacy request must be resubmitted before it can be approved.", 409);
      }
      if (
        (override.requestedByMembershipId !== null &&
          override.requestedByMembershipId === actor.membershipId) ||
        override.membershipId === actor.membershipId
      ) {
        throw new RoleManagementError("The requester and target cannot approve their own override.", 403);
      }
      const mayDelegate = await canDelegatePermissionInTransaction(transaction, {
        actor,
        permission: override.permission.key,
        scope: override.scope,
        branchId: override.branchId ?? undefined,
      });
      if (!mayDelegate) {
        throw new RoleManagementError("The reviewer cannot authorize the requested permission and scope.", 403);
      }
      const updated = await transaction.permissionOverride.update({
        where: { id: override.id },
        data: {
          status: decision,
          ...(decision === "APPROVED"
            ? {
                approvedByMembershipId: actor.membershipId,
                approvedAt: new Date(),
              }
            : {}),
          decisionReason: parsed.reason,
        },
        select: { id: true, status: true },
      });
      if (decision === "APPROVED") {
        await bumpAuthorizationVersion(transaction, actor.schoolId);
      }
      await writeAuditEvent(transaction, auditContext(actor, requestId), {
        action: `authorization.permission_override.${decision.toLowerCase()}`,
        entityType: "permission_override",
        entityId: override.id,
        metadata: {
          permissionKey: override.permission.key,
          effect: override.effect,
          scope: override.scope,
        },
      });
      return updated;
    },
  );
}

export async function approvePermissionOverride(
  actor: VerifiedSchoolActor,
  overrideId: string,
  input: unknown,
) {
  return decidePermissionOverride(actor, overrideId, input, "APPROVED");
}

export async function rejectPermissionOverride(
  actor: VerifiedSchoolActor,
  overrideId: string,
  input: unknown,
) {
  return decidePermissionOverride(actor, overrideId, input, "REJECTED");
}

export async function revokePermissionOverride(
  actor: VerifiedSchoolActor,
  overrideId: string,
  input: unknown,
) {
  assertActor(actor);
  const parsedInput = decisionSchema.safeParse(input);
  if (!parsedInput.success) throw new RoleManagementError("Permission override decision data is invalid.", 400);
  const parsed = parsedInput.data;
  const requestId = parsed.requestId ?? randomUUID();
  return withTenantTransaction(
    getPrismaClient(),
    auditContext(actor, requestId),
    async (transaction) => {
      await requireOverrideManagement(transaction, actor, requestId);
      requireRecentTwoFactor(actor);
      const override = await transaction.permissionOverride.findFirst({
        where: { id: overrideId, schoolId: actor.schoolId, status: "APPROVED", revokedAt: null },
        select: { id: true, membershipId: true, permission: { select: { key: true } }, effect: true, scope: true },
      });
      if (!override) throw new RoleManagementError("Active permission override not found.", 404);
      const updated = await transaction.permissionOverride.update({
        where: { id: override.id },
        data: { status: "REVOKED", revokedAt: new Date(), decisionReason: parsed.reason },
        select: { id: true, status: true },
      });
      await bumpAuthorizationVersion(transaction, actor.schoolId);
      await writeAuditEvent(transaction, auditContext(actor, requestId), {
        action: "authorization.permission_override.revoked",
        entityType: "permission_override",
        entityId: override.id,
        metadata: {
          permissionKey: override.permission.key,
          effect: override.effect,
          scope: override.scope,
        },
      });
      return updated;
    },
  );
}
