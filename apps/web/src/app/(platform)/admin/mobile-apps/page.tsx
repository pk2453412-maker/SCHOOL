import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { MobileAppsDashboard } from "@/features/mobile-admin/MobileAppsDashboard";

export const dynamic = "force-dynamic";

export default async function MobileAppsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const createDecision = await authorizePlatformPermission({
    actor,
    permission: "platform.mobile_apps.create",
  });

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="White-label school applications"
        description="Create and manage independent Android application identities and installable iPhone PWAs."
      />
      <MobileAppsDashboard canCreate={createDecision.allowed && createDecision.scope === "PLATFORM"} />
    </PageContainer>
  );
}
