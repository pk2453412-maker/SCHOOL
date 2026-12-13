import { PageContainer, PageHeader } from "@arclivo/ui";
import { AutomationPortalSection } from "@/features/automation";

export const dynamic = "force-dynamic";

export default function AutomationUsagePage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Automation Quota & Usage"
        description="Track monthly workflow executions, step volume, dry-run simulations, and active ceiling limits."
      />
      <AutomationPortalSection mode="USAGE" />
    </PageContainer>
  );
}
