import { PageContainer, PageHeader } from "@arclivo/ui";
import { CommunicationPortalSection } from "@/features/communication";

export const dynamic = "force-dynamic";

export default function CommunicationInboxPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Unified Inbox"
        description="3-panel multi-channel workspace with strict internal note isolation and 24-hour WhatsApp window guardrails."
      />
      <CommunicationPortalSection mode="INBOX" />
    </PageContainer>
  );
}
