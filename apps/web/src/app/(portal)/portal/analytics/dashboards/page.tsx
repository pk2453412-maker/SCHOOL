import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function CustomDashboardsListPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Custom BI Dashboards & 15 Role Presets"
        description="Create, customize, share, and publish responsive role-filtered dashboards."
      />
      <AnalyticsPortalSection mode="DASHBOARDS" />
    </PageContainer>
  );
}
