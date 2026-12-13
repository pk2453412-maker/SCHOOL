import { PageContainer, PageHeader } from "@arclivo/ui";
import { AutomationPortalSection } from "@/features/automation";

export const dynamic = "force-dynamic";

export default function AutomationSchedulesPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Scheduled Automation & Recovery"
        description="Configure school timezone cron schedules and missed-run catch-up boundaries."
      />
      <AutomationPortalSection mode="SCHEDULES" />
    </PageContainer>
  );
}
