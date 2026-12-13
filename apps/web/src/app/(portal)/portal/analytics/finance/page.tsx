import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function FinanceAnalyticsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="School Finance & Fee Analytics"
        description="Exact integer minor-unit fee billing, receivables, collections, and ledger reconciliation."
      />
      <AnalyticsPortalSection mode="FINANCE" />
    </PageContainer>
  );
}
