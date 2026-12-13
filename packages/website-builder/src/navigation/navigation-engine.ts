import type { WebsiteNavigationItem } from "../types";
import { isSafeHref, normalizePageSlug } from "../utils/safety";

export interface ResolvedNavigationItem extends WebsiteNavigationItem {
  isActive: boolean;
  isExternal: boolean;
  children: ResolvedNavigationItem[];
}

function resolveNavHrefStatus(
  href: string,
  publishedPageSlugs?: ReadonlySet<string>,
): { safe: boolean; isExternal: boolean; normalizedSlug: string | null } {
  if (!isSafeHref(href)) {
    return { safe: false, isExternal: false, normalizedSlug: null };
  }
  if (href.startsWith("https://")) {
    return { safe: true, isExternal: true, normalizedSlug: null };
  }
  if (href.startsWith("#")) {
    return { safe: true, isExternal: false, normalizedSlug: null };
  }
  const pathOnly = href.split("?")[0]?.split("#")[0] ?? "/";
  if (pathOnly === "/login") {
    return { safe: true, isExternal: false, normalizedSlug: "login" };
  }
  const normalized = normalizePageSlug(pathOnly);
  if (!normalized.valid) {
    return { safe: false, isExternal: false, normalizedSlug: null };
  }
  if (publishedPageSlugs && !publishedPageSlugs.has(normalized.slug)) {
    return { safe: false, isExternal: false, normalizedSlug: normalized.slug };
  }
  return { safe: true, isExternal: false, normalizedSlug: normalized.slug };
}

export function resolvePublicNavigation(
  items: readonly WebsiteNavigationItem[],
  options: {
    currentPageSlug: string;
    publishedPageSlugs?: ReadonlySet<string>;
  },
): ResolvedNavigationItem[] {
  const currentSlug = normalizePageSlug(options.currentPageSlug).slug;

  const mapItems = (list: readonly WebsiteNavigationItem[]): ResolvedNavigationItem[] =>
    [...list]
      .filter((item) => item.enabled !== false)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .flatMap((item) => {
        const status = resolveNavHrefStatus(item.href, options.publishedPageSlugs);
        const resolvedChildren = item.children ? mapItems(item.children) : [];
        if (!status.safe && resolvedChildren.length === 0) {
          return [];
        }
        const safeHref = status.safe ? item.href : (resolvedChildren[0]?.href ?? "/");
        const isActive =
          status.normalizedSlug !== null &&
          status.normalizedSlug === currentSlug;
        return [
          {
            ...item,
            href: safeHref,
            isExternal: status.isExternal || item.openInNewTab === true,
            isActive: isActive || resolvedChildren.some((child) => child.isActive),
            children: resolvedChildren,
          },
        ];
      });

  return mapItems(items);
}
