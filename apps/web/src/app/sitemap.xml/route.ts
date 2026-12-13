import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { classifyPlatformHostname } from "@arclivo/domains";
import { renderSitemapXml } from "@arclivo/website-builder";
import { resolvePublicDomain } from "@/server/public-domain.service";
import { loadPublicSitemapAndRobotsForSchool } from "@/server/publishing/seo.service";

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
  if (category !== "UNKNOWN_HOST") {
    const protocol = process.env.NODE_ENV === "development" ? "http" : "https";
    const xml = renderSitemapXml([{ loc: `${protocol}://${hostname}/`, priority: "1.0" }]);
    return new NextResponse(xml, { status: 200, headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" } });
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
