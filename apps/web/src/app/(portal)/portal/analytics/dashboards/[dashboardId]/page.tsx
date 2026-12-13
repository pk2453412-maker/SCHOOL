import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default async function CustomDashboardViewerPage({
  params,
}: {
  params: Promise<{ dashboardId: string }>;
}) {
  const { dashboardId } = await params;
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Custom BI Dashboard"
        description="Widgets are dynamically re-filtered against your active school and branch RBAC permissions."
      />
      <AnalyticsPortalSection mode="DASHBOARD_DETAIL" dashboardId={dashboardId} />
    </PageContainer>
  );
}
