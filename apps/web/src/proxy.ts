import { NextRequest, NextResponse } from "next/server";
import { classifyPlatformHostname } from "@arclivo/domains";
import { resolvePublicDomain } from "@/server/public-domain.service";
import { resolvePublicRedirectForPath } from "@/server/publishing/seo.service";

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)"],
};

export async function proxy(request: NextRequest) {
  const rawHost = request.headers.get("host") ?? "";
  const hostname = rawHost
    .replace(/^\[([^\]]+)\](:\d+)?$/, "$1")
    .replace(/:\d+$/, "")
    .replace(/\.$/, "")
    .toLowerCase();

  if (!hostname || /[\/?#@\s]/.test(hostname)) {
    return new NextResponse("Invalid hostname", { status: 400 });
  }

  const platform = {
    marketingDomain: (process.env.PLATFORM_MARKETING_DOMAIN ?? process.env.PLATFORM_DOMAIN ?? "localhost").toLowerCase(),
    adminDomain: (process.env.PLATFORM_ADMIN_DOMAIN ?? "admin." + (process.env.PLATFORM_DOMAIN ?? "localhost")).toLowerCase(),
    portalDomain: (process.env.PORTAL_DOMAIN ?? "portal." + (process.env.PLATFORM_DOMAIN ?? "localhost")).toLowerCase(),
    apiDomain: (process.env.API_DOMAIN ?? "api." + (process.env.PLATFORM_DOMAIN ?? "localhost")).toLowerCase(),
  };

  const platformCategory = classifyPlatformHostname(hostname, platform);
  if (platformCategory !== "UNKNOWN_HOST") {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-arclivo-host-category", platformCategory);
    requestHeaders.delete("x-forwarded-host");
    requestHeaders.set("x-forwarded-host", hostname);
    requestHeaders.set("x-forwarded-proto", process.env.NODE_ENV === "development" ? "http" : "https");
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Allow public school media & public form API endpoints on school domains without rewriting to /sites/*
  if (
    request.nextUrl.pathname.startsWith("/api/public/website-media/") ||
    request.nextUrl.pathname.startsWith("/api/v1/public/")
  ) {
    const isDevTestHost =
      process.env.NODE_ENV === "development" && hostname.endsWith(".arclivo.test");
    const mapping = await resolvePublicDomain(hostname);
    if (!mapping && !isDevTestHost) {
      return new NextResponse("Website public endpoint unavailable", { status: 404 });
    }
    if (mapping?.schoolStatus === "SUSPENDED") {
      return new NextResponse("Website unavailable", { status: 404 });
    }
    const slug = mapping?.schoolSlug ?? hostname.slice(0, -".arclivo.test".length);
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-arclivo-host-category", "SCHOOL_PUBLIC_WEBSITE");
    requestHeaders.set("x-arclivo-public-hostname", mapping?.hostname ?? hostname);
    if (mapping?.schoolId) {
      requestHeaders.set("x-arclivo-public-school-id", mapping.schoolId);
    }
    requestHeaders.set("x-arclivo-public-school-slug", slug);
    requestHeaders.delete("x-forwarded-host");
    requestHeaders.set("x-forwarded-host", mapping?.hostname ?? hostname);
    requestHeaders.set("x-forwarded-proto", process.env.NODE_ENV === "development" ? "http" : "https");
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  if (process.env.NODE_ENV === "development" && hostname.endsWith(".arclivo.test")) {
    const mapping = await resolvePublicDomain(hostname);
    const slug = mapping?.schoolSlug ?? hostname.slice(0, -".arclivo.test".length);
    if (/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(slug)) {
      const requestHeaders = new Headers(request.headers);
      requestHeaders.set("x-arclivo-host-category", "SCHOOL_PUBLIC_WEBSITE");
      requestHeaders.set("x-arclivo-public-hostname", mapping?.hostname ?? hostname);
      if (mapping?.schoolId) {
        requestHeaders.set("x-arclivo-public-school-id", mapping.schoolId);
      }
      requestHeaders.set("x-arclivo-public-school-slug", slug);
      requestHeaders.delete("x-forwarded-host");
      requestHeaders.set("x-forwarded-host", mapping?.hostname ?? hostname);
      requestHeaders.set("x-forwarded-proto", "http");
      const path = request.nextUrl.pathname === "/" ? "" : request.nextUrl.pathname;
      return NextResponse.rewrite(new URL(`/sites/${slug}${path}`, request.url), {
        request: { headers: requestHeaders },
      });
    }
  }

  const mapping = await resolvePublicDomain(hostname);
  if (!mapping) {
    return new NextResponse("Unknown or inactive school domain", { status: 404 });
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-arclivo-host-category", "SCHOOL_PUBLIC_WEBSITE");
  requestHeaders.set("x-arclivo-public-hostname", mapping.hostname);
  requestHeaders.set("x-arclivo-public-school-id", mapping.schoolId);
  requestHeaders.set("x-arclivo-public-school-slug", mapping.schoolSlug);
  requestHeaders.delete("x-forwarded-host");
  requestHeaders.set("x-forwarded-host", mapping.hostname);
  requestHeaders.set("x-forwarded-proto", process.env.NODE_ENV === "development" ? "http" : "https");

  const path = request.nextUrl.pathname === "/" ? "" : request.nextUrl.pathname;
  if (
    mapping.redirectToPrimary &&
    mapping.primaryHostname &&
    mapping.primaryHostname !== mapping.hostname
  ) {
    const target = new URL(request.url);
    target.hostname = mapping.primaryHostname;
    target.protocol = process.env.NODE_ENV === "development" ? "http:" : "https:";
    target.port = "";
    return NextResponse.redirect(target, 308);
  }

  const matchedRedirect = await resolvePublicRedirectForPath(mapping.schoolId, request.nextUrl.pathname);
  if (matchedRedirect) {
    const dest = matchedRedirect.destination.startsWith("/")
      ? new URL(matchedRedirect.destination, request.url)
      : new URL(matchedRedirect.destination);
    return NextResponse.redirect(dest, matchedRedirect.statusCode);
  }

  return NextResponse.rewrite(new URL(`/sites/${mapping.schoolSlug}${path}`, request.url), {
    request: { headers: requestHeaders },
  });
}
