import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { PlatformAnalyticsSection } from "@/features/analytics";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function PlatformSchoolUsageAnalyticsPage() {
  if (!(await authorizeAnyPlatformPagePermission(["platform.analytics.view"]))) {
    return <AccessDeniedState />;
  }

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
