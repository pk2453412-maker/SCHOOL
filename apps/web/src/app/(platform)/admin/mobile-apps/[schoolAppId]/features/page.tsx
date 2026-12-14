import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SchoolAppSubNav } from "@/features/mobile-admin/SchoolAppSubNav";
import { AppFeatureManager } from "@/features/mobile-admin/WhiteLabelWorkspacePanels";

export const dynamic = "force-dynamic";

export default async function SchoolAppFeaturesPage({
  params,
}: {
  params: Promise<{ schoolAppId: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const { schoolAppId } = await params;
  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Application features & modules"
        description="Enable approved portals and ERP modules within school subscription entitlements."
      />
      <SchoolAppSubNav schoolAppId={schoolAppId} />
      <AppFeatureManager applicationId={schoolAppId} />
    </PageContainer>
  );
}
