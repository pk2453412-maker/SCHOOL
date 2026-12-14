import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SchoolAppSubNav } from "@/features/mobile-admin/SchoolAppSubNav";
import { AndroidBuildPanel } from "@/features/mobile-admin/WhiteLabelWorkspacePanels";

export const dynamic = "force-dynamic";

export default async function SchoolAppAndroidPage({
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
        title="Android APK build & signing"
        description="Validate application configuration, inspect signing identity, and queue APK builds."
      />
      <SchoolAppSubNav schoolAppId={schoolAppId} />
      <AndroidBuildPanel applicationId={schoolAppId} />
    </PageContainer>
  );
}
