import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function ReportExecutionsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Report Execution History"
        description="Audit history of parameterized report runs, latencies, row counts, and freshness states."
      />
      <AnalyticsPortalSection mode="REPORT_EXECUTIONS" />
    </PageContainer>
  );
}
