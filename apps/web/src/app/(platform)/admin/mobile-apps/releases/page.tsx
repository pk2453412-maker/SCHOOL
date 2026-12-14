import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { GlobalReleasesPanel } from "@/features/mobile-admin/Phase2AdminPanels";

export const dynamic = "force-dynamic";

export default async function MobileAppsReleasesPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Application release manager"
        description="Manage independent Android APK and iPhone PWA validation, approvals, schedules, and active public pointers."
      />
      <GlobalReleasesPanel />
    </PageContainer>
  );
}
