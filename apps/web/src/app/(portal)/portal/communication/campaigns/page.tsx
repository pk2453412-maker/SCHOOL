import { PageContainer, PageHeader } from "@arclivo/ui";
import { CommunicationPortalSection } from "@/features/communication";

export const dynamic = "force-dynamic";

export default function CommunicationCampaignsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Campaigns & Broadcasts"
        description="Compose deduplicated broadcasts with snapshot-bound approvals and minor-unit cost estimates."
      />
      <CommunicationPortalSection mode="CAMPAIGNS" />
    </PageContainer>
  );
}
