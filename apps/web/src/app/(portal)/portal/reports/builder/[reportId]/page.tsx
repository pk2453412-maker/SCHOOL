import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default async function CustomReportBuilderPage({
  params,
}: {
  params: Promise<{ reportId: string }>;
}) {
  const { reportId } = await params;
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Custom Report Builder Studio"
        description="SQL-free dataset explorer, AST calculated fields, pivot matrix builder, and preview."
      />
      <AnalyticsPortalSection mode="REPORT_BUILDER" reportId={reportId} />
    </PageContainer>
  );
}
