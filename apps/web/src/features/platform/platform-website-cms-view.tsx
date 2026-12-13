import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { allPhase14PageTypes } from "@arclivo/cms";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformWebsiteCmsSummary } from "@/server/cms/cms.service";
import { CmsServiceError } from "@/server/cms/cms-auth";

export type PlatformCmsViewSection = "cms" | "pages" | "content" | "approvals";

export async function PlatformWebsiteCmsView({
  websiteId,
  section,
}: {
  websiteId: string;
  section: PlatformCmsViewSection;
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
      const summary = await listPlatformWebsiteCmsSummary(actor, websiteId);
      const inReviewEntries = summary.entries.filter((entry) => String(entry.status) === "IN_REVIEW");

      return function renderView() { return (
        <PageContainer className="space-y-6">
          <PageHeader
            eyebrow="Platform Website CMS Oversight"
            title={`${summary.website.name} — ${section === "cms" ? "CMS Overview" : section === "pages" ? "Dynamic Page Registry" : section === "content" ? "Public CMS Content Metadata" : "Approval Queue Oversight"}`}
            description="Platform administrators and designers inspect public website structure and CMS workflow state only. Applicant PII, resumes, and guardian enquiries remain strictly tenant-restricted."
            actions={
              <div className="flex flex-wrap gap-2">
                <Link href={`/admin/websites/${summary.website.id}`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                  Back to Website Overview
                </Link>
                <Link href={`/admin/websites/${summary.website.id}/cms`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                  CMS Overview
                </Link>
                <Link href={`/admin/websites/${summary.website.id}/pages`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                  Pages ({summary.pages.length})
                </Link>
                <Link href={`/admin/websites/${summary.website.id}/content`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                  Content ({summary.entries.length})
                </Link>
                <Link href={`/admin/websites/${summary.website.id}/approvals`} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted">
                  Pending Approvals ({inReviewEntries.length})
                </Link>
              </div>
            }
          />

          {(section === "cms" || section === "pages") ? (
            <Card>
              <CardHeader>
                <CardTitle>Configured Website Pages &amp; 26 Canonical Page Types</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {summary.pages.map((page) => (
                    <div key={page.id} className="rounded border border-border p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{page.title}</span>
                        <Badge variant="outline">{page.status}</Badge>
                      </div>
                      <p className="font-mono text-muted-foreground">/{page.slug} · {page.pageType} · {page.layout}</p>
                    </div>
                  ))}
                </div>
                <div className="border-t border-border pt-3">
                  <p className="font-medium mb-2">Platform-Registered Public Page Types ({allPhase14PageTypes.length})</p>
                  <div className="flex flex-wrap gap-1.5">
                    {allPhase14PageTypes.map((def) => (
                      <Badge key={def.type} variant="secondary">
                        /{def.defaultSlug || "home"} ({def.defaultTitle})
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {(section === "cms" || section === "content" || section === "approvals") ? (
            <Card>
              <CardHeader>
                <CardTitle>
                  {section === "approvals"
                    ? `Entries Awaiting Review (${inReviewEntries.length})`
                    : `Public CMS Entries (${summary.entries.length})`}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs">
                <div className="divide-y divide-border/50">
                  {(section === "approvals" ? inReviewEntries : summary.entries).map((entry) => (
                    <div key={String(entry.id)} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <div>
                        <p className="font-medium">{String(entry.title ?? "")}</p>
                        <p className="text-muted-foreground">{String(entry.module_key ?? "")} · locale: {String(entry.locale ?? "en")}</p>
                      </div>
                      <Badge variant={String(entry.status) === "APPROVED" ? "success" : "secondary"}>
                        {String(entry.status ?? "DRAFT")}
                      </Badge>
                    </div>
                  ))}
                  {(section === "approvals" ? inReviewEntries : summary.entries).length === 0 ? (
                    <p className="py-4 text-muted-foreground">No entries recorded in this view.</p>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ) : null}
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof CmsServiceError && error.status === 403) {
        return function renderView() { return (
          <PageContainer>
            <AccessDeniedState />
          </PageContainer>
        ); };
      }
      return function renderView() { return (
        <PageContainer>
          <InlineAlert variant="error" title="Unable to inspect website CMS structure">
            {error instanceof Error ? error.message : "Platform CMS error"}
          </InlineAlert>
        </PageContainer>
      ); };
    }
  })();
  return render();
}
