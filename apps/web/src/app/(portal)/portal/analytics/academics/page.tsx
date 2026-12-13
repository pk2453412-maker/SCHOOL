import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function AcademicAnalyticsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Academic & Examination Analytics"
        description="Published result pass rates, subject benchmarks, and grade-band spreads."
      />
      <AnalyticsPortalSection mode="ACADEMICS" />
    </PageContainer>
  );
}
