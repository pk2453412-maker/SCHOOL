import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { PlatformAnalyticsSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default async function PlatformSchoolUsageAnalyticsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Cross-Tenant BI Adoption & Usage"
        description="Privacy-preserving report execution and export telemetry per tenant period."
      />
      <PlatformAnalyticsSection view="SCHOOL_USAGE" />
    </PageContainer>
  );
}
