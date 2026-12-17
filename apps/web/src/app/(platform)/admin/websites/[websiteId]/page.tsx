import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { auditWebsiteDocumentQuality } from "@arclivo/website-builder";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformWebsiteConfiguration, PlatformWebsiteError } from "@/server/platform/platform-website.service";
import { WebsiteReleaseActions } from "@/components/website-builder/WebsiteReleaseActions";

export const dynamic = "force-dynamic";

export default async function PlatformWebsiteOverviewPage({
  params,
}: {
  params: Promise<{ websiteId: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;

  const render = await (async () => {
    try {
      const { websiteId } = await params;
      const website = await getPlatformWebsiteConfiguration(actor, websiteId);
      const latestDraft = website.releases.find((r) => r.status === "DRAFT") ?? null;
      const qualityReport = website.draftSnapshot
        ? auditWebsiteDocumentQuality({
            snapshot: website.draftSnapshot,
            canonicalHostname: website.school.domains.find((d) => d.isPrimary)?.normalizedHostname ?? null,
          })
        : null;

      return function renderView() { return (
        <PageContainer className="space-y-6">
          <PageHeader
            eyebrow="Platform Website Management"
            title={website.name}
            description={`${website.school.name} (${website.school.slug})`}
            actions={
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/admin/websites/${website.id}/builder`}
                  className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
                >
                  Open Visual Builder
                </Link>
                <Link
                  href={`/admin/websites/${website.id}/media`}
                  className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
                >
                  Media Library
                </Link>
                <Link
                  href={`/admin/websites/${website.id}/configuration`}
                  className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
                >
                  Configure Theme &amp; Layout
                </Link>
                <Link
                  href={`/admin/websites/${website.id}/preview`}
                  className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
                >
                  Open Responsive Preview
                </Link>
                <Link
                  href={`/admin/websites/${website.id}/cms`}
                  className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
                >
                  CMS Oversight
                </Link>
                <Link
                  href={`/admin/websites/${website.id}/publishing`}
                  className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
                >
                  Publishing &amp; Approvals
                </Link>
                <Link
                  href={`/admin/websites/${website.id}/versions`}
                  className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
                >
                  Releases &amp; Rollback
                </Link>
                <Link
                  href={`/admin/websites/${website.id}/seo`}
                  className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
                >
                  SEO &amp; Redirects
                </Link>
                <Link
                  href={`/admin/websites/${website.id}/analytics`}
                  className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
                >
                  Analytics
                </Link>
              </div>
            }
          />

          <div className="grid gap-3 md:grid-cols-4">
            <Card>
              <CardHeader><CardTitle>Publication Status</CardTitle></CardHeader>
              <CardContent>
                <Badge variant={website.publicationStatus === "PUBLISHED" ? "success" : "secondary"}>
                  {website.publicationStatus}
                </Badge>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Active Template</CardTitle></CardHeader>
              <CardContent><p className="font-medium">{website.templateKey} v{website.templateVersion}</p></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Pages Configured</CardTitle></CardHeader>
              <CardContent><p className="text-2xl font-semibold">{website.pages.length}</p></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Releases</CardTitle></CardHeader>
              <CardContent><p className="text-2xl font-semibold">{website.releases.length}</p></CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Release Snapshot &amp; Publication Controls</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <WebsiteReleaseActions
                endpoint={`/api/v1/platform/websites/${website.id}/releases`}
                latestDraftReleaseId={latestDraft?.id ?? null}
              />
              <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                <p>Published Release ID: {website.publishedReleaseId ?? "None (Isolated draft mode)"}</p>
                <p>Draft Release ID: {website.currentDraftReleaseId ?? "Working Draft"}</p>
                <p>Last Updated: {website.updatedAt.toISOString()}</p>
                <p>Default Locale: {website.defaultLocale}</p>
              </div>
            </CardContent>
          </Card>

          {qualityReport ? (
            <Card>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Draft Quality, Accessibility &amp; Responsive Audit</CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Live inspection across {website.pages.length} pages, links, images, and WCAG contrast pairs.
                  </p>
                </div>
                <Link
                  href={`/admin/websites/${website.id}/seo`}
                  className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
                >
                  Open Full SEO &amp; Redirect Center
                </Link>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-muted-foreground">Checks Passed</p>
                    <p className="text-lg font-bold text-emerald-700">{qualityReport.passedChecks} / {qualityReport.totalChecksExecuted}</p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-muted-foreground">Blocking Findings</p>
                    <p className="text-lg font-bold">{qualityReport.blockingCount}</p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-muted-foreground">Warnings</p>
                    <p className="text-lg font-bold">{qualityReport.warningCount}</p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-muted-foreground">Contrast AA</p>
                    <p className="text-lg font-bold">{qualityReport.contrastPassed ? "Pass" : "Review"}</p>
                  </div>
                </div>
                {qualityReport.findings.length > 0 ? (
                  <div className="space-y-1.5">
                    {qualityReport.findings.slice(0, 6).map((f) => (
                      <div key={f.id} className="flex items-start justify-between gap-2 rounded border border-border/80 bg-muted/20 px-3 py-2">
                        <div>
                          <span className="font-semibold">{f.title}:</span>{" "}
                          <span className="text-muted-foreground">{f.message}</span>
                        </div>
                        <Badge variant={f.severity === "blocking" ? "destructive" : "secondary"}>{f.category}</Badge>
                      </div>
                    ))}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Connected Domains</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {website.school.domains.length === 0 ? (
                  <p className="text-muted-foreground">No domains registered for this school yet.</p>
                ) : (
                  website.school.domains.map((domain) => (
                    <div key={domain.id} className="flex items-center justify-between border-b border-border pb-2">
                      <span>{domain.normalizedHostname}</span>
                      <div className="flex items-center gap-2">
                        {domain.isPrimary ? <Badge variant="outline">Primary</Badge> : null}
                        <Badge variant={domain.routingStatus === "ACTIVE" ? "success" : "secondary"}>
                          {domain.routingStatus}
                        </Badge>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Assigned Designers</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {website.designerAssignments.length === 0 ? (
                  <p className="text-muted-foreground">No scoped designers currently assigned (Platform Admins maintain access).</p>
                ) : (
                  website.designerAssignments.map((assignment) => (
                    <div key={assignment.id} className="flex items-center justify-between border-b border-border pb-2">
                      <span>{assignment.platformMembership.user.displayName}</span>
                      <Badge variant="outline">{assignment.platformMembership.type}</Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof PlatformWebsiteError && error.status === 403) {
        return function renderView() { return <PageContainer><AccessDeniedState /></PageContainer>; };
      }
      throw error;
    }
  })();
  return render();
}
