import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import {
  buildValidatedJsonLdGraph,
  buildVerificationMetaTags,
  buildWebsitePageSeoMetadata,
  isReservedPageSlug,
  normalizePageSlug,
} from "@arclivo/website-builder";
import { resolvePageTypeFromSlug, resolvePublicDynamicRoute } from "@arclivo/cms";
import { PublicCmsDynamicPageView } from "@/components/cms/PublicCmsDynamicPageView";
import { loadPublicCmsContextForSchool, loadPublicGalleryAlbumItems } from "@/server/cms/public-cms.service";
import { resolvePublicDomain } from "@/server/public-domain.service";
import { loadPublishedWebsite } from "@/server/public-website.service";
import { loadPublicPageSeoContext } from "@/server/publishing/seo.service";
import { currentSiteSchool } from "@/server/marketing/public-school-guide.service";
import { DashboardLauncher } from "@/features/marketing/product-assistant/DashboardLauncher";
import { portalOrigin } from "@/server/marketing/verified-portal";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ schoolSlug: string; path?: string[] }>;
}): Promise<Metadata> {
  const { schoolSlug, path } = await params;
  const requestHeaders = await headers();
  const hostname = requestHeaders.get("x-arclivo-public-hostname");
  if (!hostname) {
    return { title: "Website unavailable", robots: { index: false, follow: false } };
  }

  const mapping = await resolvePublicDomain(hostname);
  if (!mapping || mapping.schoolSlug !== schoolSlug || mapping.schoolStatus === "SUSPENDED") {
    return { title: "Website unavailable", robots: { index: false, follow: false } };
  }

  const normalizedSlug = normalizePageSlug(path?.join("/") ?? "");
  if (!normalizedSlug.valid || isReservedPageSlug(normalizedSlug.slug)) {
    return { title: "Not found", robots: { index: false, follow: false } };
  }

  const [model, seoCtx] = await Promise.all([
    loadPublishedWebsite(
      mapping.schoolId,
      mapping.schoolName,
      hostname,
      normalizedSlug.slug || "home",
    ),
    loadPublicPageSeoContext(mapping.schoolId),
  ]);
  const route = resolvePublicDynamicRoute(path);
  const pageDef = resolvePageTypeFromSlug(route.slug);
  const page = model.snapshot?.pages.find((candidate) =>
    normalizedSlug.slug === ""
      ? candidate.kind === "HOME" || normalizePageSlug(candidate.slug).slug === ""
      : normalizePageSlug(candidate.slug).slug === normalizedSlug.slug,
  );

  if (!page && !pageDef && route.kind === "standard-page") {
    return { title: "Not found", robots: { index: false, follow: false } };
  }

  const pageSeoOverride = page
    ? seoCtx.pageSeoRows.find((row) => String(row.website_page_id) === page.id)
    : undefined;
  const verificationTags = buildVerificationMetaTags(
    seoCtx.verifications.map((v) => ({
      provider: v.provider,
      method: v.method,
      verificationToken: v.verification_token,
    })),
  );
  const siteTitleTemplate = seoCtx.settings?.title_template ? String(seoCtx.settings.title_template) : null;
  const siteDesc = seoCtx.settings?.default_description ? String(seoCtx.settings.default_description) : null;
  const allowSiteIndexing = seoCtx.settings?.allow_search_indexing !== false && mapping.websitePublished;

  const seo = buildWebsitePageSeoMetadata({
    schoolName: mapping.schoolName,
    websiteName: (seoCtx.settings?.display_title ? String(seoCtx.settings.display_title) : null) ?? model.snapshot?.website.name ?? mapping.schoolName,
    defaultLocale: model.snapshot?.website.defaultLocale ?? "en",
    canonicalHostname: mapping.primaryHostname ?? hostname,
    page,
    media: model.snapshot?.media,
    mode: model.mode,
    protocol: process.env.NODE_ENV === "development" ? "http" : "https",
    titleTemplate: siteTitleTemplate,
    defaultDescription: siteDesc,
    defaultOgImageAssetId: seoCtx.settings?.default_og_image_asset_id ? String(seoCtx.settings.default_og_image_asset_id) : null,
    allowSearchIndexing: allowSiteIndexing,
    pageNoIndex: Boolean(pageSeoOverride?.no_index),
    verificationTags,
  });

  const websiteDisplayName = model.snapshot?.website.name ?? mapping.schoolName;
  const resolvedTitle = page ? seo.title : pageDef ? `${pageDef.defaultTitle} | ${websiteDisplayName}` : seo.title;
  const resolvedDescription = page ? seo.description : pageDef ? pageDef.description : seo.description;

  return {
    title: resolvedTitle,
    description: resolvedDescription,
    ...(seo.canonicalUrl
      ? {
          alternates: {
            canonical: seo.canonicalUrl,
            ...(Object.keys(seo.alternatesLanguages).length > 0 ? { languages: seo.alternatesLanguages } : {}),
          },
        }
      : {}),
    ...(Object.keys(seo.verificationTags).length > 0
      ? {
          verification: {
            ...(seo.verificationTags["google-site-verification"] ? { google: seo.verificationTags["google-site-verification"] } : {}),
            ...(seo.verificationTags["msvalidate.01"] ? { other: { "msvalidate.01": seo.verificationTags["msvalidate.01"] } } : {}),
          },
        }
      : {}),
    openGraph: {
      ...seo.openGraph,
      title: resolvedTitle,
      description: resolvedDescription,
    },
    robots: seo.robots,
  };
}

export default async function PublicSchoolTenantPage({
  params,
}: {
  params: Promise<{ schoolSlug: string; path?: string[] }>;
}) {
  const { schoolSlug, path } = await params;
  const requestHeaders = await headers();
  const category = requestHeaders.get("x-arclivo-host-category");
  const hostname = requestHeaders.get("x-arclivo-public-hostname");
  const resolvedSlug = requestHeaders.get("x-arclivo-public-school-slug");

  if (category !== "SCHOOL_PUBLIC_WEBSITE" || !hostname || resolvedSlug !== schoolSlug) {
    notFound();
  }

  const mapping = await resolvePublicDomain(hostname);
  if (!mapping || mapping.schoolSlug !== schoolSlug) {
    return (
      <PageContainer className="py-16">
        <PageHeader
          title="Website unavailable"
          description="This school domain is not currently active."
        />
      </PageContainer>
    );
  }

  if (mapping.schoolStatus === "SUSPENDED") {
    return (
      <PageContainer className="space-y-5 py-16">
        <PageHeader
          title={mapping.schoolName}
          description="Website temporarily unavailable"
        />
        <Card>
          <CardHeader>
            <CardTitle>Temporarily unavailable</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              This public school website is currently suspended. Please contact the school administration directly for assistance.
            </p>
          </CardContent>
        </Card>
      </PageContainer>
    );
  }

  const normalizedSlug = normalizePageSlug(path?.join("/") ?? "");
  if (!normalizedSlug.valid) {
    notFound();
  }

  if (normalizedSlug.slug === "login") {
    const portalDomain =
      process.env.PORTAL_DOMAIN ?? `portal.${process.env.PLATFORM_DOMAIN ?? "localhost"}`;
    const portalUrl = `${
      process.env.NODE_ENV === "development" ? "http" : "https"
    }://${portalDomain}/login?school=${encodeURIComponent(mapping.schoolSlug)}`;
    return (
      <PageContainer className="space-y-5 py-12">
        <PageHeader
          title={`${mapping.schoolName} — Portal Login`}
          description="Authentication uses the centralized Arclivo School Cloud portal."
        />
        <Card>
          <CardHeader>
            <CardTitle>Continue to school portal</CardTitle>
          </CardHeader>
          <CardContent>
            <a
              className="inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground"
              href={portalUrl}
            >
              Open centralized login
            </a>
          </CardContent>
        </Card>
      </PageContainer>
    );
  }

  if (isReservedPageSlug(normalizedSlug.slug)) {
    notFound();
  }

  if (!mapping.websitePublished) {
    return (
      <PageContainer className="space-y-5 py-16">
        <PageHeader title={mapping.schoolName} description="Public website unpublished" />
        <Card>
          <CardHeader>
            <CardTitle>Website not published yet</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              This verified school domain is reserved, and its public website will appear here once published by the school.
            </p>
          </CardContent>
        </Card>
      </PageContainer>
    );
  }

  const website = await loadPublishedWebsite(
    mapping.schoolId,
    mapping.schoolName,
    hostname,
    normalizedSlug.slug || "home",
  );

  if (!website.snapshot) {
    return (
      <PageContainer className="space-y-5 py-16">
        <PageHeader title={mapping.schoolName} description="Public website" />
        <Card>
          <CardHeader>
            <CardTitle>{mapping.schoolName}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              No published website release is currently available for this verified domain.
            </p>
          </CardContent>
        </Card>
      </PageContainer>
    );
  }

  const route = resolvePublicDynamicRoute(path);
  const pageDef = resolvePageTypeFromSlug(route.slug);
  const pageExists = website.snapshot.pages.some((candidate) =>
    normalizedSlug.slug === ""
      ? candidate.kind === "HOME" || normalizePageSlug(candidate.slug).slug === ""
      : normalizePageSlug(candidate.slug).slug === normalizedSlug.slug,
  );

  const cms = await loadPublicCmsContextForSchool(
    mapping.schoolId,
    website.snapshot.website.defaultLocale ?? "en",
  );

  let albumDetail: { album: Record<string, unknown>; items: Array<Record<string, unknown>> } | null = null;
  if (route.kind === "gallery-album-detail" && route.itemSlug) {
    albumDetail = await loadPublicGalleryAlbumItems(mapping.schoolId, route.itemSlug);
  }

  const routeExists =
    route.kind === "notice-detail"
      ? cms.notices.some((n) => String(n.slug) === route.itemSlug)
      : route.kind === "event-detail"
        ? cms.events.some((e) => String(e.slug) === route.itemSlug)
        : route.kind === "gallery-album-detail"
          ? albumDetail !== null
          : route.kind === "career-detail"
            ? cms.jobOpenings.some((j) => String(j.slug) === route.itemSlug)
            : pageExists || Boolean(pageDef);

  if (!routeExists) {
    notFound();
  }

  const guideSchool =
    mapping.websitePublished && !mapping.isDemoFixture && website.mode === "published" && website.releaseId
      ? await currentSiteSchool(hostname, mapping.schoolId, website.releaseId)
      : undefined;
  const matchedSnapshotPage = website.snapshot.pages.find((candidate) =>
    normalizedSlug.slug === ""
      ? candidate.kind === "HOME" || normalizePageSlug(candidate.slug).slug === ""
      : normalizePageSlug(candidate.slug).slug === normalizedSlug.slug,
  );
  const matchedEvent =
    route.kind === "event-detail"
      ? cms.events.find((e) => String(e.slug) === route.itemSlug)
      : undefined;
  const matchedJob =
    route.kind === "career-detail"
      ? cms.jobOpenings.find((j) => String(j.slug) === route.itemSlug)
      : undefined;

  const jsonLdGraph = buildValidatedJsonLdGraph({
    schoolName: mapping.schoolName,
    canonicalHostname: mapping.primaryHostname ?? hostname,
    defaultLocale: website.snapshot.website.defaultLocale ?? "en",
    pageTitle: matchedSnapshotPage?.title ?? pageDef?.defaultTitle ?? mapping.schoolName,
    pageSlug: route.kind === "standard-page" ? route.slug : path?.join("/") ?? route.slug,
    pageDescription: matchedSnapshotPage?.seoDescription ?? pageDef?.description,
    email: website.snapshot.school?.email ?? null,
    phone: website.snapshot.school?.phone ?? null,
    address: website.snapshot.school?.address ?? null,
    ...(matchedEvent
      ? {
          event: {
            title: String(matchedEvent.title),
            startAt: new Date(String(matchedEvent.start_at)).toISOString(),
            endAt: matchedEvent.end_at ? new Date(String(matchedEvent.end_at)).toISOString() : null,
            venue: matchedEvent.venue ? String(matchedEvent.venue) : null,
            description: matchedEvent.summary ? String(matchedEvent.summary) : undefined,
          },
        }
      : {}),
    ...(matchedJob
      ? {
          jobPosting: {
            title: String(matchedJob.title),
            description: String(matchedJob.description),
            employmentType: String(matchedJob.employment_type ?? "FULL_TIME"),
          },
        }
      : {}),
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLdGraph).replaceAll("<", "\\u003c"),
        }}
      />
      <PublicCmsDynamicPageView
        snapshot={website.snapshot}
        schoolName={mapping.schoolName}
        pathSegments={path}
        context={{
          schoolId: mapping.schoolId,
          websiteId: website.snapshot.website.id,
          hostname,
          canonicalHostname: mapping.primaryHostname ?? hostname,
          releaseId: website.releaseId ?? "published",
          locale: website.snapshot.website.defaultLocale ?? "en",
          mode: "published",
        }}
        cms={cms}
        albumDetail={albumDetail}
      />
      {guideSchool && (
        <DashboardLauncher
          site={guideSchool}
          portalOrigin={portalOrigin}
          marketingOrigin={
            "https://" + (process.env.PLATFORM_MARKETING_DOMAIN ?? process.env.PLATFORM_DOMAIN ?? "localhost")
          }
        />
      )}
    </>
  );
}
