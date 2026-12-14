import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SchoolAppSubNav } from "@/features/mobile-admin/SchoolAppSubNav";
import { PWAConfigurationPanel } from "@/features/mobile-admin/WhiteLabelWorkspacePanels";

export const dynamic = "force-dynamic";

export default async function SchoolAppIphonePwaPage({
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
        title="iPhone PWA generator"
        description="Generate school-scoped Web App Manifests, home screen icons, and isolated service workers."
      />
      <SchoolAppSubNav schoolAppId={schoolAppId} />
      <PWAConfigurationPanel applicationId={schoolAppId} />
    </PageContainer>
  );
}
