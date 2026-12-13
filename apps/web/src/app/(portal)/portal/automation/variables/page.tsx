import { PageContainer, PageHeader } from "@arclivo/ui";
import { AutomationPortalSection } from "@/features/automation";

export const dynamic = "force-dynamic";

export default function AutomationVariablesPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Safe Allowlisted Variables"
        description="Typed non-sensitive variables exposed to conditions and dynamic message templates."
      />
      <AutomationPortalSection mode="VARIABLES" />
    </PageContainer>
  );
}
