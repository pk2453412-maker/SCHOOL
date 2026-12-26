import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { DownloadAnalyticsDashboard } from "@/features/mobile-app-management/DownloadAnalyticsDashboard";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function PlatformSchoolAppAnalyticsPage() {
  if (
    !(await authorizeAnyPlatformPagePermission([
      "platform.mobile_apps.analytics.view",
      "platform.mobile.analytics",
    ]))
  ) {
    return <AccessDeniedState />;
  }
  return <PageContainer className="space-y-4">
    <PageHeader title="School application analytics" description="Review actual distribution observations by school." />
    <DownloadAnalyticsDashboard endpoint="/api/v1/platform/mobile-apps/analytics" />
  </PageContainer>;
}
