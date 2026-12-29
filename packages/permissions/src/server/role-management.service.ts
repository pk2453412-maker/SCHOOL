import "server-only";
import { planRoleFilter, roleAtCapacity } from "@arclivo/database/school-plan";
import { randomUUID } from "node:crypto";
import { writeAuditEvent } from "@arclivo/database/audit";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import type { Prisma } from "@arclivo/database/client";
import {
  authorizeSchoolPermissionInTransaction,
  canDelegatePermissionInTransaction,
  type VerifiedSchoolActor,
} from "./authorization.service";
import { getPermissionDefinition } from "../registry/permission-registry";
import {
  customRoleInputSchema,
  roleAssignmentInputSchema,
  revokeRoleAssignmentInputSchema,
  type CustomRoleInput,
} from "../validations/role.validation";
import type { AuthorizationScope } from "../types/authorization";

export class RoleManagementError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409,
  ) {
    super(message);
    this.name = "RoleManagementError";
  }
}

function assertTenantActor(actor: VerifiedSchoolActor): asserts actor is VerifiedSchoolActor & {
  schoolId: string;
  membershipId: string;
} {
  if (!actor.schoolId || !actor.membershipId) {
    throw new RoleManagementError("An active school session is required.", 403);
  }
}

function tenantContext(actor: VerifiedSchoolActor & { schoolId: string; membershipId: string }, requestId: string) {
  return {
    schoolId: actor.schoolId,
    actorId: actor.userId,
    actorMembershipId: actor.membershipId,
    requestId,
  };
}

async function lockAuthorization(transaction: Prisma.TransactionClient, schoolId: string): Promise<void> {
  await transaction.$queryRaw`SELECT "id" FROM "schools" WHERE "id" = ${schoolId}::uuid FOR UPDATE`;
}

async function requireSchoolPermission(
  transaction: Prisma.TransactionClient,
  actor: VerifiedSchoolActor,
  permission: string,
): Promise<void> {
  const decision = await authorizeSchoolPermissionInTransaction(transaction, { actor, permission });
  if (!decision.allowed || decision.scope !== "SCHOOL") {
    throw new RoleManagementError("You are not authorized to manage school-wide access.", 403);
  }
}

async function assertCanDelegateGrants(
  transaction: Prisma.TransactionClient,
  actor: VerifiedSchoolActor,
  grants: CustomRoleInput["grants"],
): Promise<void> {
  for (const grant of grants) {
    const definition = getPermissionDefinition(grant.permissionKey);
    if (!definition || definition.status !== "IMPLEMENTED" || !definition.delegable) {
      throw new RoleManagementError("One or more selected permissions cannot currently be delegated.", 403);
    }
    for (const scope of grant.scopes) {
      if (scope === "CLASS" || scope === "SUBJECT" || scope === "ASSIGNED" || scope === "OWN" || scope === "LINKED") {
        throw new RoleManagementError("The selected resource scope is not yet supported.", 400);
      }
      const delegated = await canDelegatePermissionInTransaction(transaction, {
        actor,
        permission: grant.permissionKey,
        scope: scope as AuthorizationScope,
      });
      if (!delegated) throw new RoleManagementError("You cannot delegate one or more selected permissions.", 403);
    }
  }
}

async function saveRolePermissions(
  transaction: Prisma.TransactionClient,
  roleId: string,
  grants: CustomRoleInput["grants"],
): Promise<void> {
  const permissions = await transaction.permission.findMany({
    where: { key: { in: grants.map(({ permissionKey }) => permissionKey) }, status: "IMPLEMENTED" },
    select: { id: true, key: true },
  });
  const permissionIdByKey = new Map(permissions.map(({ id, key }) => [key, id]));
  if (permissionIdByKey.size !== grants.length) {
    throw new RoleManagementError("One or more selected permissions are unavailable.", 400);
  }
  await transaction.rolePermission.deleteMany({ where: { roleId } });
  await transaction.rolePermission.createMany({
    data: grants.map((grant) => ({
      roleId,
      permissionId: permissionIdByKey.get(grant.permissionKey)!,
      allowedScopes: grant.scopes,
    })),
  });
}

async function resolveRoleGrants(
  transaction: Prisma.TransactionClient,
  schoolId: string,
  input: CustomRoleInput,
): Promise<CustomRoleInput["grants"]> {
  if (!input.cloneRoleId) {
    if (input.grants.length === 0) {
      throw new RoleManagementError("A role template or at least one permission is required.", 400);
    }
    return input.grants;
  }
  const template = await transaction.role.findFirst({
    where: {
      ...(await planRoleFilter(transaction, schoolId)),
      id: input.cloneRoleId,
      context: "SCHOOL",
      isActive: true,
      archivedAt: null,
      OR: [{ schoolId: null, isSystem: true }, { schoolId, isCustom: true }],
    },
    select: {
      permissions: {
        where: { permission: { is: { status: "IMPLEMENTED" } } },
        select: { permission: { select: { key: true } }, allowedScopes: true },
      },
    },
  });
  if (!template) throw new RoleManagementError("The role template is unavailable.", 404);
  if (input.grants.length > 0) return input.grants;
  return template.permissions.map(({ permission, allowedScopes }) => ({
    permissionKey: permission.key,
    scopes: allowedScopes as CustomRoleInput["grants"][number]["scopes"],
  }));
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

export async function listSchoolRoles(actor: VerifiedSchoolActor) {
  assertTenantActor(actor);
  const requestId = randomUUID();
  return withTenantTransaction(
    getPrismaClient(),
    tenantContext(actor, requestId),
    async (transaction) => {
      await requireSchoolPermission(transaction, actor, "roles.view");
      const roles = await transaction.role.findMany({
        where: {
          ...(await planRoleFilter(transaction, actor.schoolId)),
          context: "SCHOOL",
          OR: [{ schoolId: null }, { schoolId: actor.schoolId }],
          isActive: true,
          archivedAt: null,
        },
        orderBy: [{ isCustom: "asc" }, { displayName: "asc" }],
        select: {
          id: true,
          key: true,
          displayName: true,
          description: true,
          isSystem: true,
          isCustom: true,
          isProtected: true,
          requiresTwoFactor: true,
          permissions: { select: { permission: { select: { key: true, status: true } }, allowedScopes: true } },
          _count: {
            select: {
              schoolAssignments: {
                where: {
                  schoolId: actor.schoolId,
                  status: "ACTIVE",
                  OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
                },
              },
            },
          },
        },
      });
      return roles.map((role) => ({
        ...role,
        activeAssignmentCount: role._count.schoolAssignments,
        _count: undefined,
      }));
    },
  );
}

export async function createCustomSchoolRole(actor: VerifiedSchoolActor, input: unknown) {
  assertTenantActor(actor);
  const parsed = customRoleInputSchema.safeParse(input);
  if (!parsed.success) throw new RoleManagementError("Role data is invalid.", 400);
  const requestId = randomUUID();
  const roleId = randomUUID();
  return withTenantTransaction(
    getPrismaClient(),
    tenantContext(actor, requestId),
    async (transaction) => {
      await lockAuthorization(transaction, actor.schoolId);
      await requireSchoolPermission(transaction, actor, "roles.create");
      await requireSchoolPermission(transaction, actor, "roles.manage_permissions");
      const grants = await resolveRoleGrants(transaction, actor.schoolId, parsed.data);
      if (grants.length === 0) {
        throw new RoleManagementError("The selected role template has no currently implemented permissions.", 400);
      }
      await assertCanDelegateGrants(transaction, actor, grants);
      const created = await transaction.role.create({
        data: {
          id: roleId,
          key: `custom_${roleId.replaceAll("-", "")}`,
          displayName: parsed.data.displayName,
          description: parsed.data.description,
          context: "SCHOOL",
          schoolId: actor.schoolId,
          isCustom: true,
          isSystem: false,
          isProtected: false,
        },
        select: { id: true, key: true, displayName: true, description: true },
      });
      await saveRolePermissions(transaction, roleId, grants);
      await bumpAuthorizationVersion(transaction, actor.schoolId);
      await writeAuditEvent(transaction, tenantContext(actor, requestId), {
        action: "authorization.role.created",
        entityType: "role",
        entityId: roleId,
        metadata: { permissionCount: grants.length },
      });
      return created;
    },
  );
}

export async function updateCustomSchoolRole(actor: VerifiedSchoolActor, roleId: string, input: unknown) {
  assertTenantActor(actor);
  const parsed = customRoleInputSchema.safeParse(input);
  if (!parsed.success) throw new RoleManagementError("Role data is invalid.", 400);
  if (parsed.data.cloneRoleId) {
    throw new RoleManagementError("Choose explicit permissions when updating a custom role.", 400);
  }
  if (parsed.data.grants.length === 0) {
    throw new RoleManagementError("A custom role must keep at least one permission.", 400);
  }
  const requestId = randomUUID();
  return withTenantTransaction(
    getPrismaClient(),
    tenantContext(actor, requestId),
    async (transaction) => {
      await lockAuthorization(transaction, actor.schoolId);
      await requireSchoolPermission(transaction, actor, "roles.update");
      await requireSchoolPermission(transaction, actor, "roles.manage_permissions");
      const existing = await transaction.role.findFirst({
        where: { id: roleId, context: "SCHOOL", schoolId: actor.schoolId, isCustom: true, isProtected: false, isActive: true, NOT: { key: { startsWith: "plan_" } } },
        select: { id: true },
      });
      if (!existing) throw new RoleManagementError("Role not found.", 404);
      const actorAssignment = await transaction.schoolRoleAssignment.findFirst({
        where: {
          schoolId: actor.schoolId,
          membershipId: actor.membershipId,
          roleId,
          status: "ACTIVE",
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        select: { id: true },
      });
      if (actorAssignment) throw new RoleManagementError("You cannot modify a role assigned to your own membership.", 403);
      await assertCanDelegateGrants(transaction, actor, parsed.data.grants);
      await transaction.role.update({
        where: { id: roleId },
        data: { displayName: parsed.data.displayName, description: parsed.data.description },
      });
      await saveRolePermissions(transaction, roleId, parsed.data.grants);
      await bumpAuthorizationVersion(transaction, actor.schoolId);
      await writeAuditEvent(transaction, tenantContext(actor, requestId), {
        action: "authorization.role.updated",
        entityType: "role",
        entityId: roleId,
        metadata: { permissionCount: parsed.data.grants.length },
      });
      return { id: roleId, displayName: parsed.data.displayName };
    },
  );
}

export async function archiveCustomSchoolRole(actor: VerifiedSchoolActor, roleId: string) {
  assertTenantActor(actor);
  const requestId = randomUUID();
  return withTenantTransaction(
    getPrismaClient(),
    tenantContext(actor, requestId),
    async (transaction) => {
      await lockAuthorization(transaction, actor.schoolId);
      await requireSchoolPermission(transaction, actor, "roles.archive");
      const existing = await transaction.role.findFirst({
        where: { id: roleId, context: "SCHOOL", schoolId: actor.schoolId, isCustom: true, isProtected: false, isActive: true, NOT: { key: { startsWith: "plan_" } } },
        select: { id: true },
      });
      if (!existing) throw new RoleManagementError("Role not found.", 404);
      const activeAssignments = await transaction.schoolRoleAssignment.count({
        where: {
          schoolId: actor.schoolId,
          roleId,
          status: "ACTIVE",
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      });
      if (activeAssignments > 0) {
        throw new RoleManagementError("Revoke active assignments before archiving this role.", 409);
      }
      const actorAssignment = await transaction.schoolRoleAssignment.findFirst({
        where: { schoolId: actor.schoolId, membershipId: actor.membershipId, roleId, status: "ACTIVE" },
        select: { id: true },
      });
      if (actorAssignment) throw new RoleManagementError("You cannot archive a role assigned to your own membership.", 403);
      await transaction.role.update({
        where: { id: roleId },
        data: { isActive: false, archivedAt: new Date() },
      });
      await bumpAuthorizationVersion(transaction, actor.schoolId);
      await writeAuditEvent(transaction, tenantContext(actor, requestId), {
        action: "authorization.role.archived",
        entityType: "role",
        entityId: roleId,
      });
      return { id: roleId, archived: true };
    },
  );
}

export async function assignSchoolRole(actor: VerifiedSchoolActor, input: unknown) {
  assertTenantActor(actor);
  const parsed = roleAssignmentInputSchema.safeParse(input);
  if (!parsed.success) throw new RoleManagementError("Role assignment data is invalid.", 400);
  if (parsed.data.membershipId === actor.membershipId) {
    throw new RoleManagementError("You cannot assign roles to your own membership.", 403);
  }
  const requestId = randomUUID();
  return withTenantTransaction(
    getPrismaClient(),
    tenantContext(actor, requestId),
    async (transaction) => {
      await lockAuthorization(transaction, actor.schoolId);
      await requireSchoolPermission(transaction, actor, "roles.assign");
      const [target, role] = await Promise.all([
        transaction.schoolMembership.findFirst({
          where: { id: parsed.data.membershipId, schoolId: actor.schoolId, status: "ACTIVE", user: { is: { status: "ACTIVE" } } },
          select: { id: true, membershipType: true, user: { select: { id: true, twoFactorMethods: { where: { isEnabled: true }, select: { id: true }, take: 1 } } } },
        }),
        transaction.role.findFirst({
          where: {
            ...(await planRoleFilter(transaction, actor.schoolId)),
            id: parsed.data.roleId,
            context: "SCHOOL",
            isActive: true,
            archivedAt: null,
            OR: [{ schoolId: null, isSystem: true }, { schoolId: actor.schoolId, isCustom: true }],
          },
          select: {
            id: true,
            key: true,
            isCustom: true,
            requiresTwoFactor: true,
            permissions: {
              select: { allowedScopes: true, permission: { select: { key: true, status: true } } },
            },
          },
        }),
      ]);
      if (!target || !role) throw new RoleManagementError("The membership or role is unavailable.", 404);
      if (role.isCustom && target.membershipType !== "SCHOOL_EMPLOYEE") {
        throw new RoleManagementError("Custom school roles can only be assigned to employee memberships.", 400);
      }
      if (role.requiresTwoFactor && target.user.twoFactorMethods.length === 0) {
        throw new RoleManagementError("The target membership must enroll in two-factor authentication first.", 409);
      }
      if (target.membershipType === "STUDENT" && role.key !== "STUDENT") {
        throw new RoleManagementError("The role is not eligible for this membership type.", 400);
      }
      if (target.membershipType === "PARENT" && role.key !== "PARENT") {
        throw new RoleManagementError("The role is not eligible for this membership type.", 400);
      }
      if (role.key === "STUDENT" && target.membershipType !== "STUDENT") {
        throw new RoleManagementError("The role is not eligible for this membership type.", 400);
      }
      if (role.key === "PARENT" && target.membershipType !== "PARENT") {
        throw new RoleManagementError("The role is not eligible for this membership type.", 400);
      }
      if (role.key === "SCHOOL_OWNER" && target.membershipType !== "SCHOOL_OWNER") {
        throw new RoleManagementError("The role is not eligible for this membership type.", 400);
      }
      if (target.membershipType === "SCHOOL_OWNER" && role.key !== "SCHOOL_OWNER") {
        throw new RoleManagementError("The role is not eligible for this membership type.", 400);
      }
      if (
        ["TEACHER", "CLASS_TEACHER", "PRINCIPAL", "VICE_PRINCIPAL", "ACADEMIC_COORDINATOR", "EXAMINATION_CONTROLLER", "ACCOUNTANT", "HR_MANAGER", "RECEPTIONIST", "ADMISSION_MANAGER", "LIBRARIAN", "TRANSPORT_MANAGER", "HOSTEL_WARDEN", "WEBSITE_MANAGER"].includes(role.key) &&
        target.membershipType !== "SCHOOL_EMPLOYEE"
      ) {
        throw new RoleManagementError("The role is not eligible for this membership type.", 400);
      }
      const roleGrants = role.permissions.map(({ permission, allowedScopes }) => ({
        permissionKey: permission.key,
        scopes: allowedScopes as AuthorizationScope[],
        status: permission.status,
      }));
      if (roleGrants.some(({ status }) => status !== "IMPLEMENTED")) {
        throw new RoleManagementError("This role contains permissions not yet implemented.", 409);
      }
      if (parsed.data.branchId && !roleGrants.some(({ scopes }) => scopes.includes("BRANCH"))) {
        throw new RoleManagementError("This role has no branch-scoped permissions to assign.", 400);
      }
      for (const grant of roleGrants) {
        for (const scope of grant.scopes) {
          if (parsed.data.branchId && scope === "SCHOOL") continue;
          if (!parsed.data.branchId && scope === "BRANCH" && !grant.scopes.includes("SCHOOL")) {
            throw new RoleManagementError("This role requires an explicit branch assignment.", 400);
          }
          if (scope === "CLASS" || scope === "SUBJECT" || scope === "ASSIGNED" || scope === "OWN" || scope === "LINKED") {
            throw new RoleManagementError("The role requires a resource scope that is not yet supported.", 409);
          }
          const delegationScope =
            !parsed.data.branchId && scope === "BRANCH" ? "SCHOOL" : scope;
          const delegated = await canDelegatePermissionInTransaction(transaction, {
            actor,
            permission: grant.permissionKey,
            scope: delegationScope,
            branchId: parsed.data.branchId,
          });
          if (!delegated) throw new RoleManagementError("You cannot delegate one or more permissions in this role.", 403);
        }
      }
      if (parsed.data.branchId) {
        const [branch, targetBranchMembership] = await Promise.all([
          transaction.branch.findFirst({
            where: { id: parsed.data.branchId, schoolId: actor.schoolId, isActive: true },
            select: { id: true },
          }),
          transaction.branchMembership.findFirst({
            where: {
              membershipId: target.id,
              schoolId: actor.schoolId,
              branchId: parsed.data.branchId,
              isActive: true,
            },
            select: { id: true },
          }),
        ]);
        if (!branch) throw new RoleManagementError("The branch is unavailable.", 404);
        if (!targetBranchMembership) {
          throw new RoleManagementError("The target membership is not active in this branch.", 400);
        }
      }
      if (parsed.data.expiresAt && new Date(parsed.data.expiresAt) <= new Date()) {
        throw new RoleManagementError("Role assignment expiration must be in the future.", 400);
      }
      const now = new Date();
      const expiredAssignments = await transaction.schoolRoleAssignment.findMany({
        where: {
          schoolId: actor.schoolId,
          membershipId: target.id,
          roleId: role.id,
          branchId: parsed.data.branchId ?? null,
          status: "ACTIVE",
          expiresAt: { lte: now },
        },
        select: { id: true },
      });
      for (const expired of expiredAssignments) {
        await transaction.schoolRoleAssignment.update({
          where: { id: expired.id },
          data: { status: "EXPIRED" },
        });
        await transaction.roleAssignmentHistory.create({
          data: {
            schoolAssignmentId: expired.id,
            schoolId: actor.schoolId,
            action: "EXPIRED",
            actorSchoolMembershipId: actor.membershipId,
            reason: "Expired assignment was closed before a replacement.",
            changes: {},
            requestId,
          },
        });
      }
      const duplicateAssignment = await transaction.schoolRoleAssignment.findFirst({
        where: {
          schoolId: actor.schoolId,
          membershipId: target.id,
          roleId: role.id,
          branchId: parsed.data.branchId ?? null,
          status: "ACTIVE",
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: { id: true },
      });
      if (duplicateAssignment) {
        throw new RoleManagementError("This role is already assigned with the same scope.", 409);
      }
      if (await roleAtCapacity(transaction, actor.schoolId, role.isCustom ? role.id : role.key, target.id)) {
        throw new RoleManagementError("This role has reached its user limit. Remove an assignment or request a higher limit.", 409);
      }
      const assignmentId = randomUUID();
      const assignment = await transaction.schoolRoleAssignment.create({
        data: {
          id: assignmentId,
          schoolId: actor.schoolId,
          membershipId: target.id,
          roleId: role.id,
          branchId: parsed.data.branchId,
          assignedByMembershipId: actor.membershipId,
          reason: parsed.data.reason,
          expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
        },
        select: { id: true, roleId: true, membershipId: true, branchId: true, expiresAt: true },
      });
      await transaction.roleAssignmentHistory.create({
        data: {
          schoolAssignmentId: assignment.id,
          schoolId: actor.schoolId,
          action: "ASSIGNED",
          actorSchoolMembershipId: actor.membershipId,
          reason: parsed.data.reason,
          changes: { roleKey: role.key, branchId: parsed.data.branchId ?? null },
          requestId,
        },
      });
      await bumpAuthorizationVersion(transaction, actor.schoolId);
      await writeAuditEvent(transaction, tenantContext(actor, requestId), {
        action: "authorization.role.assigned",
        entityType: "school_role_assignment",
        entityId: assignmentId,
        metadata: { roleKey: role.key },
      });
      return assignment;
    },
  );
}

export async function listRoleAssignmentOptions(actor: VerifiedSchoolActor) {
  assertTenantActor(actor);
  const requestId = randomUUID();
  return withTenantTransaction(
    getPrismaClient(),
    tenantContext(actor, requestId),
    async (transaction) => {
      const assignmentDecision = await authorizeSchoolPermissionInTransaction(transaction, {
        actor,
        permission: "roles.assign",
      });
      const usersDecision = await authorizeSchoolPermissionInTransaction(transaction, {
        actor,
        permission: "users.view",
      });
      if (
        !assignmentDecision.allowed ||
        assignmentDecision.scope !== "SCHOOL" ||
        !usersDecision.allowed ||
        usersDecision.scope !== "SCHOOL"
      ) {
        throw new RoleManagementError("You are not authorized to review school-wide role assignment targets.", 403);
      }
      const [memberships, branches, roles] = await Promise.all([
        transaction.schoolMembership.findMany({
          where: {
            schoolId: actor.schoolId,
            status: "ACTIVE",
            id: { not: actor.membershipId },
            user: { is: { status: "ACTIVE" } },
          },
          orderBy: [{ user: { displayName: "asc" } }],
          select: {
            id: true,
            membershipType: true,
            user: { select: { displayName: true } },
          },
        }),
        transaction.branch.findMany({
          where: { schoolId: actor.schoolId, isActive: true },
          orderBy: { name: "asc" },
          select: { id: true, code: true, name: true },
        }),
        transaction.role.findMany({
          where: {
            ...(await planRoleFilter(transaction, actor.schoolId)),
            context: "SCHOOL",
            isActive: true,
            archivedAt: null,
            OR: [{ schoolId: null }, { schoolId: actor.schoolId }],
          },
          orderBy: { displayName: "asc" },
          select: {
            id: true,
            key: true,
            displayName: true,
            requiresTwoFactor: true,
            permissions: {
              select: {
                allowedScopes: true,
                permission: { select: { key: true, status: true } },
              },
            },
          },
        }),
      ]);
      const assignableRoles: Array<{
        id: string;
        key: string;
        displayName: string;
        requiresTwoFactor: boolean;
        branchRequired: boolean;
        allowedBranchIds: string[];
      }> = [];
      for (const role of roles) {
        if (role.permissions.length === 0) continue;
        let assignable = true;
        let branchRequired = false;
        let allowedBranchIds = new Set(branches.map(({ id }) => id));
        for (const grant of role.permissions) {
          const definition = getPermissionDefinition(grant.permission.key);
          if (
            !definition ||
            definition.status !== "IMPLEMENTED" ||
            grant.permission.status !== "IMPLEMENTED" ||
            !definition.delegable ||
            !grant.allowedScopes.some((scope) => scope === "SCHOOL" || scope === "BRANCH")
          ) {
            assignable = false;
            break;
          }
          const canDelegateSchoolWide = await canDelegatePermissionInTransaction(transaction, {
            actor,
            permission: grant.permission.key,
            scope: "SCHOOL",
          });
          const hasSchoolScope = grant.allowedScopes.includes("SCHOOL");
          if (hasSchoolScope && canDelegateSchoolWide) continue;
          if (!grant.allowedScopes.includes("BRANCH")) {
            assignable = false;
            break;
          }
          branchRequired = true;
          if (canDelegateSchoolWide) continue;
          const grantBranchIds = new Set<string>();
          for (const branch of branches) {
            if (await canDelegatePermissionInTransaction(transaction, {
              actor,
              permission: grant.permission.key,
              scope: "BRANCH",
              branchId: branch.id,
            })) {
              grantBranchIds.add(branch.id);
            }
          }
          allowedBranchIds = new Set([...allowedBranchIds].filter((id) => grantBranchIds.has(id)));
          if (allowedBranchIds.size === 0) {
            assignable = false;
            break;
          }
        }
        if (assignable) {
          assignableRoles.push({
            id: role.id,
            key: role.key,
            displayName: role.displayName,
            requiresTwoFactor: role.requiresTwoFactor,
            branchRequired,
            allowedBranchIds: [...allowedBranchIds],
          });
        }
      }
      return { memberships, branches, roles: assignableRoles };
    },
  );
}

export async function listSchoolRoleAssignments(actor: VerifiedSchoolActor) {
  assertTenantActor(actor);
  const requestId = randomUUID();
  return withTenantTransaction(
    getPrismaClient(),
    tenantContext(actor, requestId),
    async (transaction) => {
      await requireSchoolPermission(transaction, actor, "roles.view");
      const usersDecision = await authorizeSchoolPermissionInTransaction(transaction, {
        actor,
        permission: "users.view",
      });
      if (!usersDecision.allowed || usersDecision.scope !== "SCHOOL") {
        throw new RoleManagementError("You are not authorized to review school-wide role assignments.", 403);
      }
      const assignments = await transaction.schoolRoleAssignment.findMany({
        where: {
          schoolId: actor.schoolId,
          status: "ACTIVE",
          startsAt: { lte: new Date() },
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          membership: { is: { status: "ACTIVE", user: { is: { status: "ACTIVE" } } } },
        },
        orderBy: [{ createdAt: "desc" }],
        select: {
          id: true,
          startsAt: true,
          expiresAt: true,
          role: { select: { id: true, displayName: true, key: true } },
          membership: {
            select: {
              id: true,
              membershipType: true,
              user: { select: { displayName: true } },
            },
          },
          branch: { select: { id: true, name: true, code: true } },
        },
      });
      return assignments;
    },
  );
}

export async function revokeSchoolRoleAssignment(actor: VerifiedSchoolActor, assignmentId: string, input: unknown) {
  assertTenantActor(actor);
  const parsed = revokeRoleAssignmentInputSchema.safeParse(input);
  if (!parsed.success) throw new RoleManagementError("Revocation data is invalid.", 400);
  const requestId = randomUUID();
  return withTenantTransaction(
    getPrismaClient(),
    tenantContext(actor, requestId),
    async (transaction) => {
      await lockAuthorization(transaction, actor.schoolId);
      await requireSchoolPermission(transaction, actor, "roles.revoke");
      const assignment = await transaction.schoolRoleAssignment.findFirst({
        where: { id: assignmentId, schoolId: actor.schoolId, status: "ACTIVE" },
        select: {
          id: true,
          membershipId: true,
          branchId: true,
          role: {
            select: {
              key: true,
              permissions: { select: { allowedScopes: true, permission: { select: { key: true, status: true } } } },
            },
          },
        },
      });
      if (!assignment) throw new RoleManagementError("Role assignment not found.", 404);
      if (assignment.membershipId === actor.membershipId) {
        throw new RoleManagementError("You cannot revoke a role from your own membership.", 403);
      }
      for (const grant of assignment.role.permissions) {
        const definition = getPermissionDefinition(grant.permission.key);
        if (!definition || grant.permission.status !== "IMPLEMENTED" || definition.status !== "IMPLEMENTED") {
          throw new RoleManagementError("The role includes permissions that cannot currently be delegated.", 403);
        }
        const scopes = grant.allowedScopes.filter((scope) =>
          assignment.branchId ? scope === "BRANCH" : scope === "SCHOOL" || scope === "BRANCH",
        );
        for (const scope of scopes) {
          if (scope !== "SCHOOL" && scope !== "BRANCH") {
            throw new RoleManagementError("The role uses a resource scope that cannot currently be delegated.", 403);
          }
          const canDelegate = await canDelegatePermissionInTransaction(transaction, {
            actor,
            permission: grant.permission.key,
            scope,
            branchId: assignment.branchId ?? undefined,
          });
          if (!canDelegate) throw new RoleManagementError("You cannot revoke one or more permissions in this role.", 403);
        }
      }
      const revokedAt = new Date();
      await transaction.schoolRoleAssignment.update({
        where: { id: assignment.id },
        data: {
          status: "REVOKED",
          revokedAt,
          revokedByMembershipId: actor.membershipId,
          revocationReason: parsed.data.reason,
        },
      });
      await transaction.roleAssignmentHistory.create({
        data: {
          schoolAssignmentId: assignment.id,
          schoolId: actor.schoolId,
          action: "REVOKED",
          actorSchoolMembershipId: actor.membershipId,
          reason: parsed.data.reason,
          changes: { roleKey: assignment.role.key },
          requestId,
        },
      });
      await bumpAuthorizationVersion(transaction, actor.schoolId);
      await writeAuditEvent(transaction, tenantContext(actor, requestId), {
        action: "authorization.role.revoked",
        entityType: "school_role_assignment",
        entityId: assignment.id,
        metadata: { roleKey: assignment.role.key },
      });
      return { id: assignment.id, revoked: true };
    },
  );
}
