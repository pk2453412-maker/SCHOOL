import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function NewCustomDashboardPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Create Dashboard from Preset"
        description="Install one of 15 enterprise role templates or start with a blank responsive 12-column canvas."
      />
      <AnalyticsPortalSection mode="DASHBOARD_NEW" />
    </PageContainer>
  );
}
