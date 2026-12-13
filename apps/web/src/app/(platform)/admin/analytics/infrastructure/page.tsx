import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { PlatformAnalyticsSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default async function PlatformInfrastructureAnalyticsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="BI Query, Cache & Worker Infrastructure"
        description="PostgreSQL RLS BI health, BullMQ export queue concurrency, and storage consumption."
      />
      <PlatformAnalyticsSection view="INFRASTRUCTURE" />
    </PageContainer>
  );
}
