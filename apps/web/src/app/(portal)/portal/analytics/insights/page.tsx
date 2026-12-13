import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function AnalyticsInsightsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Deterministic Operational Insights"
        description="Rule-based threshold anomalies backed directly by verifiable ERP source metrics."
      />
      <AnalyticsPortalSection mode="INSIGHTS" />
    </PageContainer>
  );
}
