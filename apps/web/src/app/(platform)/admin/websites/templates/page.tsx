import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { TemplateGalleryBrowser } from "@/components/website-builder/TemplateGalleryBrowser";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformWebsiteTemplates, PlatformWebsiteError } from "@/server/platform/platform-website.service";

export const dynamic = "force-dynamic";

export default async function PlatformWebsiteTemplatesPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;

  try {
    await listPlatformWebsiteTemplates(actor);
    return (
      <PageContainer className="space-y-6">
        <PageHeader
          eyebrow="Platform Website Architecture"
          title="20 Reusable Website Templates"
          description="Approved multi-page website template presets with selectable color variations and real isolated preview rendering."
        />
        <TemplateGalleryBrowser
          mode="platform"
          detailBaseHref="/admin/websites/templates"
        />
      </PageContainer>
    );
  } catch (error) {
    if (error instanceof PlatformWebsiteError && error.status === 403) {
      return <PageContainer><AccessDeniedState /></PageContainer>;
    }
    throw error;
  }
}
