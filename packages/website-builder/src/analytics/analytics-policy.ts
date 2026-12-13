export type AnalyticsDeviceCategory = "desktop" | "tablet" | "mobile";

const EXCLUDED_ANALYTICS_PREFIXES = [
  "/api",
  "/admin",
  "/portal",
  "/login",
  "/preview",
  "/_next",
  "/platform",
];

export function sanitizeAnalyticsPagePath(rawPath: string): string | null {
  const clean = rawPath.split(/[?#]/)[0]?.trim().toLowerCase() ?? "";
  if (!clean) return "/";
  const withSlash = clean.startsWith("/") ? clean : `/${clean}`;
  if (EXCLUDED_ANALYTICS_PREFIXES.some((prefix) => withSlash.startsWith(prefix))) {
    return null;
  }
  if (/[^a-z0-9/_-]/.test(withSlash) || withSlash.includes("..")) {
    return null;
  }
  return withSlash.slice(0, 200);
}

export function classifyAnalyticsDeviceCategory(userAgent: string | null | undefined): AnalyticsDeviceCategory {
  const ua = (userAgent ?? "").toLowerCase();
  if (/(ipad|tablet|playbook|silk)|(android(?!.*mobile))/i.test(ua)) {
    return "tablet";
  }
  if (/mobile|iphone|ipod|android.*mobile|windows phone/i.test(ua)) {
    return "mobile";
  }
  return "desktop";
}

export function extractSafeReferrerHost(rawReferrer: string | null | undefined, ownHostname?: string | null): string | null {
  if (!rawReferrer) return null;
  try {
    const parsed = new URL(rawReferrer);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || (ownHostname && host === ownHostname.toLowerCase())) {
      return null;
    }
    return host.slice(0, 120);
  } catch {
    return null;
  }
}

export interface AggregatedAnalyticsSummary {
  totalPageViews: number;
  totalEnquirySubmissions: number;
  totalContactSubmissions: number;
  topPages: Array<{ pagePath: string; views: number }>;
  deviceBreakdown: Record<AnalyticsDeviceCategory, number>;
}

export function summarizeDailyAnalyticsRows(
  rows: ReadonlyArray<{
    pagePath: string;
    deviceCategory: string;
    pageViews: number;
    enquirySubmissions: number;
    contactSubmissions: number;
  }>,
): AggregatedAnalyticsSummary {
  const pageTotals = new Map<string, number>();
  const deviceBreakdown: Record<AnalyticsDeviceCategory, number> = {
    desktop: 0,
    tablet: 0,
    mobile: 0,
  };
  let totalPageViews = 0;
  let totalEnquirySubmissions = 0;
  let totalContactSubmissions = 0;

  for (const row of rows) {
    totalPageViews += row.pageViews;
    totalEnquirySubmissions += row.enquirySubmissions;
    totalContactSubmissions += row.contactSubmissions;
    pageTotals.set(row.pagePath, (pageTotals.get(row.pagePath) ?? 0) + row.pageViews);
    const dev = row.deviceCategory === "tablet" || row.deviceCategory === "mobile" ? row.deviceCategory : "desktop";
    deviceBreakdown[dev] += row.pageViews;
  }

  const topPages = [...pageTotals.entries()]
    .map(([pagePath, views]) => ({ pagePath, views }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 10);

  return {
    totalPageViews,
    totalEnquirySubmissions,
    totalContactSubmissions,
    topPages,
    deviceBreakdown,
  };
}
