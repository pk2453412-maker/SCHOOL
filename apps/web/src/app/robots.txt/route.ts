import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { classifyPlatformHostname } from "@arclivo/domains";
import { generateSchoolRobotsTxt } from "@arclivo/website-builder";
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
  const protocol = process.env.NODE_ENV === "development" ? "http" : "https";

  if (category !== "UNKNOWN_HOST") {
    const robots = generateSchoolRobotsTxt({
      canonicalHostname: category === "PLATFORM_MARKETING"
        ? (process.env.APP_URL?.replace(/^https?:\/\//, "").split("/")[0] || (process.env.NODE_ENV === "development" ? rawHost : platform.marketingDomain))
        : hostname.includes(".") ? hostname : null,
      websitePublished: category === "PLATFORM_MARKETING",
      allowSearchIndexing: category === "PLATFORM_MARKETING",
      protocol,
    });
    const marketingBase = process.env.APP_URL?.startsWith("https://") || process.env.APP_URL?.startsWith("http://")
      ? new URL(process.env.APP_URL).origin
      : process.env.NODE_ENV === "development"
        ? `${protocol}://${rawHost}`
        : `${protocol}://${platform.marketingDomain}`;
    const sitemapLine = category === "PLATFORM_MARKETING" && !robots.includes("Sitemap:")
      ? `Sitemap: ${new URL("/sitemap.xml", marketingBase).toString()}\n`
      : "";
    return new NextResponse(`${robots}${sitemapLine}`, { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }

  const mapping = await resolvePublicDomain(hostname);
  if (!mapping || mapping.schoolStatus === "SUSPENDED") {
    return new NextResponse("User-agent: *\nDisallow: /\n", {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const { robotsTxt } = await loadPublicSitemapAndRobotsForSchool(
    mapping.schoolId,
    mapping.primaryHostname ?? hostname,
    protocol,
  );
  return new NextResponse(robotsTxt, {
    status: 200,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}
