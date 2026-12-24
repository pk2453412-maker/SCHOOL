import { authorizePlatformPermission } from "@arclivo/permissions/server";
import Link from "next/link";
import { AccessDeniedState, Badge, Button, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformSupportTickets, PlatformSupportError } from "@/server/platform/platform-support.service";

export const dynamic = "force-dynamic";

const statuses = ["NEW", "OPEN", "IN_PROGRESS", "WAITING_FOR_CUSTOMER", "WAITING_FOR_INTERNAL_TEAM", "ESCALATED", "RESOLVED", "CLOSED", "REOPENED", "CANCELLED"] as const;
const priorities = ["LOW", "MEDIUM", "HIGH", "URGENT", "CRITICAL"] as const;
const sources = ["SCHOOL_PORTAL", "PLATFORM", "EMAIL", "PHONE", "API", "SYSTEM"] as const;
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;

export default async function PlatformSupportInboxPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const params = await searchParams;
  const search = (first(params.search) ?? "").trim();
  const status = statuses.find((value) => value === first(params.status));
  const priority = priorities.find((value) => value === first(params.priority));
  const source = sources.find((value) => value === first(params.source));
  const create = await authorizePlatformPermission({ actor, permission: "platform.support.create" });
  let result;
  try {
    result = await listPlatformSupportTickets(actor, { page: 0, pageSize: 50, search, status, priority, source });
  } catch (error) {
    if (error instanceof PlatformSupportError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }

  return (
    <PageContainer className="space-y-5">
      <PageHeader actions={create.allowed ? <Button asChild><Link href="/admin/create/ticket">Create support ticket</Link></Button> : undefined} title="All support tickets" description={`${result.total} authorized ticket record${result.total === 1 ? "" : "s"} across schools and platform support.`} />
      <form action="/admin/support/tickets" className="grid gap-2 rounded-xl border bg-card p-3 sm:grid-cols-2 xl:grid-cols-[minmax(14rem,1fr)_12rem_10rem_12rem_auto]">
        <label className="sr-only" htmlFor="ticket-search">Search tickets</label>
        <input id="ticket-search" name="search" defaultValue={search} placeholder="Ticket, subject, school, or code" className="h-10 rounded-md border border-input bg-background px-3 text-sm" />
        <label className="sr-only" htmlFor="ticket-status">Status</label>
        <select id="ticket-status" name="status" defaultValue={status ?? ""} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">All statuses</option>{statuses.map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}</select>
        <label className="sr-only" htmlFor="ticket-priority">Priority</label>
        <select id="ticket-priority" name="priority" defaultValue={priority ?? ""} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">All priorities</option>{priorities.map((value) => <option key={value} value={value}>{value}</option>)}</select>
        <label className="sr-only" htmlFor="ticket-source">Source</label>
        <select id="ticket-source" name="source" defaultValue={source ?? ""} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">All sources</option>{sources.map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}</select>
        <Button type="submit">Filter</Button>
      </form>
      {result.items.length === 0 ? <EmptyState title="No matching tickets" description="Adjust the search or filters to see other authorized support records." /> : (
        <div className="grid gap-3">{result.items.map((ticket) => (
          <Card key={ticket.id}><CardContent className="flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
            <div className="min-w-0"><Link className="font-medium text-primary hover:underline" href={`/admin/support/tickets/${ticket.id}`}>{ticket.ticketNumber} · {ticket.subject}</Link><p className="mt-1 text-sm text-muted-foreground">{ticket.school.name} · {ticket.category.name}</p><p className="mt-1 text-xs text-muted-foreground">Updated {ticket.lastActivityAt.toLocaleString()}</p></div>
            <div className="flex shrink-0 gap-2"><Badge variant={ticket.priority === "URGENT" || ticket.priority === "CRITICAL" ? "destructive" : "secondary"}>{ticket.priority}</Badge><Badge variant={ticket.status === "RESOLVED" ? "success" : "outline"}>{ticket.status.replaceAll("_", " ")}</Badge></div>
          </CardContent></Card>
        ))}</div>
      )}
    </PageContainer>
  );
}
