import "server-only";
import { writeAuditEvent } from "@arclivo/database/audit";
import { $Enums, getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { authorizeSchoolPermissionInTransaction, getEffectiveSchoolAuthorizationSummaryInTransaction, type VerifiedSchoolActor } from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { resolveSchoolWorkspaceContext, WorkspaceError } from "../workspace/workspace.service";

function toJsonObject(value: Record<string, unknown>): Prisma.InputJsonObject {
  const serialized = JSON.stringify(value);
  if (typeof serialized !== "string") {
    throw new WorkspaceError(
      "Profile correction values must be valid JSON.",
      400,
      "INVALID_REQUEST",
    );
  }
  return JSON.parse(serialized) as Prisma.InputJsonObject;
}

export async function submitProfileCorrectionRequest(data: {
  entityType: string;
  entityId: string;
  currentValues: Record<string, unknown>;
  requestedValues: Record<string, unknown>;
  reason: string;
}) {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId)
    throw new WorkspaceError(
      "Sign in to submit a profile correction request.",
      401,
      "UNAUTHENTICATED",
    );
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY")
    throw new WorkspaceError(workspace.message, 403, workspace.status);

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId },
    async (tx) => {
      let ownsTarget: { id: string } | null = null;
      if (data.entityType === "STUDENT") {
        ownsTarget = await tx.studentAccountLink.findFirst({
          where: {
            schoolId: actor.schoolId!,
            userId: actor.userId,
            membershipId: actor.membershipId!,
            studentId: data.entityId,
            status: "ACTIVE",
          },
          select: { id: true },
        });
        if (!ownsTarget) {
          const gLink = await tx.guardianAccountLink.findFirst({
            where: {
              schoolId: actor.schoolId!,
              userId: actor.userId,
              membershipId: actor.membershipId!,
              status: "ACTIVE",
            },
            select: { guardianId: true },
          });
          if (gLink) {
            ownsTarget = await tx.studentGuardianRelationship.findFirst({
              where: {
                schoolId: actor.schoolId!,
                guardianId: gLink.guardianId,
                studentId: data.entityId,
                status: "ACTIVE",
                verifiedAt: { not: null },
                revokedAt: null,
              },
              select: { id: true },
            });
          }
        }
      } else if (data.entityType === "GUARDIAN") {
        ownsTarget = await tx.guardianAccountLink.findFirst({
          where: {
            schoolId: actor.schoolId!,
            userId: actor.userId,
            membershipId: actor.membershipId!,
            guardianId: data.entityId,
            status: "ACTIVE",
          },
          select: { id: true },
        });
      } else {
        ownsTarget = await tx.employeeAccountLink.findFirst({
          where: {
            schoolId: actor.schoolId!,
            userId: actor.userId,
            membershipId: actor.membershipId!,
            employeeId: data.entityId,
            status: "ACTIVE",
          },
          select: { id: true },
        });
      }
      if (!ownsTarget) {
        throw new WorkspaceError("The profile record was not found.", 404, "PROFILE_NOT_FOUND");
      }
      const request = await tx.profileCorrectionRequest.create({
        data: {
          schoolId: actor.schoolId!,
          userId: actor.userId,
          membershipId: actor.membershipId!,
          requestCategory: "PROFILE_CORRECTION",
          entityType: data.entityType,
          entityId: data.entityId,
          currentValuesJson: toJsonObject(data.currentValues),
          requestedValuesJson: toJsonObject(data.requestedValues),
          reason: data.reason,
          status: "SUBMITTED",
        },
      });
      await writeAuditEvent(
        tx,
        {
          schoolId: actor.schoolId!,
          actorId: actor.userId,
          actorMembershipId: actor.membershipId!,
        },
        {
          action: "PORTAL_PROFILE_CORRECTION_SUBMITTED",
          entityType: "ProfileCorrectionRequest",
          entityId: request.id,
          metadata: { entityType: data.entityType },
        },
      );

      return { id: request.id, status: request.status };
    },
  );
}

export async function submitServiceRequest(data: {
  category: $Enums.PortalRequestCategory;
  subject: string;
  description: string;
  priority?: "LOW" | "NORMAL" | "HIGH" | "URGENT";
}) {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId)
    throw new WorkspaceError("Sign in to submit a service request.", 401, "UNAUTHENTICATED");
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY")
    throw new WorkspaceError(workspace.message, 403, workspace.status);

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId },
    async (tx) => {
      const request = await tx.portalServiceRequest.create({
        data: {
          schoolId: actor.schoolId!,
          userId: actor.userId,
          membershipId: actor.membershipId!,
          requestCategory: data.category,
          subject: data.subject,
          description: data.description,
          priority: data.priority || "NORMAL",
          status: "SUBMITTED",
        },
      });
      await writeAuditEvent(
        tx,
        {
          schoolId: actor.schoolId!,
          actorId: actor.userId,
          actorMembershipId: actor.membershipId!,
        },
        {
          action: "PORTAL_SERVICE_REQUEST_SUBMITTED",
          entityType: "PortalServiceRequest",
          entityId: request.id,
          metadata: { category: data.category, priority: data.priority || "NORMAL" },
        },
      );

      return { id: request.id, status: request.status };
    },
  );
}

export async function listSchoolServiceRequests() {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) throw new WorkspaceError("Sign in to review school requests.", 401, "UNAUTHENTICATED");
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY") throw new WorkspaceError(workspace.message, 403, workspace.status);
  const tenant = { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId };
  return withTenantTransaction(getPrismaClient(), tenant, async (tx) => {
    const decision = await authorizeSchoolPermissionInTransaction(tx, { actor, permission: "school.self_service_requests.view" });
    if (!decision.allowed) throw new WorkspaceError("You are not authorized to review school requests.", 403, "FORBIDDEN");
    const requests = await tx.portalServiceRequest.findMany({
      where: { schoolId: tenant.schoolId },
      orderBy: { createdAt: "asc" },
      take: 200,
    });
    const priorityOrder: Record<string, number> = { URGENT: 0, HIGH: 1, NORMAL: 2, LOW: 3 };
    requests.sort((left, right) => (priorityOrder[left.priority] ?? 2) - (priorityOrder[right.priority] ?? 2) || left.createdAt.getTime() - right.createdAt.getTime());
    const userIds = [...new Set(requests.flatMap((request) => [request.userId, ...(request.assignedToUserId ? [request.assignedToUserId] : [])]))];
    const users = await tx.user.findMany({ where: { id: { in: userIds } }, select: { id: true, displayName: true } });
    const names = new Map(users.map((user) => [user.id, user.displayName]));
    const memberships = await tx.schoolMembership.findMany({
      where: { schoolId: tenant.schoolId, status: "ACTIVE", user: { status: "ACTIVE" } },
      select: { id: true, userId: true, user: { select: { displayName: true } } },
      take: 500,
    });
    const reviewers = (await Promise.all(memberships.map(async (membership) => {
      const staffActor: VerifiedSchoolActor = { userId: membership.userId, schoolId: tenant.schoolId, membershipId: membership.id, branchMembershipId: null, twoFactorVerifiedAt: null };
      const allowed = await authorizeSchoolPermissionInTransaction(tx, { actor: staffActor, permission: "school.self_service_requests.view" });
      return allowed.allowed ? { userId: membership.userId, name: membership.user.displayName } : null;
    }))).filter((reviewer): reviewer is { userId: string; name: string } => reviewer !== null);
    const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor);
    const permissions = [...new Set(summary.grants.map((grant) => grant.permissionKey))];
    return {
      requests: requests.map((request) => ({
        id: request.id,
        category: request.requestCategory,
        subject: request.subject,
        description: request.description,
        priority: request.priority,
        status: request.status,
        requesterName: names.get(request.userId) ?? "Portal user",
        assignedToUserId: request.assignedToUserId,
        assignedToName: request.assignedToUserId ? names.get(request.assignedToUserId) ?? "Staff member" : null,
        routedDepartment: request.routedDepartment,
        resolutionNotes: request.resolutionNotes,
        createdAt: request.createdAt.toISOString(),
      })),
      currentUserId: actor.userId,
      reviewers,
      permissions,
    };
  });
}

export async function reviewSchoolServiceRequest(input: {
  requestId: string;
  assignedToUserId?: string | null;
  routedDepartment?: string | null;
  status?: $Enums.PortalRequestStatus;
  resolutionNotes?: string | null;
}) {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) throw new WorkspaceError("Sign in to review school requests.", 401, "UNAUTHENTICATED");
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY") throw new WorkspaceError(workspace.message, 403, workspace.status);
  const tenant = { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId };

  return withTenantTransaction(getPrismaClient(), tenant, async (tx) => {
    const requestedPermissions: string[] = [];
    if (input.assignedToUserId !== undefined) requestedPermissions.push("school.self_service_requests.assign");
    if (input.routedDepartment !== undefined) requestedPermissions.push("school.self_service_requests.route");
    if (input.status !== undefined || input.resolutionNotes !== undefined) requestedPermissions.push("school.self_service_requests.resolve");
    if (requestedPermissions.length === 0) throw new WorkspaceError("Choose an assignment, route, or status update.", 400, "NO_CHANGES");
    for (const permission of requestedPermissions) {
      const decision = await authorizeSchoolPermissionInTransaction(tx, { actor, permission });
      if (!decision.allowed) throw new WorkspaceError("You are not authorized to perform this request action.", 403, "FORBIDDEN");
    }

    const current = await tx.portalServiceRequest.findFirst({ where: { id: input.requestId, schoolId: tenant.schoolId } });
    if (!current) throw new WorkspaceError("School request not found.", 404, "REQUEST_NOT_FOUND");
    let assigneeName: string | null = null;
    if (input.assignedToUserId) {
      const membership = await tx.schoolMembership.findFirst({
        where: { schoolId: tenant.schoolId, userId: input.assignedToUserId, status: "ACTIVE", user: { status: "ACTIVE" } },
        select: { id: true, userId: true },
      });
      if (!membership) throw new WorkspaceError("Assignee must be an active member of this school.", 400, "INVALID_ASSIGNEE");
      const targetActor: VerifiedSchoolActor = { userId: membership.userId, schoolId: tenant.schoolId, membershipId: membership.id, branchMembershipId: null, twoFactorVerifiedAt: null };
      const targetDecision = await authorizeSchoolPermissionInTransaction(tx, { actor: targetActor, permission: "school.self_service_requests.view" });
      if (!targetDecision.allowed) throw new WorkspaceError("Assignee must have request review access.", 400, "ASSIGNEE_NOT_REVIEWER");
      const user = await tx.user.findUnique({ where: { id: membership.userId }, select: { displayName: true } });
      assigneeName = user?.displayName ?? null;
    }

    const allowedNext: Record<$Enums.PortalRequestStatus, $Enums.PortalRequestStatus[]> = {
      DRAFT: ["SUBMITTED", "CANCELLED"],
      SUBMITTED: ["UNDER_REVIEW", "ADDITIONAL_INFORMATION_REQUIRED", "APPROVED", "COMPLETED", "REJECTED", "CANCELLED"],
      UNDER_REVIEW: ["ADDITIONAL_INFORMATION_REQUIRED", "APPROVED", "COMPLETED", "REJECTED", "CANCELLED"],
      ADDITIONAL_INFORMATION_REQUIRED: ["UNDER_REVIEW", "APPROVED", "COMPLETED", "REJECTED", "CANCELLED"],
      APPROVED: ["COMPLETED", "CANCELLED"],
      REJECTED: [],
      COMPLETED: [],
      CANCELLED: [],
    };
    if (input.status && input.status !== current.status && !allowedNext[current.status].includes(input.status)) {
      throw new WorkspaceError("That request status change is not allowed.", 409, "INVALID_STATUS_TRANSITION");
    }
    if (["REJECTED", "COMPLETED", "CANCELLED"].includes(current.status) && (input.status !== undefined || input.resolutionNotes !== undefined)) {
      throw new WorkspaceError("This request is closed and can no longer be changed.", 409, "REQUEST_CLOSED");
    }
    if (input.status === "COMPLETED" && !input.resolutionNotes?.trim() && !current.resolutionNotes?.trim()) {
      throw new WorkspaceError("Add resolution notes before completing the request.", 400, "RESOLUTION_REQUIRED");
    }
    const now = new Date();
    const changed = await tx.portalServiceRequest.updateMany({
      where: { id: current.id, schoolId: tenant.schoolId, status: current.status, updatedAt: current.updatedAt },
      data: {
        ...(input.assignedToUserId !== undefined ? { assignedToUserId: input.assignedToUserId, assignedAt: input.assignedToUserId ? now : null } : {}),
        ...(input.routedDepartment !== undefined ? { routedDepartment: input.routedDepartment?.trim() || null } : {}),
        ...(input.status ? { status: input.status } : {}),
        ...(input.resolutionNotes !== undefined ? { resolutionNotes: input.resolutionNotes?.trim() || null } : {}),
        ...(input.status === "COMPLETED" || input.status === "REJECTED" ? { resolvedAt: now, completedAt: input.status === "COMPLETED" ? now : null } : {}),
      },
    });
    if (changed.count !== 1) throw new WorkspaceError("This request changed in another session. Reload and retry.", 409, "REQUEST_CHANGED");
    const updated = await tx.portalServiceRequest.findFirst({
      where: { id: current.id, schoolId: tenant.schoolId },
      select: { id: true, status: true, assignedToUserId: true, routedDepartment: true },
    });
    if (!updated) throw new WorkspaceError("School request not found.", 404, "REQUEST_NOT_FOUND");
    await writeAuditEvent(tx, tenant, {
      action: "PORTAL_SERVICE_REQUEST_REVIEWED",
      entityType: "PortalServiceRequest",
      entityId: current.id,
      metadata: { assigned: input.assignedToUserId !== undefined, routed: input.routedDepartment !== undefined, status: input.status ?? current.status },
    });
    if (current.userId !== actor.userId) {
      await tx.schoolNotification.create({
        data: {
          schoolId: tenant.schoolId,
          recipientUserId: current.userId,
          category: "support",
          severity: input.status === "COMPLETED" ? "SUCCESS" : "INFO",
          title: "Your support request was updated",
          body: `“${current.subject}” is now ${updated.status.replaceAll("_", " ").toLowerCase()}.`,
          actionHref: "/portal/account/requests",
          entityType: "PortalServiceRequest",
          entityId: current.id,
          dedupeKey: `portal-request:${current.id}:${now.getTime()}`,
        },
      });
    }
    if (input.assignedToUserId && input.assignedToUserId !== actor.userId) {
      await tx.schoolNotification.create({
        data: {
          schoolId: tenant.schoolId,
          recipientUserId: input.assignedToUserId,
          category: "support",
          severity: "INFO",
          title: "A portal support request was assigned to you",
          body: current.subject,
          actionHref: "/portal/staff/requests",
          entityType: "PortalServiceRequest",
          entityId: current.id,
          dedupeKey: `portal-request-assigned:${current.id}:${now.getTime()}`,
        },
      });
    }
    return { id: updated.id, status: updated.status, assignedToUserId: updated.assignedToUserId, assignedToName: assigneeName, routedDepartment: updated.routedDepartment };
  });
}

export async function getUserRequests() {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId)
    throw new WorkspaceError("Sign in to view your requests.", 401, "UNAUTHENTICATED");
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY")
    throw new WorkspaceError(workspace.message, 403, workspace.status);

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId },
    async (tx) => {
      const [profileRequests, serviceRequests] = await Promise.all([
        tx.profileCorrectionRequest.findMany({
          where: {
            schoolId: actor.schoolId!,
            userId: actor.userId,
            membershipId: actor.membershipId!,
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
        tx.portalServiceRequest.findMany({
          where: {
            schoolId: actor.schoolId!,
            userId: actor.userId,
            membershipId: actor.membershipId!,
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
      ]);
      const assigneeIds = [...new Set(serviceRequests.flatMap((request) => request.assignedToUserId ? [request.assignedToUserId] : []))];
      const assignees = assigneeIds.length
        ? await tx.user.findMany({ where: { id: { in: assigneeIds } }, select: { id: true, displayName: true } })
        : [];
      const assigneeNames = new Map(assignees.map((assignee) => [assignee.id, assignee.displayName]));

      return {
        profileRequests: profileRequests.map((r) => ({
          id: r.id,
          entityType: r.entityType,
          status: r.status,
          reason: r.reason,
          createdAt: r.createdAt.toISOString(),
        })),
        serviceRequests: serviceRequests.map((r) => ({
          id: r.id,
          category: r.requestCategory,
          subject: r.subject,
          description: r.description,
          status: r.status,
          priority: r.priority,
          assignedToName: r.assignedToUserId ? assigneeNames.get(r.assignedToUserId) ?? "Staff member" : null,
          routedDepartment: r.routedDepartment,
          resolutionNotes: r.resolutionNotes,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    },
  );
}
