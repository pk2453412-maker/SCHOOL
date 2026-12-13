import { describe, expect, it } from "vitest";
import {
  buildDemoSchoolSnapshot,
  buildPublicWebsiteMediaUrl,
  buildWebsitePageSeoMetadata,
  collectSnapshotMediaAssetIds,
  isValidPreviewTokenFormat,
  resolveWebsiteMediaAsset,
  websiteTemplateRegistry,
  type WebsiteMediaMap,
} from "../src";

describe("website multi-tenant isolation, media privacy, preview & SEO metadata", () => {
  it("prevents cross-school or unapproved media references from resolving publicly", () => {
    const schoolAId = "11111111-1111-4111-8111-111111111101";
    const approvedAssetId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";
    const unapprovedAssetId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2";
    const foreignSchoolAssetId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3";

    const schoolAMedia: WebsiteMediaMap = {
      [approvedAssetId]: {
        assetId: approvedAssetId,
        url: buildPublicWebsiteMediaUrl(schoolAId, approvedAssetId, "medium"),
        alt: "Approved Campus Hall",
        approvedForPublic: true,
        variants: {
          hero: buildPublicWebsiteMediaUrl(schoolAId, approvedAssetId, "hero"),
        },
      },
      [unapprovedAssetId]: {
        assetId: unapprovedAssetId,
        url: buildPublicWebsiteMediaUrl(schoolAId, unapprovedAssetId, "medium"),
        alt: "Private Student Record",
        approvedForPublic: false,
      },
    };

    expect(
      resolveWebsiteMediaAsset(schoolAMedia, approvedAssetId, { variant: "hero" })?.url,
    ).toContain(`variant=hero`);
    expect(resolveWebsiteMediaAsset(schoolAMedia, unapprovedAssetId)).toBeNull();
    expect(resolveWebsiteMediaAsset(schoolAMedia, foreignSchoolAssetId)).toBeNull();
    expect(resolveWebsiteMediaAsset(schoolAMedia, "../etc/passwd")).toBeNull();
  });

  it("collects all referenced asset IDs across branding, SEO, and section media", () => {
    const logoId = "cccccccc-cccc-4ccc-8ccc-ccccccccccc1";
    const seoId = "cccccccc-cccc-4ccc-8ccc-ccccccccccc2";
    const heroImgId = "cccccccc-cccc-4ccc-8ccc-ccccccccccc3";

    const collected = collectSnapshotMediaAssetIds({
      logoAssetId: logoId,
      pages: [
        {
          seoImageAssetId: seoId,
          content: {
            sections: [
              {
                id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc4",
                component: "hero.split-image",
                config: {
                  heading: "Campus",
                  imageAssetId: heroImgId,
                },
              },
            ],
          },
        },
      ],
    });

    expect(new Set(collected)).toEqual(new Set([logoId, seoId, heroImgId]));
  });

  it("generates canonical SEO metadata only in published mode and marks previews noindex", () => {
    const built = buildDemoSchoolSnapshot("sunrise-public-school");
    const aboutPage = built.snapshot.pages.find((p) => p.slug === "about")!;

    const publishedMeta = buildWebsitePageSeoMetadata({
      schoolName: built.config.name,
      websiteName: built.snapshot.website.name,
      defaultLocale: "en",
      canonicalHostname: "sunrise.example.com",
      page: aboutPage,
      mode: "published",
      protocol: "https",
    });
    expect(publishedMeta.canonicalUrl).toBe("https://sunrise.example.com/about");
    expect(publishedMeta.robots).toEqual({ index: true, follow: true });

    const previewMeta = buildWebsitePageSeoMetadata({
      schoolName: built.config.name,
      websiteName: built.snapshot.website.name,
      defaultLocale: "en",
      canonicalHostname: "sunrise.example.com",
      page: aboutPage,
      mode: "preview",
      protocol: "https",
    });
    expect(previewMeta.canonicalUrl).toBeNull();
    expect(previewMeta.robots).toEqual({ index: false, follow: false, noarchive: true });
  });

  it("enforces secure preview token format validation", () => {
    expect(isValidPreviewTokenFormat("short")).toBe(false);
    expect(isValidPreviewTokenFormat("invalid token!@#$%".repeat(4))).toBe(false);
    expect(isValidPreviewTokenFormat("a".repeat(43))).toBe(true);
    expect(websiteTemplateRegistry.length).toBeGreaterThanOrEqual(20);
  });
});
