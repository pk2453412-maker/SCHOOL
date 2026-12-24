import { AccessDeniedState, Badge, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import Link from "next/link";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { listSchoolSupportTickets, SchoolSupportError } from "@/server/school/school-support.service";

export const dynamic = "force-dynamic";

export default async function SchoolSupportPage() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <AccessDeniedState />;
  let result;
  try { result = await listSchoolSupportTickets(actor, { page: 0, pageSize: 50 }); }
  catch (error) { if (error instanceof SchoolSupportError && error.status === 403) return <AccessDeniedState />; throw error; }
  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Support" description="Authorized support tickets for this school." />
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Support quick links">
        <Link href="/portal/support/tickets/new" className="rounded-lg border bg-primary p-4 text-primary-foreground"><span className="block text-sm font-semibold">Create a support ticket</span><span className="mt-1 block text-xs opacity-85">Send an issue with screenshots or documents.</span></Link>
        <Link href="/help" className="rounded-lg border bg-card p-4 hover:bg-muted/40"><span className="block text-sm font-semibold">Help center</span><span className="mt-1 block text-xs text-muted-foreground">Search verified guides and common workflows.</span></Link>
        <Link href="/status" className="rounded-lg border bg-card p-4 hover:bg-muted/40"><span className="block text-sm font-semibold">Service status</span><span className="mt-1 block text-xs text-muted-foreground">Review published incidents and updates.</span></Link>
        <Link href="/portal/notifications" className="rounded-lg border bg-card p-4 hover:bg-muted/40"><span className="block text-sm font-semibold">Notifications</span><span className="mt-1 block text-xs text-muted-foreground">Read platform and support updates.</span></Link>
      </section>
      <p className="text-sm text-muted-foreground">Showing {result.items.length} of {result.total} school support ticket{result.total === 1 ? "" : "s"}.</p>
      {result.items.length === 0 ? <EmptyState title="No support tickets" description="Create a ticket when you need operational or technical assistance." /> : (
        <div className="grid gap-3">{result.items.map((ticket) => (
          <Link key={ticket.id} href={`/portal/support/tickets/${ticket.id}`}>
            <Card><CardContent className="flex items-center justify-between gap-3 p-4">
              <div><p className="font-medium">{ticket.ticketNumber}</p><p className="text-sm text-muted-foreground">{ticket.subject}</p></div>
              <Badge variant={ticket.status === "RESOLVED" ? "success" : "secondary"}>{ticket.status}</Badge>
            </CardContent></Card>
          </Link>
        ))}</div>
      )}
    </PageContainer>
  );
}
