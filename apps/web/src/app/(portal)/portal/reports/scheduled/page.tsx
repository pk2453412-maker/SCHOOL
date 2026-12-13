import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function ScheduledReportsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Scheduled Automated Reports"
        description="Idempotent recurring report runs delivering encrypted portal links under school timezone rules."
      />
      <AnalyticsPortalSection mode="REPORT_SCHEDULED" />
    </PageContainer>
  );
}
