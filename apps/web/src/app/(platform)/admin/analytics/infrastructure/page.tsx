import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { PlatformAnalyticsSection } from "@/features/analytics";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function PlatformInfrastructureAnalyticsPage() {
  if (!(await authorizeAnyPlatformPagePermission(["platform.analytics.infrastructure.view"]))) {
    return <AccessDeniedState />;
  }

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
