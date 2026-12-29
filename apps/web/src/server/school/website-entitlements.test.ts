import { describe, expect, it, vi } from "vitest";
import { getWebsiteEntitlementsInTransaction } from "@/server/school/website-entitlements";

describe("website entitlements", () => {
  it("supports an active local trial whose plan version has no commercial plan row", async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValueOnce([]).mockResolvedValue([{ matches: true, reserved: "5", terms: { baseGiB: 4, bonusGiB: 0, bonusUntil: null } }]),
      schoolSubscription: {
        findFirst: vi.fn().mockResolvedValue({
          status: "TRIALING",
          currentPeriodStart: new Date(Date.now() - 60_000),
          trialEndsAt: new Date(Date.now() + 86_400_000),
          planVersion: {
            configuration: {
              features: ["website-builder"],
              limits: { websites: "1", websitePages: "20" },
            },
            plan: null,
          },
        }),
      },
      featureDefinition: { findMany: vi.fn().mockResolvedValue([]) },
      schoolFeatureOverride: { findMany: vi.fn().mockResolvedValue([]) },
      website: { count: vi.fn().mockResolvedValue(1) },
      websitePage: { count: vi.fn().mockResolvedValue(20) },
      fileAsset: { aggregate: vi.fn().mockResolvedValue({ _sum: { sizeBytes: 0n } }) },
    };

    const entitlements = await getWebsiteEntitlementsInTransaction(
      tx as never,
      "1e48b4a8-63b9-405a-a76b-d14ab857fdc9",
    );

    expect(entitlements).toMatchObject({
      planCode: null,
      subscriptionStatus: "TRIALING",
      websiteBuilderEnabled: true,
      premiumTemplatesEnabled: true,
      maxPages: 20,
      maxStorageBytes: "4294967296",
      usedStorageBytes: "5",
      usedPages: 20,
      readOnlyDueToBilling: false,
    });
  });
});
