import "server-only";
import {effectivePlan,operationalFeatures,type SchoolPlan} from "./school-plan";
import type { Prisma } from "../../generated/client/client";
import type { TenantContext } from "../tenant/tenant-context";
import { assertCurrentTenantContext } from "../tenant/tenant-validation";

const activeEntitlementSubscriptionStatuses = new Set([
  "PENDING_PAYMENT",
  "ACTIVE",
  "PAST_DUE",
  "GRACE_PERIOD",
]);

export async function getSchoolFeatureEntitlements(
  transaction: Prisma.TransactionClient,
  context: TenantContext,
  resolved?: SchoolPlan | null,
) {
  await assertCurrentTenantContext(transaction, context);
  const definitions = await transaction.featureDefinition.findMany({
    orderBy: { key: "asc" },
    select: { id: true, key: true, name: true, defaultEnabled: true },
  });
  const plan =
    resolved === undefined ? await effectivePlan(transaction, context.schoolId) : resolved;
  if (plan) {
    const catalog = [
      ...definitions,
      ...Object.entries(operationalFeatures)
        .filter(([key]) => !definitions.some((d) => d.key === key))
        .map(([key, name]) => ({ key, name })),
    ];
    return catalog.map(({ key, name }) => ({
      key,
      name,
      enabled: plan.features.includes(key),
      source: "custom-plan",
    }));
  }
  const overrides = await transaction.schoolFeatureOverride.findMany({
    where: { schoolId: context.schoolId },
    select: { featureId: true, enabled: true },
  });
  const subscription = await transaction.schoolSubscription.findFirst({
    where: { schoolId: context.schoolId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      status: true,
      currentPeriodStart: true,
      trialEndsAt: true,
      planVersion: { select: { configuration: true } },
    },
  });
  const enabledByFeatureId = new Map(overrides.map((override) => [override.featureId, override.enabled]));
  const now = new Date();
  const hasActiveSubscription = subscription?.status === "TRIALING"
    ? subscription.currentPeriodStart <= now && !!subscription.trialEndsAt && subscription.trialEndsAt > now
    : !!subscription && activeEntitlementSubscriptionStatuses.has(subscription.status);
  const rawConfig = subscription?.planVersion?.configuration as
    | { features?: unknown }
    | null
    | undefined;
  const planFeatures = new Set(
    hasActiveSubscription && Array.isArray(rawConfig?.features)
      ? rawConfig.features.filter((value): value is string => typeof value === "string")
      : [],
  );

  const expiredTrial = !!subscription?.trialEndsAt && (subscription.status === "EXPIRED" || subscription.status === "TRIALING" && !hasActiveSubscription);
  return definitions.map((definition) => {
    const configuredOverride = enabledByFeatureId.get(definition.id);
    const override = expiredTrial && configuredOverride && !definition.defaultEnabled ? undefined : configuredOverride;
    const enabled =
      override !== undefined
        ? override
        : planFeatures.has(definition.key)
          ? true
          : definition.defaultEnabled;
    return {
      key: definition.key,
      name: definition.name,
      enabled,
      source: override !== undefined ? "override" : planFeatures.has(definition.key) ? "subscription" : "default",
    };
  });
}
