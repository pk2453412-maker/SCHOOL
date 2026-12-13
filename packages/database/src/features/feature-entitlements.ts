import "server-only";
import type { Prisma } from "../../generated/client/client";
import type { TenantContext } from "../tenant/tenant-context";
import { assertCurrentTenantContext } from "../tenant/tenant-validation";

const activeEntitlementSubscriptionStatuses = new Set([
  "TRIALING",
  "PENDING_PAYMENT",
  "ACTIVE",
  "PAST_DUE",
  "GRACE_PERIOD",
]);

export async function getSchoolFeatureEntitlements(
  transaction: Prisma.TransactionClient,
  context: TenantContext,
) {
  await assertCurrentTenantContext(transaction, context);
  const [definitions, overrides, subscription] = await Promise.all([
    transaction.featureDefinition.findMany({
      orderBy: { key: "asc" },
      select: { id: true, key: true, name: true, defaultEnabled: true },
    }),
    transaction.schoolFeatureOverride.findMany({
      where: { schoolId: context.schoolId },
      select: { featureId: true, enabled: true },
    }),
    transaction.schoolSubscription.findFirst({
      where: { schoolId: context.schoolId },
      orderBy: { createdAt: "desc" },
      select: {
        status: true,
        planVersion: { select: { configuration: true } },
      },
    }),
  ]);
  const enabledByFeatureId = new Map(overrides.map((override) => [override.featureId, override.enabled]));
  const hasActiveSubscription = Boolean(
    subscription && activeEntitlementSubscriptionStatuses.has(subscription.status),
  );
  const rawConfig = subscription?.planVersion?.configuration as
    | { features?: unknown }
    | null
    | undefined;
  const planFeatures = new Set(
    hasActiveSubscription && Array.isArray(rawConfig?.features)
      ? rawConfig.features.filter((value): value is string => typeof value === "string")
      : [],
  );

  return definitions.map((definition) => {
    const override = enabledByFeatureId.get(definition.id);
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
