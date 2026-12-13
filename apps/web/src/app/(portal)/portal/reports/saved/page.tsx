import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function SavedReportsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Saved Custom Reports"
        description="Versioned school reports with SHA-256 definitions and scoped sharing."
      />
      <AnalyticsPortalSection mode="REPORT_SAVED" />
    </PageContainer>
  );
}
