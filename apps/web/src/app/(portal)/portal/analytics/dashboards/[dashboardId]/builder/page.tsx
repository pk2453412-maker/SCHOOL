import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default async function CustomDashboardBuilderPage({
  params,
}: {
  params: Promise<{ dashboardId: string }>;
}) {
  const { dashboardId } = await params;
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Visual Dashboard Builder"
        description="Configure multi-breakpoint layouts with optimistic concurrency verification."
      />
      <AnalyticsPortalSection mode="DASHBOARD_BUILDER" dashboardId={dashboardId} />
    </PageContainer>
  );
}
