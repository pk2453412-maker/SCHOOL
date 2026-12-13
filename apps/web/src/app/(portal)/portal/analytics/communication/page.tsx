import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function CommunicationAnalyticsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Communication Delivery Analytics"
        description="Channel reliability separating verified receipt delivery from provider acceptance."
      />
      <AnalyticsPortalSection mode="COMMUNICATION" />
    </PageContainer>
  );
}
