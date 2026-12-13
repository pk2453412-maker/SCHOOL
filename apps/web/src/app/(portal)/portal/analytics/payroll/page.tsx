import { PageContainer, PageHeader } from "@arclivo/ui";
import { AnalyticsPortalSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default function PayrollAnalyticsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Restricted Payroll Analytics"
        description="Confidential departmental payroll aggregates gated strictly by payroll RBAC."
      />
      <AnalyticsPortalSection mode="PAYROLL" />
    </PageContainer>
  );
}
