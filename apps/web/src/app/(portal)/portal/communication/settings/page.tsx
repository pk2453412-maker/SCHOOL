import { PageContainer, PageHeader } from "@arclivo/ui";
import { CommunicationPortalSection } from "@/features/communication";

export const dynamic = "force-dynamic";

export default function CommunicationSettingsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Channel & Provider Settings"
        description="Connect school Meta WhatsApp Business Cloud API, SMTP relay, DLT SMS, and Web Push."
      />
      <CommunicationPortalSection mode="SETTINGS" />
    </PageContainer>
  );
}
