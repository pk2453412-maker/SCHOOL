import { Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { PartnerApplicationForm } from "@/features/sales/partner-application-form";

export default function PartnerApplicationStatusPage() {
  return <PageContainer width="content" className="space-y-4 py-8">
    <PageHeader title="Check application status" description="Use the private tracking code shown when you submitted your Sales Partner application." />
    <Card><CardContent><PartnerApplicationForm initialMode="status" /></CardContent></Card>
  </PageContainer>;
}
