import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { footerRegistry, headerRegistry, websiteComponentRegistry, websiteTemplateRegistry } from "@arclivo/website-builder";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { PlatformDirectoryFilters } from "@/features/platform/platform-directory-filters";
import { queryStringValue, type PlatformSearchParams } from "@/features/platform/platform-query";
import { listPlatformWebsiteProjects, PlatformWebsiteError } from "@/server/platform/platform-website.service";

export const dynamic = "force-dynamic";

export default async function PlatformWebsitesPage({
  searchParams,
}: {
  searchParams: Promise<PlatformSearchParams>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) {
    return <PageContainer><AccessDeniedState /></PageContainer>;
  }

  const params = await searchParams;
  const search = queryStringValue(params, "search");
  const page = Number(queryStringValue(params, "page") ?? "0") || 0;
  const pageSize = Number(queryStringValue(params, "pageSize") ?? "20") || 20;

  const render = await (async () => {
    try {
      const result = await listPlatformWebsiteProjects(actor, { search, page, pageSize });

      return function renderView() { return (
        <PageContainer className="space-y-6">
          <PageHeader
            eyebrow="Website Design Studio"
            title="School Websites Workspace"
            description="Authorized multi-tenant website studio for templates, responsive layouts, visual page building, and release readiness."
            actions={
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/admin/websites/new"
                  className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
                >
                  Create Website
                </Link>
                <Link
                  href="/admin/websites/components"
                  className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
                >
                  Section Library ({websiteComponentRegistry.length + headerRegistry.length + footerRegistry.length})
                </Link>
                <Link
                  href="/admin/websites/templates"
                  className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
                >
                  Template Gallery ({websiteTemplateRegistry.length})
                </Link>
              </div>
            }
          />

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-xs font-medium text-muted-foreground">Authorized Websites</CardTitle></CardHeader>
              <CardContent><p className="text-2xl font-bold">{result.total}</p></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-xs font-medium text-muted-foreground">Published / Unpublished</CardTitle></CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">
                  {result.statusCounts.published} <span className="text-sm font-normal text-muted-foreground">/ {result.statusCounts.unpublished} unpublished</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{result.statusCounts.suspended} suspended</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-xs font-medium text-muted-foreground">Configured pages</CardTitle></CardHeader>
              <CardContent><p className="text-2xl font-bold">{result.totalConfiguredPages}</p></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-xs font-medium text-muted-foreground">Design Assets Catalog</CardTitle></CardHeader>
              <CardContent>
                <p className="text-sm font-semibold">
                  {websiteTemplateRegistry.length} templates · {headerRegistry.length} headers · {footerRegistry.length} footers
                </p>
              </CardContent>
            </Card>
          </div>

          <PlatformDirectoryFilters search={search} />

          {result.items.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No school websites match your search or designer assignment scope.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {result.items.map((website) => {
                const school = website.school as typeof website.school | null;
                const primaryDomain = school?.domains[0]?.normalizedHostname ?? null;
                return (
                  <Card key={website.id}>
                    <CardHeader className="flex-row items-start justify-between gap-3">
                      <div>
                        <CardTitle>{school?.name ?? website.name}</CardTitle>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {website.name} · {school?.slug ?? "School details unavailable"}
                        </p>
                      </div>
                      <Badge
                        variant={
                          website.publicationStatus === "PUBLISHED"
                            ? "success"
                            : website.publicationStatus === "SUSPENDED"
                              ? "destructive"
                              : "secondary"
                        }
                      >
                        {website.publicationStatus}
                      </Badge>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                        <p>Template: <strong className="text-foreground">{website.templateKey} v{website.templateVersion}</strong></p>
                        <p>Pages: <strong className="text-foreground">{website._count.pages}</strong></p>
                        <p>Releases: <strong className="text-foreground">{website._count.releases}</strong></p>
                        <p>Domain: <strong className="text-foreground">{primaryDomain ?? "Not configured"}</strong></p>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Link
                          href={`/admin/websites/${website.id}/builder`}
                          className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground"
                        >
                          Visual Builder
                        </Link>
                        <Link
                          href={`/admin/websites/${website.id}`}
                          className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
                        >
                          Overview
                        </Link>
                        <Link
                          href={`/admin/websites/${website.id}/configuration`}
                          className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
                        >
                          Theme &amp; Layout
                        </Link>
                        <Link
                          href={`/admin/websites/${website.id}/preview`}
                          className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
                        >
                          Responsive Preview
                        </Link>
                        <Link
                          href={`/admin/websites/${website.id}/seo`}
                          className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
                        >
                          Quality &amp; SEO
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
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
