import { PageContainer, PageHeader } from "@arclivo/ui";
import { CommunicationPortalSection } from "@/features/communication";

export const dynamic = "force-dynamic";

export default function SchoolMessagesPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Messages"
        description="Supervised school messaging connected to unified communication threads."
      />
      <CommunicationPortalSection mode="INBOX" />
    </PageContainer>
  );
}
