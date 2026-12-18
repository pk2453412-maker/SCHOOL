import Link from "next/link";
import { AccessDeniedState, Card, CardContent, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { websiteNavigationSchema, type WebsiteSectionConfig } from "@arclivo/website-builder";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  getSchoolWebsiteConfiguration,
  SchoolWebsiteError,
} from "@/server/school/school-website.service";
import {
  getSchoolWebsiteOverviewData,
  getSchoolWebsiteSetupContext,
} from "@/server/school/school-website-v2.service";
import { listSchoolWebsiteMedia } from "@/server/school/website-media.service";
import { listSchoolWebsiteMediaLibraryData } from "@/server/school/website-media-v2.service";
import { loadPublicCmsContextForSchool } from "@/server/cms/public-cms.service";
import {
  SchoolWebsiteShell,
  type SchoolWebsiteShellStatus,
} from "@/components/website-builder/SchoolWebsiteShell";
import { WebsiteOverviewDashboard } from "@/components/website-builder/WebsiteOverviewDashboard";
import { WebsiteSetupWizardClient } from "@/components/website-builder/WebsiteSetupWizardClient";
import { WebsiteAppearanceWorkbench } from "@/components/website-builder/WebsiteAppearanceWorkbench";
import { WebsitePagesManagerClient, type ManagedPageItem } from "@/components/website-builder/WebsitePagesManagerClient";
import { HeaderFooterNavigationBuilder } from "@/components/website-builder/HeaderFooterNavigationBuilder";
import { MediaLibraryPortalClient } from "@/components/website-builder/MediaLibraryPortalClient";
import { TemplateGalleryBrowser } from "@/components/website-builder/TemplateGalleryBrowser";
import { WebsitePreviewToolbar } from "@/components/website-builder/WebsitePreviewToolbar";
import { extractWebsiteWorkbenchDefaults } from "@/components/website-builder/workbench-helpers";
import type { HeaderVariant, FooterVariant, WebsiteHeaderConfig, WebsiteFooterConfig } from "@arclivo/website-builder";

type PortalBasePath = "/website" | "/portal/website";

function deriveShellStatusFromConfig(
  config: Awaited<ReturnType<typeof getSchoolWebsiteConfiguration>>,
): SchoolWebsiteShellStatus {
  const website = config.website;
  const pagesCount = website?.pages.length ?? 0;
  const hasWebsite = Boolean(website && (pagesCount > 0 || (website.releases?.length ?? 0) > 0 || website.publishedReleaseId));
  const activeDomain = config.domains.find((d) => d.routingStatus === "ACTIVE") ?? null;
  const isPublished = website?.publicationStatus === "PUBLISHED" && Boolean(website?.publishedReleaseId);
  if (!hasWebsite) {
    return { status: "NOT_CREATED", statusLabel: "Not created", hasWebsite: false };
  }
  if (isPublished && !activeDomain) {
    return { status: "DOMAIN_PENDING", statusLabel: "Domain configuration pending", hasWebsite: true };
  }
  if (isPublished) {
    return {
      status: "PUBLISHED",
      statusLabel: "Published",
      hasWebsite: true,
      primaryHostname: activeDomain?.normalizedHostname ?? null,
      liveUrl: activeDomain
        ? process.env.NODE_ENV === "development"
          ? `http://${activeDomain.normalizedHostname}:3000`
          : `https://${activeDomain.normalizedHostname}`
        : null,
    };
  }
  return { status: "DRAFT", statusLabel: "Draft", hasWebsite: true };
}

export async function SchoolWebsiteOverviewView({ basePath = "/website" }: { basePath?: PortalBasePath }) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;

  const render = await (async () => {
    try {
      const overview = await getSchoolWebsiteOverviewData(actor);
      const shellStatus: SchoolWebsiteShellStatus = {
        status: overview.statusCode,
        statusLabel: overview.statusLabel,
        hasWebsite: overview.hasWebsite,
        liveUrl: overview.liveUrl,
        primaryHostname: overview.activeDomain ?? overview.pendingDomain,
      };

      return function renderWebsiteView() {
        return (
          <SchoolWebsiteShell basePath={basePath} websiteStatus={shellStatus}>
            <PageContainer className="space-y-6">
              <PageHeader
                eyebrow="Website Studio 2.0"
                title={overview.websiteName}
                description="Manage your school's website setup, pages, design, SEO, quality checks, and releases from one workspace."
                actions={
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`${basePath}/setup`}
                      className="inline-flex h-9 items-center rounded-md border border-border bg-card px-3.5 text-sm font-medium hover:bg-muted"
                    >
                      {overview.hasWebsite ? "Setup Wizard" : "Create Website"}
                    </Link>
                    <Link
                      href={`${basePath}/builder`}
                      className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
                    >
                      Open Visual Builder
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
              <WebsiteOverviewDashboard data={overview} basePath={basePath} />
            </PageContainer>
          </SchoolWebsiteShell>
        );
      };
    } catch (error) {
      if (error instanceof SchoolWebsiteError && error.status === 403) {
        return function renderWebsiteView() { return <PageContainer><AccessDeniedState /></PageContainer>; };
      }
      throw error;
    }
  })();
  return render();
}

export async function SchoolWebsiteSetupView({
  basePath = "/website",
  initialStep,
}: {
  basePath?: PortalBasePath;
  initialStep?: number;
}) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;

  const render = await (async () => {
    try {
      const setupCtx = await getSchoolWebsiteSetupContext(actor);
      return function renderView() {
        return (
          <SchoolWebsiteShell basePath={basePath}>
            <PageContainer className="space-y-6">
              <PageHeader
                eyebrow="Guided Website Creation"
                title="School Website Setup Wizard"
                description="Step-by-step setup for school identity, template selection, brand colors, standard pages, starter content, and live preview."
              />
              <WebsiteSetupWizardClient
                basePath={basePath}
                initialStep={initialStep}
                hasExistingWebsite={setupCtx.hasExistingWebsite}
                existingTemplateKey={setupCtx.existingTemplateKey}
                entitlements={setupCtx.entitlements}
                prefill={setupCtx.prefill}
                mediaOptions={setupCtx.mediaOptions}
                savedWizardState={setupCtx.savedWizardState}
              />
            </PageContainer>
          </SchoolWebsiteShell>
        );
      };
    } catch (error) {
      if (error instanceof SchoolWebsiteError && error.status === 403) {
        return function renderView() { return <PageContainer><AccessDeniedState /></PageContainer>; };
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
        <SchoolWebsiteShell basePath={basePath} websiteStatus={deriveShellStatusFromConfig(config)}>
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
      const config = await getSchoolWebsiteConfiguration(actor);
      const website = config.website;
      if (!website) {
return function renderWebsiteView() { return <PageContainer><AccessDeniedState /></PageContainer>; };
      }

      const mainNavRecord = website.navigation.find((menu) => menu.menuKey === "main");
      const parsedNav = websiteNavigationSchema.safeParse(mainNavRecord?.items ?? []);

      const mappedPages: ManagedPageItem[] = website.pages.map((p) => {
        const contentObj = p.content as { version?: number; sections?: WebsiteSectionConfig[] };
        return {
          id: p.id,
          slug: p.slug,
          title: p.title,
          kind: p.kind,
          pageType: p.pageType,
          layout: p.layout,
          status: p.status,
          isSystem: p.isSystem,
          sortOrder: p.sortOrder,
          updatedAt: p.updatedAt?.toISOString?.() ?? undefined,
          seoTitle: p.seoTitle,
          seoDescription: p.seoDescription,
          content: {
            version: contentObj?.version ?? 1,
            sections: Array.isArray(contentObj?.sections) ? contentObj.sections : [],
          },
        };
      });

return function renderWebsiteView() { return (
        <SchoolWebsiteShell basePath={basePath} websiteStatus={deriveShellStatusFromConfig(config)}>
          <PageContainer className="space-y-6">
            <PageHeader
              eyebrow="Pages & Structure"
              title="Website Pages Manager"
              description="Create pages from templates or scratch, configure URLs with redirect protection, manage menu visibility, and jump into the Visual Builder."
            />
            <WebsitePagesManagerClient
              basePath={basePath}
              initialPages={mappedPages}
              initialNavigation={parsedNav.success ? parsedNav.data : []}
              maxPages={config.entitlements.maxPages ?? 50}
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
      const [config, cmsCtx] = await Promise.all([
        getSchoolWebsiteConfiguration(actor),
        loadPublicCmsContextForSchool(actor.schoolId).catch(() => ({ collections: {} })),
      ]);
return function renderWebsiteView() { return (
        <SchoolWebsiteShell basePath={basePath} websiteStatus={deriveShellStatusFromConfig(config)}>
          <PageContainer className="space-y-6">
            <PageHeader
              eyebrow="Draft Preview"
              title="Responsive Website Preview"
              description="Inspect how your school's draft website renders across desktop, tablet, and small mobile viewports."
            />
            {!config.draftSnapshot ? (
              <Card>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 py-10 text-sm text-muted-foreground">
                  <span>No draft pages are configured yet. Launch the Guided Setup Wizard to build your starter school website.</span>
                  <Link
                    href={`${basePath}/setup`}
                    className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground"
                  >
                    Launch Setup Wizard
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <WebsitePreviewToolbar
                snapshot={config.draftSnapshot}
                schoolName={config.draftSnapshot.school?.schoolName ?? config.website?.name ?? "School website"}
                mode="preview"
                previewTokenEndpoint="/api/v1/school/website/preview"
                cmsCollections={cmsCtx.collections}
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
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;

  const render = await (async () => {
    try {
      const [config, library] = await Promise.all([
        getSchoolWebsiteConfiguration(actor),
        listSchoolWebsiteMediaLibraryData(actor),
      ]);
      return function renderView() {
        return (
          <SchoolWebsiteShell basePath={basePath} websiteStatus={deriveShellStatusFromConfig(config)}>
            <PageContainer className="space-y-6">
              <PageHeader
                eyebrow="Media Assets"
                title="School Media Library"
                description="Upload school photos and brochures, crop & compress images for clean web speed, track page usage, and manage public consent."
              />
              <MediaLibraryPortalClient
                initialItems={library.items}
                initialSummary={library.storageSummary}
                basePath={basePath}
              />
            </PageContainer>
          </SchoolWebsiteShell>
        );
      };
    } catch (error) {
      if (error instanceof SchoolWebsiteError && error.status === 403) {
        return function renderView() { return <PageContainer><AccessDeniedState /></PageContainer>; };
      }
      throw error;
    }
  })();
  return render();
}

export async function SchoolWebsiteNavigationView({ basePath = "/website" }: { basePath?: PortalBasePath }) {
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
        return function renderView() { return <PageContainer><AccessDeniedState /></PageContainer>; };
      }
      const mainNavRecord = website.navigation.find((menu) => menu.menuKey === "main");
      const parsedNav = websiteNavigationSchema.safeParse(mainNavRecord?.items ?? []);
      const defaults = extractWebsiteWorkbenchDefaults(website);
      const headerCfg = (config.draftSnapshot?.header?.config ?? {}) as WebsiteHeaderConfig;
      const footerCfg = (config.draftSnapshot?.footer?.config ?? {}) as WebsiteFooterConfig;

      return function renderView() {
        return (
          <SchoolWebsiteShell basePath={basePath} websiteStatus={deriveShellStatusFromConfig(config)}>
            <PageContainer className="space-y-6">
              <PageHeader
                eyebrow="Global Navigation & Chrome"
                title="Header, Footer & Navigation Builder"
                description="Manage multi-level dropdown navigation, school header logo and CTA buttons, and site-wide footer contact and disclosures."
              />
              <HeaderFooterNavigationBuilder
                schoolName={config.draftSnapshot?.school?.schoolName ?? website.name}
                initialHeaderVariant={defaults.headerVariant as HeaderVariant}
                initialHeaderConfig={{ ...headerCfg, variant: defaults.headerVariant as HeaderVariant }}
                initialFooterVariant={defaults.footerVariant as FooterVariant}
                initialFooterConfig={{ ...footerCfg, variant: defaults.footerVariant as FooterVariant }}
                initialNavigation={parsedNav.success ? parsedNav.data : []}
                pages={website.pages.map((p) => ({
                  id: p.id,
                  title: p.title,
                  slug: p.slug,
                  kind: p.kind,
                  status: p.status,
                }))}
                mediaItems={mediaItems}
                baseSnapshot={config.draftSnapshot}
              />
            </PageContainer>
          </SchoolWebsiteShell>
        );
      };
    } catch (error) {
      if (error instanceof SchoolWebsiteError && error.status === 403) {
        return function renderView() { return <PageContainer><AccessDeniedState /></PageContainer>; };
      }
      throw error;
    }
  })();
  return render();
}

export async function SchoolWebsiteTemplatesView({ basePath = "/website" }: { basePath?: PortalBasePath }) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;

  const render = await (async () => {
    try {
      const config = await getSchoolWebsiteConfiguration(actor);
return function renderWebsiteView() { return (
        <SchoolWebsiteShell basePath={basePath} websiteStatus={deriveShellStatusFromConfig(config)}>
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
