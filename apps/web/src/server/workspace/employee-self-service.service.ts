import "server-only";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import type { VerifiedSchoolActor } from "@arclivo/permissions/server";
import { z } from "zod";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  resolveSchoolWorkspaceContext,
  WorkspaceError,
  type SchoolWorkspaceContext,
} from "./workspace.service";

const taskStatusInputSchema = z.object({ status: z.enum(["IN_PROGRESS", "COMPLETED"]) }).strict();

function assertTaskBranch(branchId: string | null, context: SchoolWorkspaceContext) {
  const allowedBranchIds =
    context.branchScopeMode === "SINGLE_BRANCH" && context.branchId
      ? [context.branchId]
      : context.authorizedBranchIds;
  if (branchId && !context.hasSchoolWideAccess && !allowedBranchIds.includes(branchId)) {
    throw new WorkspaceError(
      "This task is outside your authorized branch scope.",
      404,
      "TASK_NOT_FOUND",
    );
  }
}

async function resolveEmployeeScope() {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) {
    throw new WorkspaceError("Sign in to access employee self-service.", 401, "UNAUTHENTICATED");
  }
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY") {
    throw new WorkspaceError(workspace.message, 403, workspace.status);
  }
  return { actor, workspace };
}

async function findActiveEmployee(tx: Prisma.TransactionClient, actor: VerifiedSchoolActor) {
  const link = await tx.employeeAccountLink.findFirst({
    where: {
      schoolId: actor.schoolId!,
      userId: actor.userId,
      membershipId: actor.membershipId!,
      status: "ACTIVE",
    },
    select: { employeeId: true },
  });
  if (!link) {
    throw new WorkspaceError(
      "No active employee identity is linked to this membership.",
      403,
      "EMPLOYEE_LINK_REQUIRED",
    );
  }
  const employee = await tx.employee.findFirst({
    where: { schoolId: actor.schoolId!, id: link.employeeId, status: "ACTIVE" },
    select: { id: true },
  });
  if (!employee) {
    throw new WorkspaceError(
      "The linked employee record is no longer active.",
      403,
      "EMPLOYEE_INACTIVE",
    );
  }
  return employee;
}

function visibleTaskBranchFilter(context: SchoolWorkspaceContext) {
  if (context.hasSchoolWideAccess) return {};
  const branchIds =
    context.branchScopeMode === "SINGLE_BRANCH" && context.branchId
      ? [context.branchId]
      : context.authorizedBranchIds;
  return {
    OR: [{ branchId: null }, ...(branchIds.length ? [{ branchId: { in: branchIds } }] : [])],
  };
}

export async function listOwnEmployeeTasks() {
  const { actor, workspace } = await resolveEmployeeScope();
  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId!, actorId: actor.userId, actorMembershipId: actor.membershipId! },
    async (tx) => {
      const employee = await findActiveEmployee(tx, actor);
      const rows = await tx.automationTask.findMany({
        where: {
          schoolId: actor.schoolId!,
          assignedEmployeeId: employee.id,
          ...visibleTaskBranchFilter(workspace.context),
        },
        orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
        take: 100,
        select: {
          id: true,
          title: true,
          description: true,
          priority: true,
          status: true,
          dueAt: true,
          completedAt: true,
          createdAt: true,
        },
      });
      return {
        tasks: rows.map((task) => ({
          ...task,
          dueAt: task.dueAt?.toISOString() ?? null,
          completedAt: task.completedAt?.toISOString() ?? null,
          createdAt: task.createdAt.toISOString(),
        })),
      };
    },
  );
}

export async function updateOwnEmployeeTask(taskId: string, rawInput: unknown) {
  const parsedId = z.string().uuid().safeParse(taskId);
  const input = taskStatusInputSchema.parse(rawInput);
  if (!parsedId.success) {
    throw new WorkspaceError("Task was not found.", 404, "TASK_NOT_FOUND");
  }
  const { actor, workspace } = await resolveEmployeeScope();
  const tenantContext = {
    schoolId: actor.schoolId!,
    actorId: actor.userId,
    actorMembershipId: actor.membershipId!,
  };

  return withTenantTransaction(getPrismaClient(), tenantContext, async (tx) => {
    const employee = await findActiveEmployee(tx, actor);
    const task = await tx.automationTask.findFirst({
      where: {
        id: parsedId.data,
        schoolId: actor.schoolId!,
        assignedEmployeeId: employee.id,
      },
    });
    if (!task) {
      throw new WorkspaceError("Task was not found.", 404, "TASK_NOT_FOUND");
    }
    assertTaskBranch(task.branchId, workspace.context);

    if (task.status === input.status) {
      return {
        id: task.id,
        status: task.status,
        completedAt: task.completedAt?.toISOString() ?? null,
      };
    }
    if (task.status === "COMPLETED" || task.status === "CANCELLED") {
      throw new WorkspaceError("Closed tasks cannot be changed.", 409, "TASK_CLOSED");
    }
    if (!["OPEN", "IN_PROGRESS"].includes(task.status)) {
      throw new WorkspaceError(
        "This task status cannot be changed here.",
        409,
        "TASK_TRANSITION_UNAVAILABLE",
      );
    }

    const completedAt = input.status === "COMPLETED" ? new Date() : null;
    const changed = await tx.automationTask.updateMany({
      where: {
        id: task.id,
        schoolId: actor.schoolId!,
        assignedEmployeeId: employee.id,
        status: task.status,
      },
      data: { status: input.status, completedAt },
    });
    if (changed.count !== 1) {
      const current = await tx.automationTask.findFirst({
        where: { id: task.id, schoolId: actor.schoolId!, assignedEmployeeId: employee.id },
        select: { id: true, status: true, completedAt: true },
      });
      if (current?.status === input.status) {
        return {
          id: current.id,
          status: current.status,
          completedAt: current.completedAt?.toISOString() ?? null,
        };
      }
      throw new WorkspaceError(
        "The task changed in another session. Refresh and try again.",
        409,
        "TASK_CHANGED",
      );
    }

    const updated = await tx.automationTask.findFirstOrThrow({
      where: { id: task.id, schoolId: actor.schoolId! },
      select: { id: true, status: true, completedAt: true },
    });
    await writeAuditEvent(tx, tenantContext, {
      action: input.status === "COMPLETED" ? "EMPLOYEE_TASK_COMPLETED" : "EMPLOYEE_TASK_STARTED",
      entityType: "AutomationTask",
      entityId: updated.id,
      metadata: { status: updated.status },
    });
    return {
      id: updated.id,
      status: updated.status,
      completedAt: updated.completedAt?.toISOString() ?? null,
    };
  });
}

export async function listOwnEmployeeAssets() {
  const { actor, workspace } = await resolveEmployeeScope();
  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId!, actorId: actor.userId, actorMembershipId: actor.membershipId! },
    async (tx) => {
      const employee = await findActiveEmployee(tx, actor);
      const assignments = await tx.assetAssignment.findMany({
        where: {
          schoolId: actor.schoolId!,
          employeeId: employee.id,
          ...visibleTaskBranchFilter(workspace.context),
        },
        orderBy: [{ assignedAt: "desc" }],
        take: 100,
        select: {
          id: true,
          assetId: true,
          assignedAt: true,
          returnedAt: true,
          status: true,
          location: true,
        },
      });
      const assets = assignments.length
        ? await tx.schoolAsset.findMany({
            where: {
              schoolId: actor.schoolId!,
              id: { in: assignments.map((assignment) => assignment.assetId) },
            },
            select: { id: true, assetCode: true, name: true, serialNumber: true, condition: true },
          })
        : [];
      const byId = new Map(assets.map((asset) => [asset.id, asset]));
      return {
        assignments: assignments.flatMap((assignment) => {
          const asset = byId.get(assignment.assetId);
          if (!asset) return [];
          return [
            {
              id: assignment.id,
              asset,
              assignedAt: assignment.assignedAt.toISOString(),
              returnedAt: assignment.returnedAt?.toISOString() ?? null,
              status: assignment.status,
              location: assignment.location,
            },
          ];
        }),
      };
    },
  );
}
