import { PageContainer, PageHeader } from "@arclivo/ui";
import { AutomationPortalSection } from "@/features/automation";

export const dynamic = "force-dynamic";

export default function NewWorkflowPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Create Visual Workflow"
        description="Start a new draft DAG workflow and open the three-panel visual automation studio."
      />
      <AutomationPortalSection mode="NEW_WORKFLOW" />
    </PageContainer>
  );
}
