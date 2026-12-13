import { PageContainer, PageHeader } from "@arclivo/ui";
import { CommunicationPortalSection } from "@/features/communication";

export const dynamic = "force-dynamic";

export default function CommunicationTemplatesPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Templates Library"
        description="40+ bilingual EN/HI templates with allowlisted variable previews and approval states."
      />
      <CommunicationPortalSection mode="TEMPLATES" />
    </PageContainer>
  );
}
