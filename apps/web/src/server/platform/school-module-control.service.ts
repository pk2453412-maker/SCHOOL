import "server-only";
import { readSchoolPlan, effectivePlan, subscriptionEligible } from "@arclivo/database/school-plan";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { planVersionConfigurationSchema } from "@arclivo/billing";
import type { Prisma } from "@arclivo/database/client";
import { z } from "zod";
import { invalidateDashboardCacheForSchool } from "@/server/dashboard/dashboard.service";
import { lockSchool, schoolControl } from "./school-control.service";
import { getSchoolSubscription } from "./school-control-operations.service";
import { PlatformReportingError } from "./platform-reporting.service";

const dependencies: Record<string, readonly string[]> = { "custom-domains": ["website-builder"] };
const ineligible = new Set(["SUSPENDED", "ARCHIVED", "INACTIVE"]);
const operation = z.object({
  key: z.string().trim().min(1).max(80), mode: z.enum(["enable", "disable", "reset"]), reason: z.string().trim().min(5).max(500),
  confirm: z.literal(true),
}).strict();

export async function loadModules(tx: Prisma.TransactionClient, id: string, includePending = false) {
  const [school, definitions, overrides, subscription] = await Promise.all([
    tx.school.findUnique({ where: { id }, select: { status: true } }),
    tx.featureDefinition.findMany({ orderBy: { name: "asc" } }),
    tx.schoolFeatureOverride.findMany({ where: { schoolId: id } }),
    getSchoolSubscription(tx, id),
  ]);
  const parsed = planVersionConfigurationSchema.safeParse(subscription?.planVersion.configuration);
  const now = new Date();
  const hasEntitlement = subscriptionEligible(subscription, now);
  // A pending sale can be configured before payment. Runtime access still requires entitlement.
  const configurable = hasEntitlement || (includePending && subscription?.status === "PENDING_PAYMENT");
  const included = new Set(configurable && parsed.success ? parsed.data.features : []);
  const overrideById = new Map(overrides.map((row) => [row.featureId, row]));
  const expiredTrial = !!subscription?.trialEndsAt && (subscription.status === "EXPIRED" || subscription.status === "TRIALING" && !hasEntitlement);
  const configured = new Map(definitions.map((row) => {
    const override = overrideById.get(row.id)?.enabled;
    return [row.key, expiredTrial && override && !row.defaultEnabled ? false : override ?? (included.has(row.key) || row.defaultEnabled)] as const;
  }));
  return definitions.map((row) => {
    const override = overrideById.get(row.id);
    const prerequisites = dependencies[row.key] ?? [];
    const enabled = (configured.get(row.key) ?? false) && prerequisites.every((key) => configured.get(key)) &&
      ["ACTIVE", "TRIAL"].includes(school?.status ?? "");
    return { id: row.id, key: row.key, name: row.name, description: row.description,
      inPlan: included.has(row.key), defaultEnabled: row.defaultEnabled, override: override?.enabled ?? null,
      updatedAt: override?.updatedAt, changedBy: override?.changedBy, enabled, prerequisites, configured };
  });
}

export function getSchoolControlModules(actor: VerifiedPlatformActor, schoolId: string) {
  return schoolControl(actor, schoolId, "platform.schools.view", async (tx, id) => {
    const plan = await effectivePlan(tx, id);
    const school = plan ? await tx.school.findUnique({ where: { id }, select: { status: true } }) : null;
    return (await loadModules(tx, id)).map((row) => ({
      ...row,
      configured: undefined,
      customPlan: !!plan,
      enabled: plan ? ["ACTIVE","TRIAL"].includes(school?.status ?? "") && plan.features.includes(row.key) : row.enabled,
    }));
  });
}

export async function setSchoolControlModule(actor: VerifiedPlatformActor, schoolId: string, input: unknown) {
  const parsed = operation.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError("Select a module action and confirm the reason.", "INVALID_INPUT");
  const { key, mode, reason } = parsed.data;
  const result = await schoolControl(actor, schoolId, "platform.schools.features.manage", async (tx, id, membershipId) => {
    const school = await lockSchool(tx, id);
    if (ineligible.has(school.status)) throw new PlatformReportingError("This school is unavailable for module changes.", "INVALID_INPUT");
    if (await readSchoolPlan(tx, id)) throw new PlatformReportingError("Use Custom plan to change this school’s modules.", "INVALID_INPUT");
    const modules = await loadModules(tx, id);
    const schoolModule = modules.find((item) => item.key === key);
    if (!schoolModule) throw new PlatformReportingError("The selected feature is unavailable.", "INVALID_INPUT");
    const enables = mode === "enable" || mode === "reset" && (schoolModule.inPlan || schoolModule.defaultEnabled);
    if (enables && !schoolModule.inPlan && !schoolModule.defaultEnabled) {
      throw new PlatformReportingError("Add this feature through an eligible school subscription before enabling it.", "INVALID_INPUT");
    }
    const missing = schoolModule.prerequisites.filter((item) => !schoolModule.configured.get(item));
    if (enables && missing.length) throw new PlatformReportingError("Enable the required modules first: " + missing.join(", "), "INVALID_INPUT");
    const dependants = modules.filter((item) => item.prerequisites.includes(key) && item.configured.get(item.key));
    if (!enables && dependants.length) throw new PlatformReportingError("Disable the dependent modules first: " + dependants.map((item) => item.name).join(", "), "INVALID_INPUT");
    if (mode === "reset") {
      await tx.schoolFeatureOverride.deleteMany({ where: { schoolId: id, featureId: schoolModule.id } });
    } else {
      await tx.schoolFeatureOverride.upsert({ where: { schoolId_featureId: { schoolId: id, featureId: schoolModule.id } },
        create: { schoolId: id, featureId: schoolModule.id, enabled: enables, reason, changedBy: actor.userId },
        update: { enabled: enables, reason, changedBy: actor.userId } });
    }
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: "school.module." + mode, entityType: "School", entityId: id,
      metadata: { key, reason, previousOverride: schoolModule.override === null ? "plan default" : String(schoolModule.override) },
    });
    return { updated: true };
  });
  await invalidateDashboardCacheForSchool(schoolId).catch(() => 0);
  return result;
}
