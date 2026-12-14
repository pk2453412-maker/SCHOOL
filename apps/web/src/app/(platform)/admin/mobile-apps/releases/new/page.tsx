import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { CreateReleaseWorkflowPanel } from "@/features/mobile-admin/Phase2AdminPanels";

export const dynamic = "force-dynamic";

export default async function NewMobileAppReleasePage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Create application release"
        description="Bind a completed Android APK artifact or verified iPhone PWA manifest into an immutable release candidate."
      />
      <CreateReleaseWorkflowPanel />
    </PageContainer>
  );
}
