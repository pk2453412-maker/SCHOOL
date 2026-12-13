import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { SupportTicketForm } from "./support-ticket-form";

export const dynamic = "force-dynamic";

export default async function NewSchoolTicketPage() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <AccessDeniedState />;
  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Create support ticket" description="Do not include passwords, OTPs, payment secrets, or unnecessary student records." />
      <Card>
        <CardHeader><CardTitle>Ticket details</CardTitle></CardHeader>
        <CardContent>
          <SupportTicketForm />
        </CardContent>
      </Card>
    </PageContainer>
  );
}
