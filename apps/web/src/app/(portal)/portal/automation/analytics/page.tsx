import { PageContainer, PageHeader } from "@arclivo/ui";
import { AutomationPortalSection } from "@/features/automation";

export const dynamic = "force-dynamic";

export default function AutomationAnalyticsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Automation Analytics"
        description="Workflow execution health, completion efficiency, pending approvals, and bottlenecks."
      />
      <AutomationPortalSection mode="ANALYTICS" />
    </PageContainer>
  );
}
