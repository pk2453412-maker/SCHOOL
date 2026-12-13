import type { WebsiteMediaMap, WebsitePageSnapshot, WebsiteRenderMode } from "../types";
import { resolveWebsiteMediaAsset } from "../media/media-resolver";
import { buildReciprocalHreflangAlternates, resolveCanonicalUrl } from "./canonical";

export interface WebsiteSeoMetadata {
  title: string;
  description: string;
  canonicalUrl: string | null;
  language: string;
  alternatesLanguages: Record<string, string>;
  verificationTags: Record<string, string>;
  openGraph: {
    title: string;
    description: string;
    type: "website";
    url?: string;
    images?: Array<{ url: string; alt: string }>;
  };
  robots: {
    index: boolean;
    follow: boolean;
    noarchive?: boolean;
  };
}

export function buildWebsitePageSeoMetadata(input: {
  schoolName: string;
  websiteName: string;
  defaultLocale: string;
  canonicalHostname: string | null;
  page: WebsitePageSnapshot | null | undefined;
  media?: WebsiteMediaMap;
  mode: WebsiteRenderMode;
  protocol?: "https" | "http";
  titleTemplate?: string | null;
  defaultDescription?: string | null;
  defaultOgImageAssetId?: string | null;
  allowSearchIndexing?: boolean;
  availableLocales?: readonly string[];
  pageNoIndex?: boolean;
  verificationTags?: Record<string, string>;
}): WebsiteSeoMetadata {
  const displayName = input.websiteName || input.schoolName;
  const page = input.page;
  const rawTitle = page?.seoTitle?.trim() || (page ? page.title : displayName);
  const template = input.titleTemplate?.trim();
  const pageTitle =
    page?.seoTitle?.trim()
      ? page.seoTitle.trim()
      : page
        ? template && template.includes("%s")
          ? template.replaceAll("%s", page.title)
          : `${rawTitle} | ${displayName}`
        : displayName;
  const description =
    page?.seoDescription?.trim() ||
    input.defaultDescription?.trim() ||
    `Official school website for ${displayName}.`;
  const protocol = input.protocol ?? "https";
  const pageSlug = page?.slug ?? "";
  const canonicalUrl =
    input.mode === "published"
      ? resolveCanonicalUrl({
          canonicalHostname: input.canonicalHostname,
          pageSlug,
          locale: input.defaultLocale || "en",
          defaultLocale: input.defaultLocale || "en",
          protocol,
        })
      : null;

  const ogMedia = resolveWebsiteMediaAsset(
    input.media,
    page?.seoImageAssetId ?? input.defaultOgImageAssetId,
    {
      variant: "large",
      fallbackAlt: displayName,
    },
  );

  const alternatesList =
    input.mode === "published" && input.availableLocales && input.availableLocales.length > 1
      ? buildReciprocalHreflangAlternates({
          canonicalHostname: input.canonicalHostname,
          pageSlug,
          availableLocales: input.availableLocales,
          defaultLocale: input.defaultLocale || "en",
          protocol,
        })
      : [];
  const alternatesLanguages: Record<string, string> = {};
  for (const alt of alternatesList) {
    alternatesLanguages[alt.hrefLang] = alt.href;
  }

  const indexAllowed =
    input.mode === "published" &&
    Boolean(page) &&
    input.allowSearchIndexing !== false &&
    !input.pageNoIndex;

  return {
    title: pageTitle,
    description,
    canonicalUrl,
    language: input.defaultLocale || "en",
    alternatesLanguages,
    verificationTags: input.mode === "published" ? (input.verificationTags ?? {}) : {},
    openGraph: {
      title: pageTitle,
      description,
      type: "website",
      ...(canonicalUrl ? { url: canonicalUrl } : {}),
      ...(ogMedia ? { images: [{ url: ogMedia.url, alt: ogMedia.alt }] } : {}),
    },
    robots:
      input.mode === "preview"
        ? { index: false, follow: false, noarchive: true }
        : { index: indexAllowed, follow: indexAllowed },
  };
}
