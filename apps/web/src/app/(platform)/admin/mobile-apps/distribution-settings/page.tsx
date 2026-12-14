import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { GlobalDistributionSettingsPanel } from "@/features/mobile-admin/Phase2AdminPanels";

export const dynamic = "force-dynamic";

export default async function MobileAppsDistributionSettingsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Distribution defaults & active policies"
        description="Review global artifact retention defaults, HTTPS verification constraints, and school distribution states."
      />
      <GlobalDistributionSettingsPanel />
    </PageContainer>
  );
}
