import { PageContainer, PageHeader } from "@arclivo/ui";
import { CommunicationPortalSection } from "@/features/communication";

export const dynamic = "force-dynamic";

export default function CommunicationHubPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Communication Hub"
        description="Centralized WhatsApp, Email, SMS, Web Push, inbox, and automated ERP alerts."
      />
      <CommunicationPortalSection mode="HUB" />
    </PageContainer>
  );
}
