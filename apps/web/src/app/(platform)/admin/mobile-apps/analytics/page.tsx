import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { DownloadAnalyticsDashboard } from "@/features/mobile-app-management/DownloadAnalyticsDashboard";

export const dynamic = "force-dynamic";

export default async function PlatformSchoolAppAnalyticsPage() {
  if (!(await getVerifiedPlatformActor())) return <AccessDeniedState />;
  return <PageContainer className="space-y-4">
    <PageHeader title="School application analytics" description="Review actual distribution observations by school." />
    <DownloadAnalyticsDashboard endpoint="/api/v1/platform/mobile-apps/analytics" />
  </PageContainer>;
}
