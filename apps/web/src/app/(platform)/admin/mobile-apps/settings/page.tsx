import Link from "next/link";
import { AccessDeniedState, Button, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { GlobalBuildInfrastructurePanel } from "@/features/mobile-admin/BuildOperationsPanels";

export const dynamic = "force-dynamic";

export default async function MobileAppsGlobalSettingsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  return (
    <PageContainer className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageHeader
          title="Build infrastructure settings"
          description="Real host telemetry, Android SDK / JDK availability, signing policy, and worker queue configuration."
        />
        <Button asChild variant="outline">
          <Link href="/admin/mobile-apps">Back to applications</Link>
        </Button>
      </div>
      <GlobalBuildInfrastructurePanel />
    </PageContainer>
  );
}
