import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function AnalyticsHubPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Enterprise Analytics & BI Hub"
        description="Unified role-aware operational metrics, cross-module reconciliations, insights, and executive KPIs."
      />
      <AnalyticsPortalSection mode="HUB" />
    </PageContainer>
  );
}
