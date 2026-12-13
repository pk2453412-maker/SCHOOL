import { PageContainer, PageHeader } from "@arclivo/ui";
import { AutomationPortalSection } from "@/features/automation";

export const dynamic = "force-dynamic";

export default function AutomationExecutionsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Workflow Executions & History"
        description="Inspect durable workflow runs, dry-run previews, waiting states, and node completion traces."
      />
      <AutomationPortalSection mode="EXECUTIONS" />
    </PageContainer>
  );
}
