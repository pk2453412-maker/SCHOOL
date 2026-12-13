import { PageContainer, PageHeader } from "@arclivo/ui";
import { CommunicationPortalSection } from "@/features/communication";

export const dynamic = "force-dynamic";

export default function CommunicationBudgetsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Messaging Budgets & Rate Limits"
        description="Enforce monthly spending caps in minor currency units and daily per-school message limits."
      />
      <CommunicationPortalSection mode="BUDGETS" />
    </PageContainer>
  );
}
