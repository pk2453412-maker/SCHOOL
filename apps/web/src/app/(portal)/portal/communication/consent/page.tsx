import { PageContainer, PageHeader } from "@arclivo/ui";
import { CommunicationPortalSection } from "@/features/communication";

export const dynamic = "force-dynamic";

export default function CommunicationConsentPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Consent & Suppressions"
        description="Audit recipient opt-ins, withdrawals, custody safeguards, and automatic bounce suppression."
      />
      <CommunicationPortalSection mode="CONSENT" />
    </PageContainer>
  );
}
