import "server-only";
import { effectivePlan } from "@arclivo/database/school-plan";
import { z } from "zod";
import type { Prisma } from "@arclivo/database/client";
import { getWebsiteComponentDefinition, getWebsiteTemplate } from "@arclivo/website-builder";

export interface WebsiteEntitlementSummary {
  planCode: string | null;
  subscriptionStatus: string | null;
  websiteBuilderEnabled: boolean;
  customDomainsEnabled: boolean;
  premiumComponentsEnabled: boolean;
  premiumTemplatesEnabled: boolean;
  customDomainsAllowed: number | null;
  maxWebsites: number | null;
  maxPages: number | null;
  maxGalleryAlbums: number | null;
  maxPublicForms: number | null;
  maxLanguages: number | null;
  canPublishWebsite: boolean;
  canSchedulePublication: boolean;
  canUseAdvancedSeo: boolean;
  canViewAnalytics: boolean;
  retainedReleaseCount: number;
  maxStorageBytes: string | null;
  usedWebsites: number;
  usedPages: number;
  usedStorageBytes: string;
  readOnlyDueToBilling: boolean;
}

const limitConfigSchema = z.object({
  features: z.array(z.string()).default([]),
  limits: z.record(z.string(), z.string().nullable()).default({}),
}).passthrough();

const activeSubscriptionStatuses = new Set([
  "TRIALING",
  "PENDING_PAYMENT",
  "ACTIVE",
  "PAST_DUE",
  "GRACE_PERIOD",
]);

function parseNullableIntLimit(value: string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (!/^\d+$/.test(value)) return null;
  const numeric = Number(value);
  return Number.isSafeInteger(numeric) ? numeric : null;
}

export async function getWebsiteEntitlementsInTransaction(
  tx: Prisma.TransactionClient,
  schoolId: string,
): Promise<WebsiteEntitlementSummary> {
  // Run transaction queries sequentially to avoid single-client `pg` query interleaving inside $transaction.
  const subscription = await tx.schoolSubscription.findFirst({
    where: { schoolId },
    orderBy: { createdAt: "desc" },
    include: {
      planVersion: {
        include: { plan: { select: { code: true } } },
      },
    },
  });
  const featureDefs =
    (await tx.featureDefinition.findMany({
      where: { key: { in: ["website-builder", "custom-domains", "premium-website-components"] } },
      select: { id: true, key: true, defaultEnabled: true },
    })) ?? [];
  const overrides =
    (await tx.schoolFeatureOverride.findMany({
      where: { schoolId },
      select: { featureId: true, enabled: true },
    })) ?? [];
  const websiteCount = await tx.website.count({ where: { schoolId } });
  const pageCount = await tx.websitePage.count({ where: { schoolId, status: { not: "ARCHIVED" } } });
  const storageAggregate = await tx.fileAsset.aggregate({
    where: { schoolId, lifecycleStatus: { in: ["UPLOADING", "ACTIVE"] } },
    _sum: { sizeBytes: true },
  });

  const now = new Date();
  const validTrial = subscription?.status === "TRIALING" && subscription.currentPeriodStart <= now &&
    !!subscription.trialEndsAt && subscription.trialEndsAt > now;
  const expiredTrial = !!subscription?.trialEndsAt && (subscription.status === "EXPIRED" || subscription.status === "TRIALING" && !validTrial);
  const overrideById = new Map(overrides.map((item) => [item.featureId, item.enabled]));
  const featureOverride = (key: string): boolean | undefined => {
    const def = featureDefs.find((d) => d.key === key);
    if (!def) return undefined;
    const override = overrideById.get(def.id);
    if (expiredTrial && override && !def.defaultEnabled) return undefined;
    return override ?? (def.defaultEnabled ? true : undefined);
  };

  const hasActiveSubscription = subscription?.status === "TRIALING" ? validTrial
    : Boolean(subscription && activeSubscriptionStatuses.has(subscription.status));

  const parsedConfig = subscription
    ? limitConfigSchema.safeParse(subscription.planVersion?.configuration)
    : null;
  const planFeatures = new Set(parsedConfig?.success ? parsedConfig.data.features : []);
  const limits = parsedConfig?.success ? parsedConfig.data.limits : {};

  const access = await effectivePlan(tx, schoolId);
  const builderOverride = access ? access.features.includes("website-builder") : featureOverride("website-builder");
  const customDomainsOverride = access ? access.features.includes("custom-domains") : featureOverride("custom-domains");
  const websiteBuilderEnabled =
    builderOverride === false
      ? false
      : builderOverride === true ||
        (hasActiveSubscription && (planFeatures.has("website-builder") || Boolean(limits.websites)));
  const customDomainsEnabled =
    customDomainsOverride === false
      ? false
      : customDomainsOverride === true ||
        (hasActiveSubscription && (planFeatures.has("custom-domains") || limits.customDomains !== undefined));

  const planCode = subscription?.planVersion?.plan?.code ?? null;
  const premiumOverride = access && featureDefs.some(f=>f.key==="premium-website-components")
    ? access.features.includes("premium-website-components") : featureOverride("premium-website-components");
  const maxPages = parseNullableIntLimit(limits.websitePages);
  const maxWebsites = parseNullableIntLimit(limits.websites);
  const maxGalleryAlbums = parseNullableIntLimit(limits.websiteGalleryAlbums);
  const maxPublicForms = parseNullableIntLimit(limits.websitePublicForms);
  const maxLanguages = parseNullableIntLimit(limits.websiteLanguages);
  const customDomainsAllowed = parseNullableIntLimit(limits.customDomains);
  const maxStorageBytes =
    typeof limits.storageBytes === "string" && /^\d+$/.test(limits.storageBytes)
      ? limits.storageBytes
      : null;

  const premiumComponentsEnabled =
    websiteBuilderEnabled && (!access || premiumOverride !== false) &&
    (premiumOverride === true ||
      planFeatures.has("premium-website-components") ||
      validTrial ||
      (maxPages !== null && maxPages >= 20) ||
      (planCode ? /PRO|ENTERPRISE/i.test(planCode) : false));

  const premiumTemplatesEnabled =
    websiteBuilderEnabled && (premiumOverride !== false);
  const canPublishWebsite = websiteBuilderEnabled;
  const canSchedulePublication =
    websiteBuilderEnabled && (premiumComponentsEnabled || planFeatures.has("scheduled-publishing") || validTrial);
  const canUseAdvancedSeo =
    websiteBuilderEnabled && (premiumComponentsEnabled || planFeatures.has("advanced-seo") || validTrial);
  const canViewAnalytics =
    websiteBuilderEnabled && (premiumComponentsEnabled || planFeatures.has("website-analytics") || validTrial);
  const defaultRetention = Number(process.env.WEBSITE_RELEASE_RETENTION_COUNT ?? "20");
  const retainedReleaseCount =
    parseNullableIntLimit(limits.websiteRetainedReleases) ??
    (Number.isInteger(defaultRetention) && defaultRetention >= 3 ? defaultRetention : 20);

  const usedStorageBytes = (storageAggregate._sum.sizeBytes ?? 0n).toString();

  return {
    planCode,
    subscriptionStatus: subscription?.status ?? null,
    websiteBuilderEnabled,
    customDomainsEnabled,
    premiumComponentsEnabled,
    premiumTemplatesEnabled,
    customDomainsAllowed,
    maxWebsites,
    maxPages,
    maxGalleryAlbums,
    maxPublicForms,
    maxLanguages,
    canPublishWebsite,
    canSchedulePublication,
    canUseAdvancedSeo,
    canViewAnalytics,
    retainedReleaseCount,
    maxStorageBytes,
    usedWebsites: websiteCount,
    usedPages: pageCount,
    usedStorageBytes,
    readOnlyDueToBilling: !hasActiveSubscription && builderOverride !== true,
  };
}

export async function assertWebsiteBuilderWriteEntitlement(
  tx: Prisma.TransactionClient,
  schoolId: string,
): Promise<WebsiteEntitlementSummary> {
  const summary = await getWebsiteEntitlementsInTransaction(tx, schoolId);
  if (!summary.websiteBuilderEnabled) {
    throw new Error("WEBSITE_ENTITLEMENT_UNAVAILABLE");
  }
  return summary;
}

export async function assertWebsitePageCreationQuota(
  tx: Prisma.TransactionClient,
  schoolId: string,
): Promise<WebsiteEntitlementSummary> {
  await tx.$executeRaw`
    SELECT pg_advisory_xact_lock(
      hashtext(${schoolId}),
      hashtext('websitePages')
    )
  `;
  const summary = await assertWebsiteBuilderWriteEntitlement(tx, schoolId);
  if (summary.maxPages !== null && summary.usedPages + 1 > summary.maxPages) {
    throw new Error("WEBSITE_PAGE_LIMIT_REACHED");
  }
  return summary;
}

export async function assertWebsiteStorageQuota(
  tx: Prisma.TransactionClient,
  schoolId: string,
  additionalBytes: bigint,
): Promise<WebsiteEntitlementSummary> {
  await tx.$executeRaw`
    SELECT pg_advisory_xact_lock(
      hashtext(${schoolId}),
      hashtext('storageBytes')
    )
  `;
  const summary = await assertWebsiteBuilderWriteEntitlement(tx, schoolId);
  if (summary.maxStorageBytes !== null) {
    const used = BigInt(summary.usedStorageBytes);
    const limit = BigInt(summary.maxStorageBytes);
    if (used + additionalBytes > limit) {
      throw new Error("WEBSITE_STORAGE_LIMIT_REACHED");
    }
  }
  return summary;
}

export function assertComponentKeysEntitled(
  entitlements: WebsiteEntitlementSummary,
  componentKeys: readonly string[],
): void {
  if (entitlements.premiumComponentsEnabled) return;
  for (const key of componentKeys) {
    const def = getWebsiteComponentDefinition(key);
    if (def?.isPremium) {
      throw new Error(`PREMIUM_COMPONENT_REQUIRED:${key}`);
    }
  }
}

export function assertTemplateEntitled(
  entitlements: WebsiteEntitlementSummary,
  templateKey: string,
): void {
  const template = getWebsiteTemplate(templateKey);
  if (template?.isPremium && !entitlements.premiumTemplatesEnabled) {
    throw new Error(`PREMIUM_TEMPLATE_REQUIRED:${templateKey}`);
  }
}
