import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function StudentAnalyticsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Student & Enrollment Analytics"
        description="Cohort distribution, promotions, and class strength across authorized branches."
      />
      <AnalyticsPortalSection mode="STUDENTS" />
    </PageContainer>
  );
}
