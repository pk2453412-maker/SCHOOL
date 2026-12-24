import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformSupportTickets, PlatformSupportError } from "@/server/platform/platform-support.service";

export const dynamic = "force-dynamic";

export default async function SchoolSupportPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  let result;
  try {
    result = await listPlatformSupportTickets(actor, { page: 0, pageSize: 50, source: "SCHOOL_PORTAL" });
  } catch (error) {
    if (error instanceof PlatformSupportError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }

  return <PageContainer className="space-y-5">
    <PageHeader title="School support" description="Requests submitted through authorized school portals." />
    {result.items.length === 0 ? <EmptyState title="No school requests" description="There are no school portal support tickets in this view." /> : (
      <div className="space-y-2">{result.items.map((ticket) => <Card key={ticket.id}><CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div><Link href={`/admin/support/tickets/${ticket.id}`} className="font-medium text-primary hover:underline">{ticket.ticketNumber} · {ticket.subject}</Link><p className="mt-1 text-sm text-muted-foreground">{ticket.school.name} · {ticket.category.name}</p><p className="mt-1 text-xs text-muted-foreground">Updated {ticket.lastActivityAt.toLocaleString()}</p></div>
        <div className="flex gap-2"><Badge variant={ticket.priority === "URGENT" || ticket.priority === "CRITICAL" ? "destructive" : "secondary"}>{ticket.priority}</Badge><Badge variant="outline">{ticket.status.replaceAll("_", " ")}</Badge></div>
      </CardContent></Card>)}</div>
    )}
  </PageContainer>;
}
