import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function ReportGovernanceSettingsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Analytics Governance & Retention Settings"
        description="Configure retention windows, small-cohort privacy thresholds, and export limits."
      />
      <AnalyticsPortalSection mode="REPORT_SETTINGS" />
    </PageContainer>
  );
}
