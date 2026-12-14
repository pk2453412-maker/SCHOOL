import { createHash } from "node:crypto";
import { APPLICATION_FEATURE_CATALOG, type ApplicationFeatureKey } from "../types/white-label";

export interface EntitlementLike {
  key: string;
  enabled: boolean;
}

export function computeConfigurationSnapshotHash(snapshot: Record<string, unknown>): string {
  const orderedKeys = Object.keys(snapshot).sort();
  const normalized: Record<string, unknown> = {};
  for (const key of orderedKeys) {
    normalized[key] = snapshot[key];
  }
  return createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
}

export function filterAllowedAppFeaturesByEntitlements(
  requestedFeatures: readonly ApplicationFeatureKey[],
  entitlements: readonly EntitlementLike[],
): {
  allowed: ApplicationFeatureKey[];
  blocked: Array<{ featureKey: ApplicationFeatureKey; entitlementKey: string }>;
} {
  if (entitlements.length === 0) {
    return { allowed: [...new Set(requestedFeatures)], blocked: [] };
  }
  const entitlementMap = new Map(entitlements.map((item) => [item.key, item.enabled]));
  const catalogByKey = new Map(APPLICATION_FEATURE_CATALOG.map((item) => [item.key, item]));

  const allowed: ApplicationFeatureKey[] = [];
  const blocked: Array<{ featureKey: ApplicationFeatureKey; entitlementKey: string }> = [];

  for (const featureKey of new Set(requestedFeatures)) {
    const spec = catalogByKey.get(featureKey);
    const reqKey = spec?.entitlementKey ?? null;
    if (reqKey && entitlementMap.has(reqKey) && entitlementMap.get(reqKey) === false) {
      blocked.push({ featureKey, entitlementKey: reqKey });
    } else {
      allowed.push(featureKey);
    }
  }
  return { allowed, blocked };
}

export function assertSchoolHasWhiteLabelEntitlement(entitlements: readonly EntitlementLike[]): void {
  if (entitlements.length === 0) return;
  const mobileEntitlement = entitlements.find((item) => item.key === "mobile-app");
  if (mobileEntitlement && !mobileEntitlement.enabled) {
    throw Object.assign(
      new Error("School subscription does not include the White-Label Mobile Application entitlement."),
      { status: 403 },
    );
  }
}
