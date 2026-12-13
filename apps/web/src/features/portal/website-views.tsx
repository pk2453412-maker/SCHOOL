import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { websiteNavigationSchema, type WebsiteSectionConfig } from "@arclivo/website-builder";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  getSchoolWebsiteConfiguration,
  SchoolWebsiteError,
} from "@/server/school/school-website.service";
import { listSchoolWebsiteMedia } from "@/server/school/website-media.service";
import { SchoolWebsiteShell } from "@/components/website-builder/SchoolWebsiteShell";
import { WebsiteAppearanceWorkbench } from "@/components/website-builder/WebsiteAppearanceWorkbench";
import { WebsitePagesWorkbench, type WebsitePageItem } from "@/components/website-builder/WebsitePagesWorkbench";
import { TemplateGalleryBrowser } from "@/components/website-builder/TemplateGalleryBrowser";
import { WebsitePreviewToolbar } from "@/components/website-builder/WebsitePreviewToolbar";
import { WebsiteReleaseActions } from "@/components/website-builder/WebsiteReleaseActions";
import { extractWebsiteWorkbenchDefaults } from "@/components/website-builder/workbench-helpers";

type PortalBasePath = "/website" | "/portal/website";

export async function SchoolWebsiteOverviewView({ basePath = "/website" }: { basePath?: PortalBasePath }) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;

  const render = await (async () => {
    try {
      const config = await getSchoolWebsiteConfiguration(actor);
      const website = config.website;
      const latestDraft = website?.releases.find((r) => r.status === "DRAFT") ?? null;

return function renderWebsiteView() { return (
        <SchoolWebsiteShell basePath={basePath}>
          <PageContainer className="space-y-6">
            <PageHeader
              eyebrow="School Website Studio"
              title={website?.name ?? "School website"}
              description="Manage website templates, theme tokens, pages, approved public media, and release snapshots."
              actions={
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`${basePath}/builder`}
                    className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
                  >
                    Open Visual Builder
                  </Link>
                  <Link
                    href={`${basePath}/appearance`}
                    className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
                  >
                    Customize Design
                  </Link>
                  <Link
                    href={`${basePath}/preview`}
                    className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
                  >
                    Preview Website
                  </Link>
                </div>
              }
            />

            {config.entitlements.readOnlyDueToBilling ? (
              <InlineAlert
                variant="warning"
                title="Subscription read-only status"
                description="Existing website content is preserved, but publishing new changes requires an active or trial subscription with website builder entitlement."
              />
            ) : null}

            <div className="grid gap-3 md:grid-cols-4">
              <Card>
                <CardHeader><CardTitle>Template</CardTitle></CardHeader>
                <CardContent>
                  <p className="font-medium">{website?.templateKey ?? "modern-premium"} v{website?.templateVersion ?? 1}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle>Pages Used</CardTitle></CardHeader>
                <CardContent>
                  <p className="text-2xl font-semibold">
                    {config.entitlements.usedPages}
                    {config.entitlements.maxPages !== null ? ` / ${config.entitlements.maxPages}` : ""}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle>Publication Status</CardTitle></CardHeader>
                <CardContent>
                  <Badge variant={website?.publicationStatus === "PUBLISHED" ? "success" : "secondary"}>
                    {website?.publicationStatus ?? "UNPUBLISHED"}
                  </Badge>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle>Approved Media</CardTitle></CardHeader>
                <CardContent>
                  <p className="text-2xl font-semibold">{config.mediaCount}</p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader><CardTitle>Connected Domains</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {config.domains.length === 0 ? (
                    <p className="text-muted-foreground">No verified domain is connected yet.</p>
                  ) : (
                    config.domains.map((domain) => (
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
                <CardHeader><CardTitle>Draft &amp; Published Releases</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <WebsiteReleaseActions
                    endpoint="/api/v1/school/website/releases"
                    latestDraftReleaseId={latestDraft?.id ?? null}
                  />
                  <div className="space-y-1 text-xs text-muted-foreground">
                    <p>Active Published Release: {website?.publishedReleaseId ?? "None"}</p>
                    <p>Latest Draft Release: {website?.currentDraftReleaseId ?? "None"}</p>
                    <p>Plan Code: {config.entitlements.planCode ?? "Not assigned"}</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </PageContainer>
        </SchoolWebsiteShell>
      ); };
    } catch (error) {
      if (error instanceof SchoolWebsiteError && error.status === 403) {
return function renderWebsiteView() { return <PageContainer><AccessDeniedState /></PageContainer>; };
      }
      throw error;
    }
  })();
  return render();
}

export async function SchoolWebsiteAppearanceView({ basePath = "/website" }: { basePath?: PortalBasePath }) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;

  const render = await (async () => {
    try {
      const config = await getSchoolWebsiteConfiguration(actor);
      const website = config.website;
      if (!website) {
return function renderWebsiteView() { return <PageContainer><AccessDeniedState /></PageContainer>; };
      }
      const defaults = extractWebsiteWorkbenchDefaults(website);

return function renderWebsiteView() { return (
        <SchoolWebsiteShell basePath={basePath}>
          <PageContainer className="space-y-6">
            <PageHeader
              eyebrow="Website Design"
              title="Website appearance"
              description="Customize colors, typography, layout rhythm, header/footer variants, or switch reusable templates safely."
            />
            <WebsiteAppearanceWorkbench
              mode="school"
              websiteId={website.id}
              schoolName={config.draftSnapshot?.school?.schoolName ?? website.name}
              initialTemplateKey={website.templateKey}
              initialTheme={defaults.theme}
              initialHeaderVariant={defaults.headerVariant}
              initialHeaderAnnouncement={defaults.headerAnnouncement}
              initialHeaderCtaLabel={defaults.headerCtaLabel}
              initialHeaderCtaHref={defaults.headerCtaHref}
              initialFooterVariant={defaults.footerVariant}
              initialFooterDescription={defaults.footerDescription}
              initialFooterCopyright={defaults.footerCopyright}
              initialSnapshot={config.draftSnapshot}
            />
          </PageContainer>
        </SchoolWebsiteShell>
      ); };
    } catch (error) {
      if (error instanceof SchoolWebsiteError && error.status === 403) {
return function renderWebsiteView() { return <PageContainer><AccessDeniedState /></PageContainer>; };
      }
      throw error;
    }
  })();
  return render();
}

export async function SchoolWebsitePagesView({ basePath = "/website" }: { basePath?: PortalBasePath }) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;

  const render = await (async () => {
    try {
      const [config, mediaItems] = await Promise.all([
        getSchoolWebsiteConfiguration(actor),
        listSchoolWebsiteMedia(actor),
      ]);
      const website = config.website;
      if (!website) {
return function renderWebsiteView() { return <PageContainer><AccessDeniedState /></PageContainer>; };
      }

      const mainNavRecord = website.navigation.find((menu) => menu.menuKey === "main");
      const parsedNav = websiteNavigationSchema.safeParse(mainNavRecord?.items ?? []);

      const mappedPages: WebsitePageItem[] = website.pages.map((p) => {
        const contentObj = p.content as { version?: number; sections?: WebsiteSectionConfig[] };
        return {
          id: p.id,
          slug: p.slug,
          title: p.title,
          kind: p.kind,
          pageType: p.pageType,
          layout: p.layout,
          status: p.status,
          seoTitle: p.seoTitle,
          seoDescription: p.seoDescription,
          content: {
            version: contentObj?.version ?? 1,
            sections: Array.isArray(contentObj?.sections) ? contentObj.sections : [],
          },
        };
      });

return function renderWebsiteView() { return (
        <SchoolWebsiteShell basePath={basePath}>
          <PageContainer className="space-y-6">
            <PageHeader
              eyebrow="Content & Navigation"
              title="Website pages, navigation &amp; public media"
              description="Configure page layouts, SEO metadata, navigation links, and privacy-approved public media assets."
            />
            <WebsitePagesWorkbench
              initialPages={mappedPages}
              initialNavigation={parsedNav.success ? parsedNav.data : []}
              initialMedia={mediaItems}
              maxPages={config.entitlements.maxPages}
            />
          </PageContainer>
        </SchoolWebsiteShell>
      ); };
    } catch (error) {
      if (error instanceof SchoolWebsiteError && error.status === 403) {
return function renderWebsiteView() { return <PageContainer><AccessDeniedState /></PageContainer>; };
      }
      throw error;
    }
  })();
  return render();
}

export async function SchoolWebsitePreviewView({ basePath = "/website" }: { basePath?: PortalBasePath }) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;

  const render = await (async () => {
    try {
      const config = await getSchoolWebsiteConfiguration(actor);
return function renderWebsiteView() { return (
        <SchoolWebsiteShell basePath={basePath}>
          <PageContainer className="space-y-6">
            <PageHeader
              eyebrow="Draft Preview"
              title="Responsive Website Preview"
              description="Inspect how your school's draft website renders across desktop, tablet, and small mobile viewports."
            />
            {!config.draftSnapshot ? (
              <Card>
                <CardContent className="py-10 text-sm text-muted-foreground">
                  No valid draft pages are available yet. Apply a template in Appearance first.
                </CardContent>
              </Card>
            ) : (
              <WebsitePreviewToolbar
                snapshot={config.draftSnapshot}
                schoolName={config.draftSnapshot.school?.schoolName ?? config.website?.name ?? "School website"}
                mode="preview"
                previewTokenEndpoint="/api/v1/school/website/preview"
              />
            )}
          </PageContainer>
        </SchoolWebsiteShell>
      ); };
    } catch (error) {
      if (error instanceof SchoolWebsiteError && error.status === 403) {
return function renderWebsiteView() { return <PageContainer><AccessDeniedState /></PageContainer>; };
      }
      throw error;
    }
  })();
  return render();
}

export async function SchoolWebsiteMediaView({ basePath = "/website" }: { basePath?: PortalBasePath }) {
  return <SchoolWebsitePagesView basePath={basePath} />;
}

export async function SchoolWebsiteNavigationView({ basePath = "/website" }: { basePath?: PortalBasePath }) {
  return <SchoolWebsitePagesView basePath={basePath} />;
}

export async function SchoolWebsiteTemplatesView({ basePath = "/website" }: { basePath?: PortalBasePath }) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;

  const render = await (async () => {
    try {
      const config = await getSchoolWebsiteConfiguration(actor);
return function renderWebsiteView() { return (
        <SchoolWebsiteShell basePath={basePath}>
          <PageContainer className="space-y-6">
            <PageHeader
              eyebrow="Template Gallery"
              title="20 Reusable School Website Templates"
              description="Browse categories and palette variations, preview live on desktop or mobile, and safely apply a template to your school draft without affecting the live published website."
            />
            <TemplateGalleryBrowser
              mode="school"
              activeTemplateKey={config.website?.templateKey ?? null}
              applyEndpoint="/api/v1/school/website/apply-template"
              premiumTemplatesEnabled={config.entitlements.premiumTemplatesEnabled}
            />
          </PageContainer>
        </SchoolWebsiteShell>
      ); };
    } catch (error) {
      if (error instanceof SchoolWebsiteError && error.status === 403) {
return function renderWebsiteView() { return <PageContainer><AccessDeniedState /></PageContainer>; };
      }
      throw error;
    }
  })();
  return render();
}
