import { PageContainer, PageHeader } from "@arclivo/ui";
import { AutomationPortalSection } from "@/features/automation";

export const dynamic = "force-dynamic";

export default async function WorkflowBuilderPage({
  params,
}: {
  params: Promise<{ workflowId: string }>;
}) {
  const { workflowId } = await params;
  return (
    <PageContainer className="space-y-4">
      <PageHeader
        title="Visual Workflow Builder"
        description="Drag and connect registered triggers, conditions, approvals, delays, and allowlisted ERP actions."
      />
      <AutomationPortalSection mode="BUILDER" workflowId={workflowId} />
    </PageContainer>
  );
}
