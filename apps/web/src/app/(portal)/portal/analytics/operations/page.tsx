import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function OperationsAnalyticsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Operations Analytics"
        description="Library circulation, transport route capacity, hostel occupancy, and warehouse inventory health."
      />
      <AnalyticsPortalSection mode="OPERATIONS" />
    </PageContainer>
  );
}
