import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function ReportTemplatesPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="100 Built-In ERP Report Templates"
        description="Permission-filtered template library covering Student, Attendance, Finance, Payroll, Exams, LMS, and Operations."
      />
      <AnalyticsPortalSection mode="REPORT_TEMPLATES" />
    </PageContainer>
  );
}
