import { PageContainer, PageHeader } from "@arclivo/ui";
import { AutomationPortalSection } from "@/features/automation";

export const dynamic = "force-dynamic";

export default function AutomationApprovalsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Workflow Approval Inbox"
        description="Human-in-the-loop sign-off queue enforcing separation of duties and snapshot verification."
      />
      <AutomationPortalSection mode="APPROVALS" />
    </PageContainer>
  );
}
