import { PageContainer, PageHeader } from "@arclivo/ui";
import { AutomationPortalSection } from "@/features/automation";

export const dynamic = "force-dynamic";

export default function AutomationOverviewPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Workflow Automation Hub"
        description="Orchestrate visual no-code school workflows with human approvals, durable delays, and ERP event triggers."
      />
      <AutomationPortalSection mode="HUB" />
    </PageContainer>
  );
}
