import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { classifyPlatformHostname } from "@arclivo/domains";
import { renderSitemapXml } from "@arclivo/website-builder";
import { resolvePublicDomain } from "@/server/public-domain.service";
import { loadPublicSitemapAndRobotsForSchool } from "@/server/publishing/seo.service";
import { buildMarketingSitemapPaths } from "@/features/marketing/content/sitemap-paths";
import { listPublishedMarketingArticles } from "@/server/marketing/marketing-cms.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const reqHeaders = await headers();
  const rawHost = reqHeaders.get("host") ?? "";
  const hostname = rawHost.replace(/^\[([^\]]+)\](:\d+)?$/, "$1").replace(/:\d+$/, "").replace(/\.$/, "").toLowerCase();

  const platform = {
    marketingDomain: (process.env.PLATFORM_MARKETING_DOMAIN ?? process.env.PLATFORM_DOMAIN ?? "localhost").toLowerCase(),
    adminDomain: (process.env.PLATFORM_ADMIN_DOMAIN ?? "admin." + (process.env.PLATFORM_DOMAIN ?? "localhost")).toLowerCase(),
    portalDomain: (process.env.PORTAL_DOMAIN ?? "portal." + (process.env.PLATFORM_DOMAIN ?? "localhost")).toLowerCase(),
    apiDomain: (process.env.API_DOMAIN ?? "api." + (process.env.PLATFORM_DOMAIN ?? "localhost")).toLowerCase(),
  };

  const category = classifyPlatformHostname(hostname, platform);
  if (category === "PLATFORM_MARKETING") {
    const protocol = process.env.NODE_ENV === "development" ? "http" : "https";
    const configuredBase = process.env.APP_URL?.startsWith("https://") || process.env.APP_URL?.startsWith("http://")
      ? new URL(process.env.APP_URL).origin
      : process.env.NODE_ENV === "development"
        ? `${protocol}://${rawHost}`
        : `${protocol}://${platform.marketingDomain}`;
    const [cmsResources, cmsHelp, cmsDocs, cmsChangelog] = await Promise.all([
      listPublishedMarketingArticles({ articleKind: "RESOURCE", limit: 50 }),
      listPublishedMarketingArticles({ articleKind: "HELP", limit: 50 }),
      listPublishedMarketingArticles({ articleKind: "DOC", limit: 50 }),
      listPublishedMarketingArticles({ articleKind: "CHANGELOG", limit: 50 }),
    ]);
    const xml = renderSitemapXml(
      buildMarketingSitemapPaths({ cmsResources, cmsHelp, cmsDocs, cmsChangelog }).map((path) => ({
        loc: new URL(path, configuredBase).toString(),
        priority: path === "/" ? "1.0" : path.startsWith("/templates/") ? "0.6" : "0.7",
      })),
    );
    return new NextResponse(xml, { status: 200, headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" } });
  }

  if (category !== "UNKNOWN_HOST") {
    return new NextResponse(renderSitemapXml([]), {
      status: 200,
      headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" },
    });
  }

  const mapping = await resolvePublicDomain(hostname);
  if (!mapping || mapping.schoolStatus === "SUSPENDED" || !mapping.websitePublished) {
    return new NextResponse(renderSitemapXml([]), {
      status: mapping ? 200 : 404,
      headers: { "Content-Type": "application/xml; charset=utf-8" },
    });
  }

  const protocol = process.env.NODE_ENV === "development" ? "http" : "https";
  const { sitemapXml } = await loadPublicSitemapAndRobotsForSchool(
    mapping.schoolId,
    mapping.primaryHostname ?? hostname,
    protocol,
  );
  return new NextResponse(sitemapXml, {
    status: 200,
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}
