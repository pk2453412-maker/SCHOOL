import { z } from "zod";
import type { WebsiteMediaMap, WebsiteResolvedMediaItem, WebsiteSectionConfig } from "../types";

export type WebsiteImageVariant = "thumb" | "small" | "medium" | "large" | "hero";

const uuidSchema = z.uuid();

export function buildPublicWebsiteMediaUrl(
  schoolId: string,
  assetId: string,
  variant: WebsiteImageVariant = "medium",
): string {
  const safeSchoolId = uuidSchema.parse(schoolId);
  const safeAssetId = uuidSchema.parse(assetId);
  return `/api/public/website-media/${safeSchoolId}/${safeAssetId}?variant=${variant}`;
}

export function resolveWebsiteMediaAsset(
  mediaMap: WebsiteMediaMap | undefined,
  assetId: string | undefined | null,
  options: {
    variant?: WebsiteImageVariant;
    fallbackAlt?: string;
  } = {},
): WebsiteResolvedMediaItem | null {
  if (!assetId || !uuidSchema.safeParse(assetId).success || !mediaMap) {
    return null;
  }
  const item = mediaMap[assetId];
  if (!item || item.approvedForPublic === false) {
    return null;
  }
  const variant = options.variant ?? "medium";
  const resolvedUrl = item.variants?.[variant] ?? item.url;
  return {
    ...item,
    url: resolvedUrl,
    alt: item.alt || options.fallbackAlt || "School website image",
  };
}

function collectAssetIdsFromValue(value: unknown, ids: Set<string>): void {
  if (!value) return;
  if (Array.isArray(value)) {
    for (const item of value) {
      collectAssetIdsFromValue(item, ids);
    }
    return;
  }
  if (typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      if (/((asset|media)[_-]?id)$/i.test(key) && typeof entry === "string" && uuidSchema.safeParse(entry).success) {
        ids.add(entry);
      } else if (typeof entry === "object" && entry !== null) {
        collectAssetIdsFromValue(entry, ids);
      }
    }
  }
}

export function collectSnapshotMediaAssetIds(input: {
  logoAssetId?: string | null;
  faviconAssetId?: string | null;
  headerLogoAssetId?: string | null;
  pages: Array<{
    seoImageAssetId?: string | null;
    content: { sections: WebsiteSectionConfig[] };
  }>;
}): string[] {
  const ids = new Set<string>();
  for (const topLevel of [input.logoAssetId, input.faviconAssetId, input.headerLogoAssetId]) {
    if (topLevel && uuidSchema.safeParse(topLevel).success) {
      ids.add(topLevel);
    }
  }
  for (const page of input.pages) {
    if (page.seoImageAssetId && uuidSchema.safeParse(page.seoImageAssetId).success) {
      ids.add(page.seoImageAssetId);
    }
    for (const section of page.content.sections) {
      for (const ref of section.mediaReferences ?? []) {
        if (uuidSchema.safeParse(ref).success) ids.add(ref);
      }
      collectAssetIdsFromValue(section.props ?? section.config, ids);
    }
  }
  return [...ids];
}
