import { AccessDeniedState, Badge, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformSupportTickets, PlatformSupportError } from "@/server/platform/platform-support.service";

export const dynamic = "force-dynamic";

export default async function SupportMyWorkspacePage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const render = await (async () => {
    try {
      const result = await listPlatformSupportTickets(actor, { page: 0, pageSize: 50 });
      return function renderView() { return (
        <PageContainer className="space-y-5">
          <PageHeader title="My support workspace" description="Authorized assigned and unassigned support work." />
          {result.items.length === 0 ? <EmptyState title="No tickets" description="No authorized work is available." /> : (
            <div className="grid gap-3">{result.items.map((ticket) => (
              <Card key={ticket.id}><CardContent className="flex items-center justify-between p-4">
                <div><p className="font-medium">{ticket.ticketNumber} · {ticket.subject}</p><p className="text-sm text-muted-foreground">{ticket.school.name}</p></div>
                <Badge variant={ticket.priority === "URGENT" || ticket.priority === "CRITICAL" ? "destructive" : "secondary"}>{ticket.priority} · {ticket.status}</Badge>
              </CardContent></Card>
            ))}</div>
          )}
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof PlatformSupportError && error.status === 403) return function renderView() { return <AccessDeniedState />; };
      throw error;
    }
  })();
  return render();
}
