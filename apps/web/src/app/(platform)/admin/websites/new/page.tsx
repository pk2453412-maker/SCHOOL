import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { websiteTemplateRegistry } from "@arclivo/website-builder";
import { PlatformWebsiteCreationWizard } from "@/features/platform/PlatformWebsiteCreationWizard";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformWebsiteCreationSchools, PlatformWebsiteError } from "@/server/platform/platform-website.service";

export const dynamic = "force-dynamic";

export default async function CreatePlatformWebsitePage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;

  let schools;
  try {
    schools = await listPlatformWebsiteCreationSchools(actor);
  } catch (error) {
    if (error instanceof PlatformWebsiteError && error.status === 403) {
      return <PageContainer><AccessDeniedState /></PageContainer>;
    }
    throw error;
  }

  const templates = websiteTemplateRegistry.filter((template) => template.available).map((template) => ({
    key: template.key,
    name: template.name,
    description: template.description,
    category: template.category,
    isPremium: Boolean(template.isPremium),
    previewSummary: template.previewSummary,
    primaryColor: template.theme.colors.primary ?? "#1D4ED8",
    secondaryColor: template.theme.colors.secondary ?? "#FFFFFF",
    accentColor: template.theme.colors.accent ?? "#0EA5E9",
    variations: (template.variations ?? []).map((variation) => ({
      key: variation.key,
      name: variation.name,
      primary: variation.primary,
      secondary: variation.secondary,
      accent: variation.accent,
    })),
    pages: template.pages.map((page) => ({ slug: page.slug, title: page.title, kind: page.kind })),
  }));

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        eyebrow="Website & App Control Center"
        title="Create school website"
        description="Create an entitlement-checked, unpublished website draft from an approved template. DNS changes, app builds, and publication remain separate reviewed workflows."
      />
      <PlatformWebsiteCreationWizard initialSchools={schools} templates={templates} />
    </PageContainer>
  );
}
