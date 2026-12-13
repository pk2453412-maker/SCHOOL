import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformPublishingControlCenter } from "@/server/publishing/publication.service";
import { WebsitePublishingError } from "@/server/publishing/publishing-auth";
import { loadPublishingClientProps } from "@/features/portal/publishing-views";
import {
  WebsitePublishingPortalClient,
  type PublishingPortalMode,
} from "@/components/publishing/WebsitePublishingPortalClient";

export async function PlatformWebsitePublishingView({
  websiteId,
  mode,
}: {
  websiteId: string;
  mode: PublishingPortalMode;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) {
    return (
      <PageContainer>
        <AccessDeniedState />
      </PageContainer>
    );
  }

  const render = await (async () => {
    try {
      const props = await loadPublishingClientProps({
        mode,
        websiteId,
        schoolName: "School Website",
        currentUserId: actor.userId,
        baseRoutePrefix: `/admin/websites/${websiteId}`,
      });

      return function renderView() { return (
        <PageContainer className="space-y-6">
          <PageHeader
            eyebrow="Platform Website Publishing & SEO"
            title={`${props.websiteName}`}
            description="Centralized publication control, approval workflow, release history, technical SEO, and analytics oversight."
            actions={
              <div className="flex flex-wrap gap-2">
                <Link href={`/admin/websites/${websiteId}`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                  Overview
                </Link>
                <Link href={`/admin/websites/${websiteId}/publishing`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                  Publishing
                </Link>
                <Link href={`/admin/websites/${websiteId}/versions`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                  Versions
                </Link>
                <Link href={`/admin/websites/${websiteId}/seo`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                  SEO
                </Link>
                <Link href={`/admin/websites/${websiteId}/analytics`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                  Analytics
                </Link>
              </div>
            }
          />
          <WebsitePublishingPortalClient {...props} />
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof WebsitePublishingError && error.status === 403) {
        return function renderView() { return (
          <PageContainer>
            <AccessDeniedState />
          </PageContainer>
        ); };
      }
      return function renderView() { return (
        <PageContainer>
          <InlineAlert variant="error" title="Unable to load website publishing console">
            {error instanceof Error ? error.message : "Platform publishing error."}
          </InlineAlert>
        </PageContainer>
      ); };
    }
  })();
  return render();
}

export async function PlatformGlobalPublishingCenterView({
  section,
}: {
  section: "queue" | "history" | "scheduled" | "seo-issues";
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) {
    return (
      <PageContainer>
        <AccessDeniedState />
      </PageContainer>
    );
  }

  const render = await (async () => {
    try {
      const data = await listPlatformPublishingControlCenter();
      const titles: Record<typeof section, string> = {
        queue: "Platform Publication Approval Queue",
        history: "Platform Publication & Rollback History",
        scheduled: "Scheduled School Website Publications",
        "seo-issues": "Cross-School SEO Audit Findings",
      };

      return function renderView() { return (
        <PageContainer className="space-y-6">
          <PageHeader
            eyebrow="Super Admin Publishing Control Center"
            title={titles[section]}
            description="Monitor school releases awaiting approval, scheduled jobs, historical releases, and SEO readiness."
            actions={
              <Link href="/admin/websites" className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                All Websites ({data.websites.length})
              </Link>
            }
          />

          {section === "queue" ? (
            <Card>
              <CardHeader><CardTitle>Pending Release Approvals ({data.queueApprovals.length})</CardTitle></CardHeader>
              <CardContent className="text-xs space-y-2">
                {data.queueApprovals.length === 0 ? (
                  <p className="text-muted-foreground">No pending website release approvals.</p>
                ) : (
                  data.queueApprovals.map((item) => (
                    <div key={String(item.id)} className="flex items-center justify-between border-b border-border/50 py-2">
                      <span><strong>{String(item.school_name)}</strong> · Release v{String(item.release_version)}</span>
                      <Link href={`/admin/websites/${String(item.website_id)}/publishing`} className="rounded border border-border px-2.5 py-1 hover:bg-muted">
                        Inspect &amp; Decide
                      </Link>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          ) : null}

          {section === "history" ? (
            <Card>
              <CardHeader><CardTitle>Recent Publication Lifecycle Events ({data.recentEvents.length})</CardTitle></CardHeader>
              <CardContent className="text-xs space-y-2">
                {data.recentEvents.map((ev) => (
                  <div key={String(ev.id)} className="flex items-center justify-between border-b border-border/50 py-2">
                    <div>
                      <p className="font-semibold">{String(ev.school_name)} — {String(ev.event_type)}</p>
                      {ev.reason ? <p className="text-muted-foreground">{String(ev.reason)}</p> : null}
                    </div>
                    <Link href={`/admin/websites/${String(ev.website_id)}/versions`} className="underline text-primary">
                      Versions
                    </Link>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {section === "scheduled" ? (
            <Card>
              <CardHeader><CardTitle>Scheduled Releases ({data.schedules.length})</CardTitle></CardHeader>
              <CardContent className="text-xs space-y-2">
                {data.schedules.map((sc) => (
                  <div key={String(sc.id)} className="flex items-center justify-between border-b border-border/50 py-2">
                    <span>{String(sc.school_name)} · Release v{String(sc.release_version)} ({String(sc.timezone)})</span>
                    <Badge variant="outline">{String(sc.status)}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {section === "seo-issues" ? (
            <Card>
              <CardHeader><CardTitle>Websites with SEO Audit Findings ({data.seoAuditIssues.length})</CardTitle></CardHeader>
              <CardContent className="text-xs space-y-2">
                {data.seoAuditIssues.map((au) => (
                  <div key={String(au.id)} className="flex items-center justify-between border-b border-border/50 py-2">
                    <span>{String(au.school_name)} — Score {String(au.score)}/100 ({String(au.blocking_errors)} blocking, {String(au.warnings_count)} warnings)</span>
                    <Link href={`/admin/websites/${String(au.website_id)}/seo`} className="underline text-primary">
                      Inspect SEO
                    </Link>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof WebsitePublishingError && error.status === 403) {
        return function renderView() { return (
          <PageContainer>
            <AccessDeniedState />
          </PageContainer>
        ); };
      }
      return function renderView() { return (
        <PageContainer>
          <InlineAlert variant="error" title="Control center unavailable">
            {error instanceof Error ? error.message : "Failed to load global publishing view."}
          </InlineAlert>
        </PageContainer>
      ); };
    }
  })();
  return render();
}
