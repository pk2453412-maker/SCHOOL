import { PageContainer, PageHeader } from "@arclivo/ui";
import { AutomationPortalSection } from "@/features/automation";

export const dynamic = "force-dynamic";

export default function WorkflowsListPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Automation Workflows"
        description="Manage draft, published, active, and paused workflows isolated cleanly to your school."
      />
      <AutomationPortalSection mode="WORKFLOWS" />
    </PageContainer>
  );
}
