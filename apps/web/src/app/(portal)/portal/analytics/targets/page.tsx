import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function AnalyticsTargetsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="KPI Targets & Thresholds"
        description="Track institutional target attainment across school campuses and academic terms."
      />
      <AnalyticsPortalSection mode="TARGETS" />
    </PageContainer>
  );
}
