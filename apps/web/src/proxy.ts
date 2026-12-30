import { NextRequest, NextResponse } from "next/server";
import { classifyPlatformHostname } from "@arclivo/domains";
import { readMobilePortalSelection } from "@/features/navigation/mobile-portal-entry";

export const config = {
  // Next's optimizer fetches these public files internally without a Host header.
  matcher: ["/((?!_next/static|_next/image|guide-ocr/|marketing/images/|favicon.ico|robots.txt|sitemap.xml).*)"],
};

function isPrivateIpv4Hostname(hostname: string): boolean {
  const parts = hostname.split(".").map(Number);
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return false;
  }
  return (
    parts[0] === 10 ||
    (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
    (parts[0] === 192 && parts[1] === 168)
  );
}

export async function proxy(request: NextRequest) {
  const loginPath = request.nextUrl.pathname;
  if (["/login", "/admin-login", "/partner-login"].includes(loginPath) && request.nextUrl.search) {
    if (loginPath !== "/login") {
      return NextResponse.redirect(new URL(loginPath, request.url), 307);
    }
    // Preserve validated PWA and mobile portal fields only.
    const login = new URL(loginPath, request.url);
    const schoolCodes = request.nextUrl.searchParams.getAll("schoolCode");
    if (schoolCodes.length === 1 && /^[a-z0-9][a-z0-9_-]{0,31}$/i.test(schoolCodes[0]!)) {
      login.searchParams.set("schoolCode", schoolCodes[0]!);
      const modules = request.nextUrl.searchParams.getAll("portalModule");
      if (modules.length === 1 && readMobilePortalSelection(schoolCodes[0], modules[0])) {
        login.searchParams.set("portalModule", modules[0]!);
      }
    }
    if (login.search !== request.nextUrl.search) return NextResponse.redirect(login, 307);
  }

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
  const isDevLocalIpOrLoopback =
    process.env.NODE_ENV === "development" &&
    (hostname === "127.0.0.1" || hostname === "::1" || isPrivateIpv4Hostname(hostname));
  const resolvedPlatformCategory =
    platformCategory !== "UNKNOWN_HOST"
      ? platformCategory
      : isDevLocalIpOrLoopback
        ? request.nextUrl.pathname.startsWith("/api/")
          ? "API"
          : "MARKETING"
        : "UNKNOWN_HOST";

  if (resolvedPlatformCategory !== "UNKNOWN_HOST") {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-arclivo-host-category", resolvedPlatformCategory);
    requestHeaders.set("x-arclivo-pathname", request.nextUrl.pathname);
    requestHeaders.delete("x-arclivo-public-hostname");
    requestHeaders.delete("x-arclivo-public-school-id");
    requestHeaders.delete("x-arclivo-public-school-slug");
    requestHeaders.delete("x-forwarded-host");
    requestHeaders.set("x-forwarded-host", hostname);
    requestHeaders.set("x-forwarded-proto", process.env.NODE_ENV === "development" ? "http" : "https");
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Allow public school media & public form API endpoints on school domains without rewriting to /sites/*
  if (
    request.nextUrl.pathname.startsWith("/api/public/website-media/") ||
    request.nextUrl.pathname.startsWith("/api/v1/public/") ||
    request.nextUrl.pathname === "/api/v1/mobile/app-update"
  ) {
    const isDevTestHost =
      process.env.NODE_ENV === "development" && hostname.endsWith(".arclivo.test");
    const { resolvePublicDomain } = await import("@/server/public-domain.service");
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
    const { resolvePublicDomain } = await import("@/server/public-domain.service");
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
      if (/^\/verify(?:\/(?:id-card|certificate))?\/?$/.test(path)) {
        return NextResponse.next({ request: { headers: requestHeaders } });
      }
      if (mapping && !mapping.isDemoFixture && /^\/(?:download-app(?:\/(?:android|iphone))?\/?|app\/[^/]+(?:\/.*)?)$/.test(path)) {
        return NextResponse.next({ request: { headers: requestHeaders } });
      }
      return NextResponse.rewrite(new URL(`/sites/${slug}${path}`, request.url), {
        request: { headers: requestHeaders },
      });
    }
  }

  const { resolvePublicDomain } = await import("@/server/public-domain.service");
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
  // An installed PWA keeps its approved origin, including on a verified alias.
  if (/^\/app\/[^/]+(?:\/.*)?$/.test(path)) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }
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

  if (/^\/download-app(?:\/(?:android|iphone))?\/?$/.test(path)) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  if (/^\/verify(?:\/(?:id-card|certificate))?\/?$/.test(path)) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  const { resolvePublicRedirectForPath } = await import("@/server/publishing/seo.service");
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
