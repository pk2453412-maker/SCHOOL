import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function AttendanceAnalyticsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Weighted Attendance Analytics"
        description="True denominator-weighted attendance rates separating unmarked registers from confirmed absences."
      />
      <AnalyticsPortalSection mode="ATTENDANCE" />
    </PageContainer>
  );
}
