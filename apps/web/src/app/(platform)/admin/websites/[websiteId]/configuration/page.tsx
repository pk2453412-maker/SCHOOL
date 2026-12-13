import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformWebsiteConfiguration, PlatformWebsiteError } from "@/server/platform/platform-website.service";
import { WebsiteAppearanceWorkbench } from "@/components/website-builder/WebsiteAppearanceWorkbench";
import { extractWebsiteWorkbenchDefaults } from "@/components/website-builder/workbench-helpers";

export const dynamic = "force-dynamic";

export default async function PlatformWebsiteConfigurationPage({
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
      const defaults = extractWebsiteWorkbenchDefaults(website);

      return function renderView() { return (
        <PageContainer className="space-y-6">
          <PageHeader
            eyebrow="Platform Website Configuration"
            title={`${website.school.name} — Theme & Layout`}
            description={`Configure theme tokens, header/footer variants, and template presets for ${website.name}.`}
            actions={
              <div className="flex gap-2">
                <Link
                  href={`/admin/websites/${website.id}`}
                  className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
                >
                  Back to Overview
                </Link>
                <Link
                  href={`/admin/websites/${website.id}/preview`}
                  className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
                >
                  Preview Site
                </Link>
              </div>
            }
          />

          <div className="grid gap-3 md:grid-cols-3">
            <Card>
              <CardHeader><CardTitle>Template</CardTitle></CardHeader>
              <CardContent><p className="font-medium">{website.templateKey} v{website.templateVersion}</p></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Pages</CardTitle></CardHeader>
              <CardContent><p className="text-2xl font-semibold">{website.pages.length}</p></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Release Status</CardTitle></CardHeader>
              <CardContent>
                <Badge variant={website.publishedReleaseId ? "success" : "secondary"}>
                  {website.publishedReleaseId ? "Published" : "Draft Only"}
                </Badge>
              </CardContent>
            </Card>
          </div>

          <WebsiteAppearanceWorkbench
            mode="platform"
            websiteId={website.id}
            schoolName={website.school.name}
            initialTemplateKey={website.templateKey}
            initialTheme={defaults.theme}
            initialHeaderVariant={defaults.headerVariant}
            initialHeaderAnnouncement={defaults.headerAnnouncement}
            initialHeaderCtaLabel={defaults.headerCtaLabel}
            initialHeaderCtaHref={defaults.headerCtaHref}
            initialFooterVariant={defaults.footerVariant}
            initialFooterDescription={defaults.footerDescription}
            initialFooterCopyright={defaults.footerCopyright}
            initialSnapshot={website.draftSnapshot}
          />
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
