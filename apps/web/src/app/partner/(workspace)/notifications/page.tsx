import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesPartnerNotificationsWorkspace } from "@/features/sales/SalesPartnerNotificationsWorkspace";

export const dynamic = "force-dynamic";

export default function PartnerNotificationsPage() {
  return <PageContainer className="space-y-5">
    <PageHeader title="Notifications" description="Company updates published for Sales Partners." />
    <SalesPartnerNotificationsWorkspace />
  </PageContainer>;
}
