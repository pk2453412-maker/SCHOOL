import { AccessDeniedState, Badge, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformSupportTickets, PlatformSupportError } from "@/server/platform/platform-support.service";

export const dynamic = "force-dynamic";

export default async function PlatformSupportInboxPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  let result;
  try { result = await listPlatformSupportTickets(actor, { page: 0, pageSize: 50 }); }
  catch (error) { if (error instanceof PlatformSupportError && error.status === 403) return <AccessDeniedState />; throw error; }
  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Support inbox" description="Authorized tickets from across the school network." />
      {result.items.length === 0 ? <EmptyState title="No tickets" description="No support tickets are currently available." /> : (
        <div className="grid gap-3">{result.items.map((ticket) => (
          <Card key={ticket.id}><CardContent className="flex items-center justify-between gap-3 p-4">
            <div><p className="font-medium">{ticket.ticketNumber} · {ticket.subject}</p><p className="text-sm text-muted-foreground">{ticket.school.name}</p></div>
            <Badge variant={ticket.priority === "URGENT" ? "destructive" : ticket.status === "RESOLVED" ? "success" : "secondary"}>{ticket.priority} · {ticket.status}</Badge>
          </CardContent></Card>
        ))}</div>
      )}
    </PageContainer>
  );
}
