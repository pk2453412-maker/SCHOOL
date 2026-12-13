import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function ReportsHubPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Enterprise Reports Center"
        description="Build custom reports, install 100 templates across 13 domains, schedule deliveries, and export PDF/XLSX/CSV."
      />
      <AnalyticsPortalSection mode="REPORTS_CENTER" />
    </PageContainer>
  );
}
