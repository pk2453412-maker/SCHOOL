import type {
  WebsiteCmsCollectionRecord,
  WebsiteCmsCollectionsData,
  WebsiteCmsDataSourceConfig,
} from "../types";

const MAX_CMS_COLLECTION_LIMIT = 24;

function toMappedItem(
  componentKey: string,
  collection: WebsiteCmsDataSourceConfig["collection"],
  record: WebsiteCmsCollectionRecord,
): Record<string, unknown> {
  if (componentKey.includes("testimonial")) {
    return {
      quote: record.quote ?? record.summary ?? record.description ?? record.title,
      author: record.author ?? record.title,
      ...(record.role || record.subtitle ? { role: record.role ?? record.subtitle } : {}),
      ...(record.imageAssetId ? { imageAssetId: record.imageAssetId } : {}),
    };
  }

  if (componentKey.includes("gallery")) {
    return {
      title: record.title,
      ...(record.summary || record.description ? { caption: record.summary ?? record.description } : {}),
      ...(record.category ? { category: record.category } : {}),
      ...(record.imageAssetId ? { imageAssetId: record.imageAssetId } : {}),
      ...(record.slug ? { href: `/gallery/${record.slug}` } : {}),
    };
  }

  if (componentKey.includes("download") || collection === "downloads") {
    return {
      title: record.title,
      ...(record.category ? { category: record.category } : {}),
      ...(record.fileMeta ? { fileMeta: record.fileMeta } : {}),
      ...(record.href ? { href: record.href } : {}),
      ...(record.description ? { description: record.description } : {}),
    };
  }

  if (componentKey.includes("notice") || componentKey.includes("announcement") || collection === "notices") {
    return {
      title: record.title,
      ...(record.dateLabel ? { dateLabel: record.dateLabel } : {}),
      ...(record.category ? { category: record.category } : {}),
      ...(record.summary ?? record.description ? { summary: record.summary ?? record.description } : {}),
      ...(record.href ? { href: record.href } : record.slug ? { href: `/notices/${record.slug}` } : {}),
    };
  }

  if (componentKey.includes("event") || collection === "events") {
    return {
      title: record.title,
      ...(record.dateLabel ? { dateLabel: record.dateLabel } : {}),
      ...(record.category ? { category: record.category } : {}),
      ...(record.summary ?? record.description ? { summary: record.summary ?? record.description } : {}),
      ...(record.location ? { location: record.location } : {}),
      ...(record.href ? { href: record.href } : record.slug ? { href: `/events/${record.slug}` } : {}),
    };
  }

  if (collection === "staff-profiles" || componentKey.includes("profile") || componentKey.includes("alumni")) {
    return {
      name: record.author ?? record.title,
      ...(record.role ?? record.subtitle ? { role: record.role ?? record.subtitle } : {}),
      ...(record.quote ? { quote: record.quote } : {}),
      ...(record.summary ?? record.description ? { summary: record.summary ?? record.description } : {}),
      ...(record.imageAssetId ? { imageAssetId: record.imageAssetId } : {}),
    };
  }

  return {
    title: record.title,
    ...(record.badge ? { badge: record.badge } : record.category ? { badge: record.category } : {}),
    ...(record.subtitle ? { subtitle: record.subtitle } : {}),
    ...(record.description ?? record.summary ? { description: record.description ?? record.summary } : {}),
    ...(record.href ? { href: record.href } : {}),
  };
}

/**
 * Resolves bounded, allowlisted CMS collection items into a compatible section config object
 * before schema validation runs inside SectionRenderer.
 */
export function resolveSectionConfigWithCms(
  componentKey: string,
  baseConfig: Record<string, unknown>,
  dataSource: WebsiteCmsDataSourceConfig | undefined,
  cmsCollections?: WebsiteCmsCollectionsData,
): Record<string, unknown> {
  if (!dataSource || dataSource.type !== "cms" || !cmsCollections) {
    return baseConfig;
  }

  const rawItems = cmsCollections[dataSource.collection];
  if (!rawItems || rawItems.length === 0) {
    return baseConfig;
  }

  const limit = Math.min(Math.max(1, dataSource.limit ?? 6), MAX_CMS_COLLECTION_LIMIT);

  let filtered = rawItems.filter((item) => {
    if (dataSource.filter?.featured && !item.featured) return false;
    if (dataSource.filter?.category && item.category !== dataSource.filter.category) return false;
    if (dataSource.filter?.branchId && item.branchId !== dataSource.filter.branchId) return false;
    return true;
  });

  if (dataSource.sort === "oldest") {
    filtered = [...filtered].sort((a, b) =>
      String(a.publishedAt ?? "").localeCompare(String(b.publishedAt ?? "")),
    );
  } else if (dataSource.sort === "upcoming") {
    filtered = [...filtered].sort((a, b) =>
      String(a.eventStartAt ?? a.publishedAt ?? "").localeCompare(
        String(b.eventStartAt ?? b.publishedAt ?? ""),
      ),
    );
  } else if (dataSource.sort === "order") {
    filtered = [...filtered].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  } else {
    filtered = [...filtered].sort((a, b) =>
      String(b.publishedAt ?? "").localeCompare(String(a.publishedAt ?? "")),
    );
  }

  const mapped = filtered.slice(0, limit).map((rec) => toMappedItem(componentKey, dataSource.collection, rec));

  const existingItems = Array.isArray(baseConfig.items) ? baseConfig.items : [];
  const nextItems = dataSource.mode === "append" ? [...existingItems, ...mapped] : mapped;

  return {
    ...baseConfig,
    items: nextItems,
  };
}
