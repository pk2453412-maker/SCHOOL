import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function BranchComparisonAnalyticsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Multi-Branch Normalized Comparison"
        description="Size-normalized enrollment, attendance, and revenue benchmarks across authorized campuses."
      />
      <AnalyticsPortalSection mode="BRANCHES" />
    </PageContainer>
  );
}
