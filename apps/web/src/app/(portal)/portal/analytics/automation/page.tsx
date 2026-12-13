import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function AutomationAnalyticsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Workflow Automation Analytics"
        description="Workflow execution completion rates, waits, and operational throughput excluding dry-runs."
      />
      <AnalyticsPortalSection mode="AUTOMATION" />
    </PageContainer>
  );
}
