import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@arclivo/database/client";
import {
  subscriptionEligible,
  type Selection,
  type Responsibility,
} from "@arclivo/database/school-plan";
import { permissionRegistry } from "@arclivo/permissions";
import type { Catalog, RoleOption, StaffBranch } from "@/features/platform/school-plan";
import { PlatformReportingError } from "./platform-reporting.service";
import { getSchoolSubscription } from "./school-control-operations.service";

type Tx = Prisma.TransactionClient;
const reject = (message: string): never => {
  throw new PlatformReportingError(message, "INVALID_INPUT");
};
const modules: Record<string, string> = {
  hr: "hr",
  visitors: "front-office",
  assets: "assets",
  procurement: "procurement",
};
// Leadership and portal identities have separate provisioning and ownership checks.
const branchRoles = new Set([
  "ACADEMIC_COORDINATOR",
  "TEACHER",
  "CLASS_TEACHER",
  "EXAMINATION_CONTROLLER",
  "LIBRARIAN",
  "ACCOUNTANT",
  "HR_MANAGER",
  "RECEPTIONIST",
  "ADMISSION_MANAGER",
  "FRONT_OFFICE_STAFF",
  "WEBSITE_MANAGER",
  "TRANSPORT_MANAGER",
  "TRANSPORT_DRIVER",
  "BUS_ATTENDANT",
  "HOSTEL_WARDEN",
  "INVENTORY_MANAGER",
  "INVENTORY_CLERK",
  "PROCUREMENT_MANAGER",
  "ASSET_MANAGER",
]);
export async function loadRoleCatalog(tx: Tx, schoolId: string, saved: Selection | null) {
  const templates = await tx.role.findMany({
    where: {
      context: "SCHOOL",
      isActive: true,
      archivedAt: null,
      OR: [
        { schoolId: null, isSystem: true },
        { schoolId, isCustom: true },
      ],
    },
    select: {
      key: true,
      id: true,
      isSystem: true,
      displayName: true,
      requiresTwoFactor: true,
      permissions: {
        where: { allowedScopes: { has: "BRANCH" }, permission: { status: "IMPLEMENTED" } },
        take: 1,
        select: { id: true },
      },
    },
    orderBy: { displayName: "asc" },
  });
  if (!templates.some((t) => t.key === "SCHOOL_OWNER" && t.isSystem))
    reject("The school owner template is unavailable.");
  const known = new Set(
    (await tx.permission.findMany({ where: { status: "IMPLEMENTED" }, select: { key: true } })).map(
      (p) => p.key,
    ),
  );
  const permissions = permissionRegistry.flatMap((p) => {
    const feature = p.featureKey ?? modules[p.module];
    return feature &&
      p.contexts.includes("SCHOOL") &&
      p.status === "IMPLEMENTED" &&
      p.delegable &&
      p.allowedScopes.includes("BRANCH") &&
      known.has(p.key)
      ? [{ key: p.key, name: p.displayName, feature }]
      : [];
  });
  const people = await tx.schoolMembership.findMany({
    where: {
      schoolId,
      membershipType: "SCHOOL_EMPLOYEE",
      status: "ACTIVE",
      user: { status: "ACTIVE" },
    },
    select: {
      id: true,
      schoolUsername: true,
      user: {
        select: {
          displayName: true,
          twoFactorMethods: { where: { isEnabled: true }, take: 1, select: { id: true } },
        },
      },
      branches: {
        where: { schoolId, isActive: true, branch: { isActive: true } },
        select: { branchId: true, branch: { select: { name: true } } },
      },
    },
  });
  const managed = new Map((saved?.responsibilities ?? []).map((a) => [a.id, a]));
  const activeLinks = new Set<string>();
  const existing = new Map<string, StaffBranch["existing"]>();
  const byId = new Map(templates.map((t) => [t.id, t.isSystem ? t.key : t.id]));
  // Reserve a seat for a scheduled or invited assignment until it expires or is revoked.
  const assigned = await tx.schoolRoleAssignment.findMany({
    where: {
      schoolId,
      status: "ACTIVE",
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
    select: {
      id: true,
      roleId: true,
      membershipId: true,
      branchId: true,
      assignedByPlatformMembershipId: true,
    },
  });
  const seats = new Map<string, Set<string>>(),
    fixed = new Map<string, Set<string>>();
  const add = (map: Map<string, Set<string>>, role: string, id: string) => {
    const members = map.get(role) ?? new Set<string>();
    members.add(id);
    map.set(role, members);
  };
  for (const a of assigned) {
    const key = byId.get(a.roleId);
    if (!key) continue;
    add(seats, key, a.membershipId);
    const link = managed.get(a.id);
    if (
      link &&
      a.assignedByPlatformMembershipId &&
      link.role === key &&
      link.branchId === a.branchId &&
      link.membershipId === a.membershipId
    ) {
      activeLinks.add(link.id);
      continue;
    }
    add(fixed, key, a.membershipId);
    const list = existing.get(a.membershipId) ?? [];
    list.push({ role: key, branchId: a.branchId });
    existing.set(a.membershipId, list);
  }
  const names = new Map<string, number>();
  for (const m of people) {
    const name = m.user.displayName ?? "Staff member";
    names.set(name, (names.get(name) ?? 0) + 1);
  }
  function staffName(m: (typeof people)[number]) {
    const name = m.user.displayName ?? "Staff member";
    return (names.get(name) ?? 0) > 1
      ? name + " · " + (m.schoolUsername ?? m.id.slice(0, 8))
      : name;
  }
  const staff: StaffBranch[] = people
    .flatMap((m) =>
      m.branches.map((b) => ({
        membershipId: m.id,
        branchId: b.branchId,
        name: staffName(m),
        branch: b.branch.name,
        hasTwoFactor: m.user.twoFactorMethods.length > 0,
        existing: existing.get(m.id) ?? [],
      })),
    )
    .sort((a, b) => a.name.localeCompare(b.name) || a.branch.localeCompare(b.branch));
  const roles: RoleOption[] = templates.map((t) => {
    const key = byId.get(t.id)!;
    return {
      key,
      name: t.displayName,
      accounts: seats.get(key)?.size ?? 0,
      fixedSeats: fixed.get(key)?.size ?? 0,
      custom: !t.isSystem,
      managed: !t.isSystem && t.key.startsWith("plan_"),
      requiresTwoFactor: t.requiresTwoFactor,
      assignable: t.permissions.length > 0 && (!t.isSystem || branchRoles.has(t.key)),
    };
  });
  const subscription = await getSchoolSubscription(tx, schoolId);
  const configuration = subscription?.planVersion.configuration as {
    limits?: { customRoles?: string | null };
  } | null;
  const max = configuration?.limits?.customRoles;
  const customRoleLimit =
    (subscriptionEligible(subscription) || subscription?.status === "PENDING_PAYMENT") &&
    max != null &&
    /^\d+$/.test(max)
      ? Number(max)
      : null;
  const current = (saved?.responsibilities ?? []).filter((a) => activeLinks.has(a.id));
  return { roles, staff, permissions, customRoleLimit, current };
}

export function validateRoleChanges(before: Selection, next: Selection, catalog: Catalog) {
  const existing = before.customRoles ?? [];
  const ids = new Set<string>(),
    names = new Set(
      catalog.roles.filter((r) => !r.managed).map((r) => r.name.trim().toLowerCase()),
    );
  for (const role of next.customRoles ?? []) {
    const old = existing.find((r) => r.id === role.id);
    if (
      ids.has(role.id) ||
      (!old && catalog.roles.some((r) => r.key === role.id)) ||
      names.has(role.name.toLowerCase())
    )
      reject("Custom role names and identifiers must be unique.");
    ids.add(role.id);
    names.add(role.name.toLowerCase());
    if (old && JSON.stringify(old) === JSON.stringify(role)) continue;
    if (!next.roles.includes(role.id))
      reject("Enable a custom role before creating or editing it.");
    for (const key of role.permissions) {
      const permission = catalog.permissions?.find((p) => p.key === key);
      if (!permission || !next.features.includes(permission.feature))
        reject("Choose available branch permissions from the school's enabled features.");
      const view = key.split(".").slice(0, -1).join(".") + ".view";
      if (catalog.permissions?.some((p) => p.key === view) && !role.permissions.includes(view))
        reject("Include view access for the selected actions.");
    }
  }
  if (existing.some((r) => !ids.has(r.id)))
    reject("Disable a custom role to preserve its assignment history.");
  const oldLinks = new Map(before.responsibilities?.map((a) => [a.id, a]));
  for (const a of next.responsibilities ?? []) {
    const old = oldLinks.get(a.id);
    if (
      old &&
      (old.membershipId !== a.membershipId || old.branchId !== a.branchId || old.role !== a.role)
    )
      reject("Remove the old responsibility before assigning another.");
  }
}

export async function writeRoleChanges(
  tx: Tx,
  schoolId: string,
  actorId: string,
  before: Selection,
  next: Selection,
  reason: string,
) {
  for (const role of next.customRoles ?? []) {
    const old = before.customRoles?.find((r) => r.id === role.id);
    if (old && JSON.stringify(old) === JSON.stringify(role)) continue;
    const key = "plan_" + role.id.replaceAll("-", "");
    if (old) {
      const result = await tx.role.updateMany({
        where: { id: role.id, schoolId, key, isCustom: true, isActive: true },
        data: { displayName: role.name },
      });
      if (!result.count) reject("The custom role changed. Reload the plan.");
      await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
    } else {
      await tx.role.create({
        data: {
          id: role.id,
          schoolId,
          context: "SCHOOL",
          isCustom: true,
          isSystem: false,
          key,
          displayName: role.name,
          description: "Branch permissions managed in Custom plan.",
        },
      });
    }
    const actions = await tx.permission.findMany({
      where: { key: { in: role.permissions }, status: "IMPLEMENTED" },
      select: { id: true },
    });
    if (actions.length !== role.permissions.length)
      reject("Some permissions are no longer available.");
    await tx.rolePermission.createMany({
      data: actions.map((p) => ({
        id: randomUUID(),
        roleId: role.id,
        permissionId: p.id,
        allowedScopes: ["BRANCH"],
      })),
    });
  }
  const history = async (a: Responsibility, action: string) => {
    const changes = JSON.stringify({ source: "school-plan", role: a.role, branchId: a.branchId });
    await tx.$executeRaw`INSERT INTO role_assignment_history
    (id,school_assignment_id,school_id,action,actor_platform_membership_id,reason,changes)
    VALUES (gen_random_uuid(),${a.id}::uuid,${schoolId}::uuid,${action},${actorId}::uuid,${reason},${changes}::jsonb)`;
  };
  const oldIds = new Set(before.responsibilities?.map((a) => a.id)),
    newIds = new Set(next.responsibilities?.map((a) => a.id));
  for (const a of before.responsibilities ?? []) {
    if (newIds.has(a.id)) continue;
    const changed = await tx.schoolRoleAssignment.updateMany({
      where: {
        schoolId,
        id: a.id,
        status: "ACTIVE",
        membershipId: a.membershipId,
        branchId: a.branchId,
        assignedByPlatformMembershipId: { not: null },
      },
      data: { status: "REVOKED", revokedAt: new Date(), revocationReason: reason },
    });
    if (changed.count) await history(a, "REVOKED");
  }
  const additions = next.responsibilities?.filter((a) => !oldIds.has(a.id)) ?? [];
  if (!additions.length) return;
  const templates = await tx.role.findMany({
    where: {
      context: "SCHOOL",
      isActive: true,
      archivedAt: null,
      OR: [
        { schoolId: null, isSystem: true },
        { schoolId, isCustom: true },
      ],
    },
    select: { key: true, id: true, isSystem: true },
  });
  for (const a of additions) {
    const roleId = templates.find((t) => (t.isSystem ? t.key : t.id) === a.role)?.id;
    if (!roleId) return reject("Selected role is unavailable.");
    await tx.schoolRoleAssignment.updateMany({
      where: {
        schoolId,
        membershipId: a.membershipId,
        branchId: a.branchId,
        roleId,
        status: "ACTIVE",
        expiresAt: { lte: new Date() },
      },
      data: { status: "EXPIRED" },
    });
    await tx.schoolRoleAssignment.create({
      data: {
        id: a.id,
        roleId,
        schoolId,
        membershipId: a.membershipId,
        branchId: a.branchId,
        assignedByPlatformMembershipId: actorId,
        reason,
      },
    });
    await tx.roleAssignmentScope.create({
      data: {
        id: randomUUID(),
        schoolId,
        assignmentId: a.id,
        branchId: a.branchId,
        scope: "BRANCH",
      },
    });
    await history(a, "ASSIGNED");
  }
}
