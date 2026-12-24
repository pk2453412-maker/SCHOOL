import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformSupportTickets, PlatformSupportError } from "@/server/platform/platform-support.service";

export const dynamic = "force-dynamic";

export default async function SupportComplaintsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  let result;
  try {
    result = await listPlatformSupportTickets(actor, { page: 0, pageSize: 50, categoryKey: "complaint" });
  } catch (error) {
    if (error instanceof PlatformSupportError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }

  return <PageContainer className="space-y-5">
    <PageHeader title="Customer complaints" description="Complaint-category school support records and their current ticket status." />
    {result.items.length === 0 ? <EmptyState title="No complaint tickets" description="No school ticket is currently categorized as a complaint." /> : <div className="space-y-2">{result.items.map((ticket) => <Card key={ticket.id}><CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
      <div><Link href={`/admin/support/tickets/${ticket.id}`} className="font-medium text-primary hover:underline">{ticket.ticketNumber} · {ticket.subject}</Link><p className="mt-1 text-sm text-muted-foreground">{ticket.school.name} · {ticket.category.name}</p></div>
      <div className="flex gap-2"><Badge variant={ticket.priority === "CRITICAL" || ticket.priority === "URGENT" ? "destructive" : "secondary"}>{ticket.priority}</Badge><Badge variant="outline">{ticket.status.replaceAll("_", " ")}</Badge></div>
    </CardContent></Card>)}</div>}
  </PageContainer>;
}
