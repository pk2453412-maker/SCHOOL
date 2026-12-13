import { PageContainer, PageHeader } from "@arclivo/ui";
import { CommunicationPortalSection } from "@/features/communication";

export const dynamic = "force-dynamic";

export default function CommunicationLogsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Delivery Logs & Audit"
        description="Inspect provider acceptance vs confirmed delivery, retry transient errors, and export CSV safely."
      />
      <CommunicationPortalSection mode="LOGS" />
    </PageContainer>
  );
}
