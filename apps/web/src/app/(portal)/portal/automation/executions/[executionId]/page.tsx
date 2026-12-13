import { PageContainer, PageHeader } from "@arclivo/ui";
import { AutomationPortalSection } from "@/features/automation";

export const dynamic = "force-dynamic";

export default async function ExecutionDetailPage({
  params,
}: {
  params: Promise<{ executionId: string }>;
}) {
  const { executionId } = await params;
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Execution Debugger & Timeline"
        description="Inspect step-by-step branch decisions, durable checkpoints, wait states, and retry actions."
      />
      <AutomationPortalSection mode="EXECUTION_DETAIL" executionId={executionId} />
    </PageContainer>
  );
}
