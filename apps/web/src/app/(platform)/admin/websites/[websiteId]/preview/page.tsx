import Link from "next/link";
import { AccessDeniedState, Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformWebsiteConfiguration, PlatformWebsiteError } from "@/server/platform/platform-website.service";
import { WebsitePreviewToolbar } from "@/components/website-builder/WebsitePreviewToolbar";

export const dynamic = "force-dynamic";

export default async function PlatformWebsitePreviewPage({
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

      return function renderView() { return (
        <PageContainer className="space-y-5">
          <PageHeader
            eyebrow="Authorized Draft Preview"
            title={`${website.school.name} — Preview`}
            description="Verify responsive rendering across desktop, tablet, and mobile viewports before publication."
            actions={
              <Link
                href={`/admin/websites/${website.id}/configuration`}
                className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
              >
                Edit Configuration
              </Link>
            }
          />

          {!website.draftSnapshot ? (
            <Card>
              <CardContent className="py-10 text-sm text-muted-foreground">
                No valid draft pages are available to preview yet. Apply a template in configuration first.
              </CardContent>
            </Card>
          ) : (
            <WebsitePreviewToolbar
              snapshot={website.draftSnapshot}
              schoolName={website.school.name}
              mode="preview"
              previewTokenEndpoint={`/api/v1/platform/websites/${website.id}/preview`}
            />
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
