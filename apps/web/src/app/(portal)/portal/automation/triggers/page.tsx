import { PageContainer, PageHeader } from "@arclivo/ui";
import { AutomationPortalSection } from "@/features/automation";

export const dynamic = "force-dynamic";

export default function AutomationTriggersPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Allowlisted ERP Triggers"
        description="Verified transactional ERP events eligible to initiate tenant-isolated workflows."
      />
      <AutomationPortalSection mode="TRIGGERS" />
    </PageContainer>
  );
}
