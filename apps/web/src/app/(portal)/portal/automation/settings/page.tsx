import { PageContainer, PageHeader } from "@arclivo/ui";
import { AutomationPortalSection } from "@/features/automation";

export const dynamic = "force-dynamic";

export default function AutomationSettingsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Automation Governance & Identities"
        description="Manage school-wide automation quotas, emergency kill-switch pause, and scoped service identities."
      />
      <AutomationPortalSection mode="SETTINGS" />
    </PageContainer>
  );
}
