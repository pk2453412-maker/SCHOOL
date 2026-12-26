import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { PlatformAnalyticsSection } from "@/features/analytics";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function PlatformAnalyticsOverviewPage() {
  if (!(await authorizeAnyPlatformPagePermission(["platform.analytics.view"]))) {
    return <AccessDeniedState />;
  }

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
