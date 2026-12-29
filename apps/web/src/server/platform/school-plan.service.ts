import "server-only";
import { savePlanSelection } from "./save-plan-selection";
import { hasCompanyPermission } from "./company-access";
import {
  getSchoolStorageSummary,
  lockSchoolStorage,
  readStorageCapacity,
  storageTermsSchema,
} from "@/server/school/storage-quota";
import type { SchoolStorageSummary } from "@arclivo/portal-core";
import { applyPricing, loadPricing, pricingChange } from "./school-plan-billing";
import type { PricingPanel } from "@/features/platform/school-pricing";
import { loadRoleCatalog, validateRoleChanges, writeRoleChanges } from "./school-plan-roles";
import { responsibilityIssue, withPlanRoles } from "@/features/platform/school-plan";
import { z } from "zod";
import type { Prisma } from "@arclivo/database/client";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import {
  operationalFeatures,
  readSchoolPlan,
  selectionSchema,
  type Selection,
} from "@arclivo/database/school-plan";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { featureLabels, prune, validSelection } from "@/features/platform/school-plan";
import { invalidateDashboardCacheForSchool } from "@/server/dashboard/dashboard.service";
import { PlatformReportingError } from "./platform-reporting.service";
import { lockSchool, schoolControl } from "./school-control.service";
import { loadModules } from "./school-module-control.service";

const permission = "platform.schools.features.manage";
const change = z
  .object({
    schoolId: z.uuid(),
    version: z.number().int().nonnegative(),
    selection: selectionSchema,
    billing: pricingChange.optional(),
    storage: storageTermsSchema.optional(),
    confirm: z.literal(true),
    reason: z.string().trim().min(5).max(500),
  })
  .strict();
function fail(message: string): never {
  throw new PlatformReportingError(message, "INVALID_INPUT");
}

async function load(tx: Prisma.TransactionClient, schoolId: string) {
  const school = await tx.school.findUnique({
    where: { id: schoolId },
    select: { name: true, status: true },
  });
  if (!school) return fail("School not found.");
  const saved = await readSchoolPlan(tx, schoolId);
  const modules = await loadModules(tx, schoolId, true);
  const extras = Object.entries(operationalFeatures).filter(
    ([key]) => !modules.some((m) => m.key === key),
  );
  const features = [
    ...modules.map((m) => ({
      key: m.key,
      name: featureLabels[m.key] ?? m.name,
      eligible: m.defaultEnabled || m.inPlan,
    })),
    ...extras.map(([key, name]) => ({ key, name, eligible: true })),
  ];
  const now = new Date();
  const where: Prisma.SchoolRoleAssignmentWhereInput = {
    schoolId,
    status: "ACTIVE",
    startsAt: { lte: now },
    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
  };
  const { roles, staff, permissions, customRoleLimit, current } = await loadRoleCatalog(
    tx,
    schoolId,
    saved,
  );
  const memberships = await tx.schoolMembership.groupBy({
    by: ["membershipType"],
    where: { schoolId, status: "ACTIVE", user: { status: "ACTIVE" } },
    _count: { _all: true },
  });
  const counts = (key: string) =>
    memberships.find((m) => m.membershipType === key)?._count._all ?? 0;
  const teaching = await tx.schoolRoleAssignment.findMany({
    where: {
      ...where,
      role: {
        context: "SCHOOL",
        key: "TEACHER",
        isSystem: true,
        schoolId: null,
        isActive: true,
        archivedAt: null,
      },
      membership: {
        status: "ACTIVE",
        membershipType: "SCHOOL_EMPLOYEE",
        user: { status: "ACTIVE" },
      },
    },
    select: {
      id: true,
      branchId: true,
      membership: {
        select: {
          user: { select: { displayName: true } },
          branches: {
            where: { schoolId, isActive: true, branch: { isActive: true } },
            select: { branchId: true, branch: { select: { name: true } } },
          },
        },
      },
    },
  });
  const teachers = teaching
    .flatMap((t) =>
      t.membership.branches
        .filter((b) => !t.branchId || t.branchId === b.branchId)
        .map((b) => ({
          assignmentId: t.id,
          branchId: b.branchId,
          branch: b.branch.name,
          name: t.membership.user.displayName ?? "Teacher",
        })),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  const catalog = { features, roles, teachers, staff, permissions, customRoleLimit };
  const initial: Selection = saved
    ? {
        features: saved.features,
        roles: saved.roles,
        duties: saved.duties,
        ...(saved.roleLimits ? { roleLimits: saved.roleLimits } : {}),
        ...(saved.customRoles ? { customRoles: saved.customRoles } : {}),
        ...(saved.responsibilities ? { responsibilities: current } : {}),
      }
    : {
        features: [
          ...modules.filter((m) => m.configured.get(m.key)).map((m) => m.key),
          ...extras.map(([k]) => k),
        ],
        roles: roles.map((r) => r.key),
        duties: [],
      };
  return {
    schoolId,
    name: school.name,
    version: saved?.version ?? 0,
    initial,
    selection: prune(initial, withPlanRoles(catalog, initial)),
    catalog,
    counts: {
      staff: counts("SCHOOL_EMPLOYEE"),
      students: counts("STUDENT"),
      parents: counts("PARENT"),
    },
    editable: !["SUSPENDED", "INACTIVE", "ARCHIVED"].includes(school.status),
  };
}

export type BuilderData = Awaited<ReturnType<typeof load>> & {
  billing?: PricingPanel;
  storage?: { usage: SchoolStorageSummary; canManage: boolean };
};
export function getSchoolPlan(actor: VerifiedPlatformActor, id: string) {
  return schoolControl(actor, id, permission, async (tx, schoolId) => {
    const data = await load(tx, schoolId);
    const billing = await loadPricing(tx, schoolId, actor);
    const storage = billing
      ? {
          canManage: await hasCompanyPermission(tx, actor, "platform.subscriptions.manage"),
          usage: await getSchoolStorageSummary(tx, schoolId),
        }
      : undefined;
    return { ...data, billing, storage };
  });
}

export async function saveSchoolPlan(
  actor: VerifiedPlatformActor,
  schoolId: string,
  input: unknown,
) {
  const parsed = change.safeParse(input);
  if (!parsed.success || parsed.data.schoolId !== schoolId)
    return fail("Check the school, selected access, confirmation and reason.");
  const { selection, version, reason } = parsed.data;
  const result = await schoolControl(actor, schoolId, permission, async (tx, id, membershipId) => {
    await lockSchool(tx, id);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('school-plan:' || ${id}::uuid::text, 0))`;
    const storage = parsed.data.storage;
    if (
      storage &&
      (!(await hasCompanyPermission(tx, actor, "platform.subscriptions.view")) ||
        !(await hasCompanyPermission(tx, actor, "platform.subscriptions.manage")))
    ) {
      throw new PlatformReportingError(
        "Subscription management access is required to edit storage.",
        "FORBIDDEN",
      );
    }
    if (storage || parsed.data.billing) await lockSchoolStorage(tx, id);
    const before = storage ? await readStorageCapacity(tx, id) : undefined;
    if (
      storage?.bonusUntil &&
      before &&
      storage.bonusUntil < before.today &&
      (storage.bonusUntil !== before.terms.bonusUntil || storage.bonusGiB !== before.terms.bonusGiB)
    )
      return fail("Choose a current or future bonus end date.");
    if (parsed.data.billing) {
      if (((await readSchoolPlan(tx, id))?.version ?? 0) !== version)
        return fail("This plan changed in another session. Reload to review the latest version.");
      await applyPricing(tx, id, actor, parsed.data.billing, reason);
    }
    const current = await load(tx, id);
    if (!current.editable) return fail("Restore school access before changing its plan.");
    if (current.version !== version)
      return fail("This plan changed in another session. Reload to review the latest version.");
    validateRoleChanges(current.initial, selection, current.catalog);
    const catalog = withPlanRoles(current.catalog, selection);
    const issue = responsibilityIssue(selection, catalog);
    if (issue) return fail(issue);
    if (!validSelection(selection, catalog))
      return fail(
        "A feature, role or teacher assignment is unavailable. Reload and review your selections.",
      );
    const saved = await savePlanSelection(tx, id, version, selection, storage);
    if (!saved) return fail("Plan changed. Reload before saving.");
    try {
      await writeRoleChanges(tx, id, membershipId, current.initial, selection, reason);
    } catch (error) {
      // A revoked assignment keeps its ID for history. A replay must roll back
      // the entire plan, including any pending subscription changes.
      if (error instanceof Error && "code" in error && error.code === "P2002") {
        return fail(
          "A role or assignment already exists. Reload and select the responsibility again.",
        );
      }
      throw error;
    }
    await tx.authorizationVersion.upsert({
      where: { schoolId: id },
      create: { context: "SCHOOL", scopeKey: id, schoolId: id, version: 2 },
      update: { version: { increment: 1 } },
    });
    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: membershipId },
      {
        action: "school.access_plan.saved",
        entityId: id,
        entityType: "School",
        metadata: {
          reason,
          version: saved.version,
          ...(storage && before
            ? {
                previousStorage: JSON.stringify(before.terms),
                newStorage: JSON.stringify(storage),
              }
            : {}),
          features: selection.features.length,
          roles: selection.roles.length,
          duties: selection.duties.length,
          customRoles: selection.customRoles?.length ?? 0,
          responsibilities: selection.responsibilities?.length ?? 0,
          roleLimits: Object.keys(selection.roleLimits ?? {}).length,
        },
      },
    );
    return {
      ...saved,
      ...(parsed.data.billing ? { billing: await loadPricing(tx, id, actor) } : {}),
      ...(storage || parsed.data.billing ? { usage: await getSchoolStorageSummary(tx, id) } : {}),
    };
  });
  await invalidateDashboardCacheForSchool(schoolId).catch(() => 0);
  return result;
}
