import { isReservedPageSlug, normalizePageSlug } from "../utils/safety";

export interface CanonicalResolutionInput {
  canonicalHostname: string | null | undefined;
  pageSlug: string;
  locale?: string;
  defaultLocale?: string;
  protocol?: "https" | "http";
  trailingSlash?: "never" | "always";
}

export function normalizeCanonicalHostname(rawHostname: string | null | undefined): string | null {
  if (!rawHostname) return null;
  const cleaned = rawHostname
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/:\d+$/, "")
    .replace(/\/.*$/, "")
    .replace(/\.$/, "");
  if (!cleaned || cleaned.includes("..") || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function buildCanonicalPagePath(
  rawSlug: string,
  options: {
    locale?: string;
    defaultLocale?: string;
    trailingSlash?: "never" | "always";
  } = {},
): string {
  const normalized = normalizePageSlug(rawSlug);
  const cleanSlug = normalized.valid ? normalized.slug : "";
  const includeLocalePrefix =
    Boolean(options.locale) &&
    Boolean(options.defaultLocale) &&
    options.locale !== options.defaultLocale;
  const prefix = includeLocalePrefix ? `/${options.locale!.toLowerCase()}` : "";
  if (!cleanSlug) {
    return prefix ? (options.trailingSlash === "always" ? `${prefix}/` : prefix) : "/";
  }
  const basePath = `${prefix}/${cleanSlug}`;
  return options.trailingSlash === "always" ? `${basePath}/` : basePath;
}

export function resolveCanonicalUrl(input: CanonicalResolutionInput): string | null {
  const host = normalizeCanonicalHostname(input.canonicalHostname);
  if (!host || isReservedPageSlug(input.pageSlug)) {
    return null;
  }
  const protocol = input.protocol ?? "https";
  const path = buildCanonicalPagePath(input.pageSlug, {
    locale: input.locale,
    defaultLocale: input.defaultLocale,
    trailingSlash: input.trailingSlash ?? "never",
  });
  return `${protocol}://${host}${path}`;
}

export function buildReciprocalHreflangAlternates(input: {
  canonicalHostname: string | null | undefined;
  pageSlug: string;
  availableLocales: readonly string[];
  defaultLocale: string;
  protocol?: "https" | "http";
}): Array<{ hrefLang: string; href: string }> {
  const host = normalizeCanonicalHostname(input.canonicalHostname);
  if (!host) return [];
  const uniqueLocales = [...new Set(input.availableLocales.map((loc) => loc.trim().toLowerCase()).filter(Boolean))];
  if (uniqueLocales.length <= 1) {
    // Only emit hreflang alternates when genuine multiple alternate languages exist
    return [];
  }
  const protocol = input.protocol ?? "https";
  const alternates: Array<{ hrefLang: string; href: string }> = [];
  for (const locale of uniqueLocales) {
    const url = resolveCanonicalUrl({
      canonicalHostname: host,
      pageSlug: input.pageSlug,
      locale,
      defaultLocale: input.defaultLocale,
      protocol,
    });
    if (url) alternates.push({ hrefLang: locale, href: url });
  }
  const defaultUrl = resolveCanonicalUrl({
    canonicalHostname: host,
    pageSlug: input.pageSlug,
    locale: input.defaultLocale,
    defaultLocale: input.defaultLocale,
    protocol,
  });
  if (defaultUrl) alternates.push({ hrefLang: "x-default", href: defaultUrl });
  return alternates;
}

export function detectDomainCanonicalAliasRedirect(input: {
  requestHostname: string;
  canonicalHostname: string | null | undefined;
  requestPath: string;
  protocol?: "https" | "http";
}): string | null {
  const canonical = normalizeCanonicalHostname(input.canonicalHostname);
  const current = normalizeCanonicalHostname(input.requestHostname);
  if (!canonical || !current || canonical === current) return null;
  const normalizedPath = input.requestPath.startsWith("/") ? input.requestPath : `/${input.requestPath}`;
  return `${input.protocol ?? "https"}://${canonical}${normalizedPath}`;
}
