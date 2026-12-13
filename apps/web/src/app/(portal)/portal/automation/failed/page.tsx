import { PageContainer, PageHeader } from "@arclivo/ui";
import { AutomationPortalSection } from "@/features/automation";

export const dynamic = "force-dynamic";

export default function AutomationFailedPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Failed Executions & Dead Letters"
        description="Diagnose classified transient or permanent node failures and safely replay resolved steps."
      />
      <AutomationPortalSection mode="FAILED" />
    </PageContainer>
  );
}
