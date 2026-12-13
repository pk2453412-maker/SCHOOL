import { isReservedPageSlug, normalizePageSlug } from "../utils/safety";
import { resolveCanonicalUrl } from "./canonical";

export interface SitemapUrlEntry {
  slug: string;
  lastModified?: string | Date | null;
  changeFrequency?: "daily" | "weekly" | "monthly";
  priority?: number;
  noIndex?: boolean;
  isDraftOrPrivate?: boolean;
  isRedirectOnly?: boolean;
  alternateLocales?: readonly string[];
  defaultLocale?: string;
}

export function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function buildSchoolSitemapEntries(input: {
  canonicalHostname: string | null;
  websitePublished: boolean;
  allowSearchIndexing?: boolean;
  protocol?: "https" | "http";
  entries: readonly SitemapUrlEntry[];
  redirectSourcePaths?: readonly string[];
}): Array<{ loc: string; lastmod?: string; changefreq?: string; priority?: string }> {
  if (!input.websitePublished || input.allowSearchIndexing === false || !input.canonicalHostname) {
    return [];
  }

  const redirectSet = new Set(
    (input.redirectSourcePaths ?? []).map((p) => p.trim().replace(/^\/+|\/+$/g, "").toLowerCase()),
  );
  const seenLocs = new Set<string>();
  const output: Array<{ loc: string; lastmod?: string; changefreq?: string; priority?: string }> = [];

  for (const entry of input.entries) {
    if (entry.isDraftOrPrivate || entry.noIndex || entry.isRedirectOnly) continue;
    const normalized = normalizePageSlug(entry.slug);
    if (!normalized.valid || normalized.reserved || isReservedPageSlug(normalized.slug)) continue;
    if (normalized.slug && redirectSet.has(normalized.slug)) continue;

    const locales =
      entry.alternateLocales && entry.alternateLocales.length > 0
        ? entry.alternateLocales
        : [entry.defaultLocale ?? "en"];
    const baseLocale = entry.defaultLocale ?? locales[0] ?? "en";

    for (const locCode of locales) {
      const url = resolveCanonicalUrl({
        canonicalHostname: input.canonicalHostname,
        pageSlug: normalized.slug,
        locale: locCode,
        defaultLocale: baseLocale,
        protocol: input.protocol ?? "https",
      });
      if (!url || seenLocs.has(url)) continue;
      seenLocs.add(url);

      const lastmodIso =
        entry.lastModified instanceof Date
          ? entry.lastModified.toISOString()
          : typeof entry.lastModified === "string" && !Number.isNaN(Date.parse(entry.lastModified))
            ? new Date(entry.lastModified).toISOString()
            : undefined;

      output.push({
        loc: url,
        ...(lastmodIso ? { lastmod: lastmodIso } : {}),
        ...(entry.changeFrequency ? { changefreq: entry.changeFrequency } : {}),
        ...(typeof entry.priority === "number"
          ? { priority: Math.max(0.1, Math.min(1, entry.priority)).toFixed(1) }
          : {}),
      });
    }
  }

  return output;
}

export function renderSitemapXml(
  items: ReadonlyArray<{ loc: string; lastmod?: string; changefreq?: string; priority?: string }>,
): string {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const item of items) {
    lines.push("  <url>");
    lines.push(`    <loc>${escapeXml(item.loc)}</loc>`);
    if (item.lastmod) lines.push(`    <lastmod>${escapeXml(item.lastmod)}</lastmod>`);
    if (item.changefreq) lines.push(`    <changefreq>${escapeXml(item.changefreq)}</changefreq>`);
    if (item.priority) lines.push(`    <priority>${escapeXml(item.priority)}</priority>`);
    lines.push("  </url>");
  }

  lines.push("</urlset>");
  return lines.join("\n");
}

export function renderSitemapIndexXml(sitemapUrls: ReadonlyArray<{ loc: string; lastmod?: string }>): string {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];
  for (const sm of sitemapUrls) {
    lines.push("  <sitemap>");
    lines.push(`    <loc>${escapeXml(sm.loc)}</loc>`);
    if (sm.lastmod) lines.push(`    <lastmod>${escapeXml(sm.lastmod)}</lastmod>`);
    lines.push("  </sitemap>");
  }
  lines.push("</sitemapindex>");
  return lines.join("\n");
}
