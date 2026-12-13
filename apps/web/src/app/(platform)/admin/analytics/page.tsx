import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { PlatformAnalyticsSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default async function PlatformAnalyticsOverviewPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Platform SaaS Analytics & BI"
        description="ArclivoLabs subscription performance, adoption telemetry, and strict separation from school fees."
      />
      <PlatformAnalyticsSection view="OVERVIEW" />
    </PageContainer>
  );
}
