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
import { getPermissionDefinition } from "../registry/permission-registry";
import type { AuthorizationScope } from "../types/authorization";

const startReviewSchema = z.object({
  reason: z.string().trim().min(10).max(500),
  dueAt: z.iso.datetime({ offset: true }).optional(),
}).strict();

const decisionSchema = z.object({
  decision: z.enum(["RETAIN", "REVOKE"]),
  reason: z.string().trim().min(5).max(500),
}).strict();
const reviewItemIdSchema = z.uuid();
const authorizationSnapshotSchema = z.object({
  branchId: z.uuid().nullable(),
  startsAt: z.iso.datetime({ offset: true }),
  expiresAt: z.iso.datetime({ offset: true }).nullable(),
  assignmentScopes: z.array(z.object({
    scope: z.enum(["PLATFORM", "SCHOOL", "BRANCH", "CLASS", "SUBJECT", "ASSIGNED", "OWN", "LINKED"]),
    branchId: z.uuid().nullable(),
  }).strict()),
  grants: z.array(z.object({
    permissionKey: z.string().min(1).max(120),
    allowedScopes: z.array(z.enum(["PLATFORM", "SCHOOL", "BRANCH", "CLASS", "SUBJECT", "ASSIGNED", "OWN", "LINKED"])),
    restricted: z.boolean(),
  }).strict()),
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

function tenantContext(
  actor: VerifiedSchoolActor & { schoolId: string; membershipId: string },
  requestId: string,
) {
  return {
    schoolId: actor.schoolId,
    actorId: actor.userId,
    actorMembershipId: actor.membershipId,
    requestId,
  };
}

async function lockSchool(transaction: Prisma.TransactionClient, schoolId: string): Promise<void> {
  await transaction.$queryRaw`SELECT "id" FROM "schools" WHERE "id" = ${schoolId}::uuid FOR UPDATE`;
}

async function requireSchoolWidePermission(
  transaction: Prisma.TransactionClient,
  actor: VerifiedSchoolActor,
  permission: string,
): Promise<void> {
  const decision = await authorizeSchoolPermissionInTransaction(transaction, { actor, permission });
  if (!decision.allowed || decision.scope !== "SCHOOL") {
    throw new RoleManagementError("You are not authorized to manage school-wide access reviews.", 403);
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

export async function listSchoolAccessReviews(actor: VerifiedSchoolActor) {
  assertActor(actor);
  const requestId = randomUUID();
  return withTenantTransaction(getPrismaClient(), tenantContext(actor, requestId), async (transaction) => {
    await requireSchoolWidePermission(transaction, actor, "roles.view");
    return transaction.accessReview.findMany({
      where: { schoolId: actor.schoolId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        status: true,
        reason: true,
        dueAt: true,
        completedAt: true,
        createdAt: true,
        _count: { select: { items: true } },
        items: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            assignmentId: true,
            membershipId: true,
            membership: { select: { user: { select: { displayName: true } } } },
            roleKey: true,
            authorizationSnapshot: true,
            status: true,
            decisionReason: true,
            reviewedAt: true,
          },
        },
      },
    });
  });
}

export async function startSchoolAccessReview(actor: VerifiedSchoolActor, input: unknown) {
  assertActor(actor);
  requireRecentTwoFactor(actor);
  const parsed = startReviewSchema.safeParse(input);
  if (!parsed.success) throw new RoleManagementError("Access review data is invalid.", 400);
  const dueAt = parsed.data.dueAt ? new Date(parsed.data.dueAt) : null;
  const now = new Date();
  if (dueAt && (dueAt <= now || dueAt.getTime() > now.getTime() + 90 * 24 * 60 * 60 * 1000)) {
    throw new RoleManagementError("The review due date must be within the next 90 days.", 400);
  }
  const requestId = randomUUID();
  return withTenantTransaction(getPrismaClient(), tenantContext(actor, requestId), async (transaction) => {
    await lockSchool(transaction, actor.schoolId);
    await requireSchoolWidePermission(transaction, actor, "roles.manage_permissions");
    const assignments = await transaction.schoolRoleAssignment.findMany({
      where: {
        schoolId: actor.schoolId,
        status: "ACTIVE",
        startsAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        membership: { is: { status: "ACTIVE", user: { is: { status: "ACTIVE" } } } },
      },
      select: {
        id: true,
        membershipId: true,
        branchId: true,
        startsAt: true,
        expiresAt: true,
        scopes: { select: { scope: true, branchId: true } },
        role: {
          select: {
            key: true,
            permissions: {
              select: {
                allowedScopes: true,
                restrictions: true,
                permission: { select: { key: true } },
              },
            },
          },
        },
      },
    });
    const review = await transaction.accessReview.create({
      data: {
        schoolId: actor.schoolId,
        initiatedById: actor.userId,
        status: assignments.length === 0 ? "COMPLETED" : "OPEN",
        reason: parsed.data.reason,
        dueAt,
        completedAt: assignments.length === 0 ? now : null,
        items: {
          createMany: {
            data: assignments.map(({ id, membershipId, branchId, startsAt, expiresAt, scopes, role }) => ({
              schoolId: actor.schoolId,
              assignmentId: id,
              membershipId,
              roleKey: role.key,
              authorizationSnapshot: authorizationSnapshotSchema.parse({
                branchId,
                startsAt: startsAt.toISOString(),
                expiresAt: expiresAt?.toISOString() ?? null,
                assignmentScopes: scopes,
                grants: role.permissions.map(({ permission, allowedScopes, restrictions }) => ({
                  permissionKey: permission.key,
                  allowedScopes,
                  restricted: restrictions !== null,
                })),
              }),
            })),
          },
        },
      },
      select: { id: true, status: true, dueAt: true, completedAt: true },
    });
    await writeAuditEvent(transaction, tenantContext(actor, requestId), {
      action: "authorization.access_review.started",
      entityType: "access_review",
      entityId: review.id,
      metadata: { assignmentCount: assignments.length },
    });
    return { ...review, assignmentCount: assignments.length };
  });
}

export async function decideSchoolAccessReviewItem(
  actor: VerifiedSchoolActor,
  itemId: string,
  input: unknown,
) {
  assertActor(actor);
  requireRecentTwoFactor(actor);
  const parsedItemId = reviewItemIdSchema.safeParse(itemId);
  if (!parsedItemId.success) throw new RoleManagementError("Access review item was not found.", 404);
  const parsed = decisionSchema.safeParse(input);
  if (!parsed.success) throw new RoleManagementError("Access review decision is invalid.", 400);
  const requestId = randomUUID();
  const context = tenantContext(actor, requestId);
  return withTenantTransaction(getPrismaClient(), context, async (transaction) => {
    await lockSchool(transaction, actor.schoolId);
    await requireSchoolWidePermission(transaction, actor, "roles.manage_permissions");
    const item = await transaction.accessReviewItem.findFirst({
      where: {
        id: parsedItemId.data,
        schoolId: actor.schoolId,
        status: "PENDING",
        review: {
          is: {
            schoolId: actor.schoolId,
            status: { in: ["OPEN", "IN_PROGRESS"] },
            OR: [{ dueAt: null }, { dueAt: { gte: new Date() } }],
          },
        },
      },
      select: {
        id: true,
        reviewId: true,
        membershipId: true,
        assignment: {
          select: {
            id: true,
            membershipId: true,
            branchId: true,
            status: true,
            role: {
              select: {
                key: true,
                permissions: {
                  select: {
                    allowedScopes: true,
                    permission: { select: { key: true, status: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!item || item.assignment.status !== "ACTIVE") {
      throw new RoleManagementError("Pending access review item not found.", 404);
    }
    if (item.membershipId === actor.membershipId) {
      throw new RoleManagementError("You cannot review your own role assignment.", 403);
    }

    if (parsed.data.decision === "REVOKE") {
      await requireSchoolWidePermission(transaction, actor, "roles.revoke");
      for (const grant of item.assignment.role.permissions) {
        const definition = getPermissionDefinition(grant.permission.key);
        if (!definition || grant.permission.status !== "IMPLEMENTED" || definition.status !== "IMPLEMENTED") {
          throw new RoleManagementError("The assignment includes permissions that cannot currently be delegated.", 403);
        }
        const scopes = grant.allowedScopes.filter((scope) =>
          item.assignment.branchId ? scope === "BRANCH" : scope === "SCHOOL" || scope === "BRANCH",
        );
        for (const scope of scopes) {
          if (scope !== "SCHOOL" && scope !== "BRANCH") {
            throw new RoleManagementError("The assignment includes an unsupported resource scope.", 403);
          }
          const canDelegate = await canDelegatePermissionInTransaction(transaction, {
            actor,
            permission: grant.permission.key,
            scope: scope as AuthorizationScope,
            branchId: item.assignment.branchId ?? undefined,
          });
          if (!canDelegate) {
            throw new RoleManagementError("You cannot revoke one or more permissions in this assignment.", 403);
          }
        }
      }
      const revokedAt = new Date();
      await transaction.schoolRoleAssignment.update({
        where: { id: item.assignment.id },
        data: {
          status: "REVOKED",
          revokedAt,
          revokedByMembershipId: actor.membershipId,
          revocationReason: parsed.data.reason,
        },
      });
      await transaction.roleAssignmentHistory.create({
        data: {
          schoolAssignmentId: item.assignment.id,
          schoolId: actor.schoolId,
          action: "REVOKED",
          actorSchoolMembershipId: actor.membershipId,
          reason: parsed.data.reason,
          changes: { roleKey: item.assignment.role.key, source: "access_review" },
          requestId,
        },
      });
      await bumpAuthorizationVersion(transaction, actor.schoolId);
    }

    const reviewedAt = new Date();
    const status = parsed.data.decision === "REVOKE" ? "REVOKED" : "RETAINED";
    await transaction.accessReviewItem.update({
      where: { id: item.id },
      data: {
        status,
        decisionReason: parsed.data.reason,
        reviewedByMembershipId: actor.membershipId,
        reviewedAt,
      },
    });
    const pendingItems = await transaction.accessReviewItem.count({
      where: { reviewId: item.reviewId, schoolId: actor.schoolId, status: "PENDING" },
    });
    await transaction.accessReview.update({
      where: { id: item.reviewId },
      data: pendingItems === 0
        ? { status: "COMPLETED", completedAt: reviewedAt }
        : { status: "IN_PROGRESS" },
    });
    await writeAuditEvent(transaction, context, {
      action: `authorization.access_review.${parsed.data.decision.toLowerCase()}`,
      entityType: "access_review_item",
      entityId: item.id,
      metadata: { assignmentId: item.assignment.id, roleKey: item.assignment.role.key },
    });
    return { id: item.id, status, completed: pendingItems === 0 };
  });
}
