import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function ReportExportsCenterPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Private Export Center"
        description="Permission-checked CSV, formula-safe XLSX, and branded A4 PDF export artifacts."
      />
      <AnalyticsPortalSection mode="REPORT_EXPORTS" />
    </PageContainer>
  );
}
