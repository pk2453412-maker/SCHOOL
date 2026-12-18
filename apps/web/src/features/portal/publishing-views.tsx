import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDeniedState, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { getEffectivePermissions } from "@arclivo/permissions/server";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  auditWebsiteDocumentQuality,
  compareWebsiteReleases,
  generateSchoolRobotsTxt,
  type ReleaseComparisonDiff,
  type ReleaseSnapshot,
  type SeoAuditReport,
  type WebsiteRedirectRule,
} from "@arclivo/website-builder";
import { assembleReleaseSnapshotFromDatabase } from "@/server/website-snapshot";
import type { ReleaseHistoryRow } from "@arclivo/website-builder/publishing-ui";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { WebsitePublishingError } from "@/server/publishing/publishing-auth";
import {
  getWebsiteReleaseDetail,
  listWebsiteReleasesAndStatus,
} from "@/server/publishing/publication.service";
import { getWebsiteSeoConfiguration } from "@/server/publishing/seo.service";
import { getWebsiteAnalyticsDashboardData } from "@/server/publishing/analytics.service";
import { SchoolWebsiteShell } from "@/components/website-builder/SchoolWebsiteShell";
import {
  WebsitePublishingPortalClient,
  type PublishingPortalClientProps,
  type PublishingPortalMode,
} from "@/components/publishing/WebsitePublishingPortalClient";

type PortalBasePath = "/website" | "/portal/website";

function serializeDate(v: unknown): string | null {
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "string") return v;
  return null;
}

export async function loadPublishingClientProps(params: {
  mode: PublishingPortalMode;
  websiteId: string;
  schoolName: string;
  currentUserId: string;
  baseRoutePrefix: string;
  releaseId?: string;
  schoolId?: string;
}): Promise<PublishingPortalClientProps> {
  const { mode, websiteId, schoolName, currentUserId, baseRoutePrefix, releaseId, schoolId } = params;
  const props: PublishingPortalClientProps = {
    mode,
    websiteId,
    websiteName: schoolName,
    schoolName,
    publicationStatus: "UNPUBLISHED",
    primaryHostname: null,
    currentUserId,
    baseRoutePrefix,
  };

  if (mode === "publishing" || mode === "versions") {
    const statusData = await listWebsiteReleasesAndStatus(websiteId);
    const activeId = statusData.website?.publishedReleaseId ?? null;
    props.websiteName = statusData.website?.name ?? schoolName;
    props.publicationStatus = statusData.website?.publicationStatus ?? "UNPUBLISHED";
    props.primaryHostname = statusData.website?.primaryDomain?.hostname ?? null;

    const mappedReleases: ReleaseHistoryRow[] = statusData.releases.map((r) => {
      const snap = r.snapshot as { pages?: unknown[] } | undefined;
      return {
        id: String(r.id),
        version: Number(r.version ?? 1),
        label: r.label ? String(r.label) : null,
        changeSummary: r.change_summary ? String(r.change_summary) : null,
        status: String(r.status ?? "DRAFT"),
        pageCount: Array.isArray(snap?.pages) ? snap.pages.length : 0,
        createdBy: r.created_by ? String(r.created_by) : null,
        approvedBy: r.approved_by ? String(r.approved_by) : null,
        publishedBy: r.published_by ? String(r.published_by) : null,
        publishedAt: serializeDate(r.published_at),
        createdAt: serializeDate(r.created_at) ?? new Date().toISOString(),
        isActivePublished: String(r.id) === activeId,
      };
    });
    props.releases = mappedReleases;
    props.activeRelease = mappedReleases.find((r) => r.isActivePublished) ?? null;
    props.candidateRelease =
      mappedReleases.find((r) => !r.isActivePublished && r.status !== "SUPERSEDED" && r.status !== "ARCHIVED") ??
      mappedReleases[0] ??
      null;
    const latestApproval = statusData.approvals.find((a) => String(a.release_id) === props.candidateRelease?.id);
    props.submittedByUserId = latestApproval?.submitted_by ? String(latestApproval.submitted_by) : null;
    props.events = statusData.events.map((e) => ({
      id: String(e.id),
      eventType: String(e.event_type),
      actorId: e.actor_id ? String(e.actor_id) : null,
      reason: e.reason ? String(e.reason) : null,
      createdAt: serializeDate(e.created_at) ?? new Date().toISOString(),
    }));
    props.latestHealth = statusData.latestHealth
      ? {
          releaseActivated: Boolean(statusData.latestHealth.release_activated),
          routingAvailable: Boolean(statusData.latestHealth.routing_available),
          httpsVerified: Boolean(statusData.latestHealth.https_verified),
          healthChecksOk: Boolean(statusData.latestHealth.health_checks_ok),
          checkedAt: serializeDate(statusData.latestHealth.checked_at),
          activeReleaseLabel: props.activeRelease ? `v${props.activeRelease.version}` : null,
          primaryHostname: props.primaryHostname,
        }
      : null;

    if (schoolId) {
      const draftAssembled = await withTenantTransaction(
        getPrismaClient(),
        { schoolId, actorId: currentUserId },
        async (tx) => assembleReleaseSnapshotFromDatabase(tx, { schoolId, includeDraftPages: true }),
      ).catch(() => null);
      if (draftAssembled?.snapshot) {
        props.qualityReport = auditWebsiteDocumentQuality({
          snapshot: draftAssembled.snapshot,
          canonicalHostname: props.primaryHostname,
          websitePublished: props.publicationStatus === "PUBLISHED",
          allowSearchIndexing: true,
        });
        const activeRaw = statusData.releases.find((r) => String(r.id) === activeId);
        const activeSnapshot = activeRaw?.snapshot as ReleaseSnapshot | undefined;
        if (activeSnapshot) {
          props.draftDiff = compareWebsiteReleases(activeSnapshot, draftAssembled.snapshot);
        }
      }
    }
  } else if (mode === "version-detail" && releaseId) {
    const detail = await getWebsiteReleaseDetail(websiteId, releaseId);
    const snap = detail.release.snapshot as { pages?: unknown[] } | undefined;
    props.selectedRelease = {
      id: String(detail.release.id),
      version: Number(detail.release.version ?? 1),
      label: detail.release.label ? String(detail.release.label) : null,
      changeSummary: detail.release.change_summary ? String(detail.release.change_summary) : null,
      status: String(detail.release.status ?? "DRAFT"),
      pageCount: Array.isArray(snap?.pages) ? snap.pages.length : 0,
      publishedAt: serializeDate(detail.release.published_at),
      createdAt: serializeDate(detail.release.created_at) ?? new Date().toISOString(),
    };
    props.comparison = detail.comparison as ReleaseComparisonDiff | null;
  } else if (mode.startsWith("seo")) {
    const seo = await getWebsiteSeoConfiguration(websiteId);
    props.websiteName = seo.website?.name ?? schoolName;
    props.primaryHostname = seo.website?.primaryDomain?.hostname ?? null;
    props.seoSettings = seo.seoSettings
      ? {
          display_title: seo.seoSettings.display_title ? String(seo.seoSettings.display_title) : "",
          default_description: seo.seoSettings.default_description ? String(seo.seoSettings.default_description) : "",
          allow_search_indexing: seo.seoSettings.allow_search_indexing !== false,
        }
      : null;
    props.seoPages = seo.pages;
    props.sitemapXmlPreview = seo.sitemapXmlPreview;
    props.robotsTxtPreview = generateSchoolRobotsTxt({
      canonicalHostname: props.primaryHostname,
      websitePublished: seo.website?.publicationStatus === "PUBLISHED",
      allowSearchIndexing: seo.seoSettings?.allow_search_indexing !== false,
    });
    if (schoolId) {
      const draftAssembled = await withTenantTransaction(
        getPrismaClient(),
        { schoolId, actorId: currentUserId },
        async (tx) => assembleReleaseSnapshotFromDatabase(tx, { schoolId, includeDraftPages: true }),
      ).catch(() => null);
      if (draftAssembled?.snapshot) {
        props.qualityReport = auditWebsiteDocumentQuality({
          snapshot: draftAssembled.snapshot,
          canonicalHostname: props.primaryHostname,
          websitePublished: seo.website?.publicationStatus === "PUBLISHED",
          allowSearchIndexing: seo.seoSettings?.allow_search_indexing !== false,
        });
      }
    }
    props.redirects = seo.redirects.map((r) => ({
      id: String(r.id),
      sourcePath: String(r.source_path),
      destination: String(r.destination),
      statusCode: Number(r.status_code ?? 301) as WebsiteRedirectRule["statusCode"],
      isEnabled: Boolean(r.is_enabled),
      reason: r.reason ? String(r.reason) : null,
    }));
    props.verifications = seo.verificationRows.map((v) => ({
      id: String(v.id),
      provider: String(v.provider),
      method: String(v.method),
      verificationToken: String(v.verification_token),
      status: String(v.status ?? "CONFIGURED"),
    }));
    if (seo.latestAudit) {
      props.latestAuditReport = {
        score: Number(seo.latestAudit.score ?? 0),
        categoryScores: (seo.latestAudit.category_scores as SeoAuditReport["categoryScores"]) ?? ({} as never),
        blockingErrors: Number(seo.latestAudit.blocking_errors ?? 0),
        warningsCount: Number(seo.latestAudit.warnings_count ?? 0),
        passedChecks: Number(seo.latestAudit.passed_checks ?? 0),
        findings: seo.latestAuditFindings.map((f) => ({
          category: String(f.category ?? "technical") as SeoAuditReport["findings"][number]["category"],
          severity: String(f.severity ?? "warning") as SeoAuditReport["findings"][number]["severity"],
          code: String(f.code ?? ""),
          pageSlug: f.page_slug ? String(f.page_slug) : undefined,
          message: String(f.message ?? ""),
          remediation: String(f.remediation ?? ""),
        })),
      };
    }
  } else if (mode === "analytics") {
    const analytics = await getWebsiteAnalyticsDashboardData(websiteId, 30);
    props.analyticsSummary = analytics.summary;
    props.analyticsEnabled = analytics.analyticsEnabled;
    props.enrichedAnalytics = analytics;
  }

  return props;
}

export async function SchoolPublishingView({
  mode,
  basePath = "/portal/website",
  releaseId,
}: {
  mode: PublishingPortalMode;
  basePath?: PortalBasePath;
  releaseId?: string;
}) {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) {
    return (
      <PageContainer>
        <AccessDeniedState />
      </PageContainer>
    );
  }

  const grants = await getEffectivePermissions(actor).catch(() => []);
  const permissions = grants.map((g) => g.permissionKey);

  const render = await (async () => {
    try {
      const websiteMeta = await withTenantTransaction(
        getPrismaClient(),
        { schoolId: actor.schoolId, actorId: actor.userId },
        async (tx) =>
          tx.website.findUnique({
            where: { schoolId: actor.schoolId! },
            include: { school: { select: { name: true } } },
          }),
      );
      if (!websiteMeta) {
        return function renderView() { return (
          <SchoolWebsiteShell basePath={basePath} permissions={permissions.length ? permissions : undefined}>
            <PageContainer>
              <InlineAlert variant="warning" title="Website not initialized">
                Create your website draft in Visual Builder or Appearance before managing releases or SEO.
              </InlineAlert>
            </PageContainer>
          </SchoolWebsiteShell>
        ); };
      }

      const clientProps = await loadPublishingClientProps({
        mode,
        websiteId: websiteMeta.id,
        schoolName: websiteMeta.school.name,
        currentUserId: actor.userId,
        baseRoutePrefix: basePath,
        releaseId,
        schoolId: actor.schoolId,
      });

      return function renderView() { return (
        <SchoolWebsiteShell basePath={basePath} permissions={permissions.length ? permissions : undefined}>
          <PageContainer className="space-y-6">
            <PageHeader
              eyebrow="Website Publishing & Technical SEO"
              title={websiteMeta.name}
              description="Immutable releases, pre-publish verification, rollbacks, sitemaps, redirects, SEO audits, and aggregate traffic."
              actions={
                <Link
                  href={basePath}
                  className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted"
                >
                  Website Studio
                </Link>
              }
            />
            <WebsitePublishingPortalClient {...clientProps} />
          </PageContainer>
        </SchoolWebsiteShell>
      ); };
    } catch (error) {
      if (error instanceof WebsitePublishingError && error.status === 403) {
        return function renderView() { return (
          <SchoolWebsiteShell basePath={basePath} permissions={permissions.length ? permissions : undefined}>
            <PageContainer>
              <AccessDeniedState />
            </PageContainer>
          </SchoolWebsiteShell>
        ); };
      }
      return function renderView() { return (
        <SchoolWebsiteShell basePath={basePath} permissions={permissions.length ? permissions : undefined}>
          <PageContainer>
            <InlineAlert variant="error" title="Publishing view unavailable">
              {error instanceof Error ? error.message : "Failed to load website publishing details."}
            </InlineAlert>
          </PageContainer>
        </SchoolWebsiteShell>
      ); };
    }
  })();
  return render();
}

export function resolvePortalSeoRoute(slug?: readonly string[]): PublishingPortalMode | null {
  const parts = (slug ?? []).filter(Boolean);
  if (parts.length === 0) return "seo";
  if (parts.length === 1) {
    const map: Record<string, PublishingPortalMode> = {
      pages: "seo-pages",
      audit: "seo-audit",
      redirects: "seo-redirects",
      verification: "seo-verification",
    };
    return map[parts[0]!] ?? null;
  }
  return null;
}

export async function SchoolSeoCatchAllView({
  basePath,
  slug,
}: {
  basePath: PortalBasePath;
  slug?: string[];
}) {
  const mode = resolvePortalSeoRoute(slug);
  if (!mode) notFound();
  return <SchoolPublishingView basePath={basePath} mode={mode} />;
}
