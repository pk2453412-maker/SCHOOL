import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function AdmissionAnalyticsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Admissions Funnel & Conversion"
        description="Cohort-aligned enquiry, review, acceptance, and confirmation conversion rates."
      />
      <AnalyticsPortalSection mode="ADMISSIONS" />
    </PageContainer>
  );
}
