import Link from "next/link";
import {
  AccessDeniedState,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  PageContainer,
  PageHeader,
} from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getSupportCenterDashboard, PlatformSupportError } from "@/server/platform/platform-support.service";

export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

function Metric({ label, value, detail }: { label: string; value: number | string; detail?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
        {detail ? <p className="mt-1 text-xs text-muted-foreground">{detail}</p> : null}
      </CardContent>
    </Card>
  );
}

function formatDuration(minutes: number | null) {
  if (minutes == null) return "—";
  const rounded = Math.max(0, Math.round(minutes));
  if (rounded < 60) return `${rounded} min`;
  const hours = Math.floor(rounded / 60);
  const remainder = rounded % 60;
  return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
}

export default async function PlatformSupportDashboardPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  let dashboard;
  try {
    dashboard = await getSupportCenterDashboard(actor);
  } catch (error) {
    if (error instanceof PlatformSupportError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }

  const metrics = [
    ["Total tickets", dashboard.totalTickets],
    ["New", dashboard.newTickets],
    ["Open", dashboard.openTickets],
    ["In progress / escalated", dashboard.inProgressTickets],
    ["Waiting for customer", dashboard.waitingForCustomer],
    ["Waiting for internal action", dashboard.waitingForInternalTeam],
    ["Overdue", dashboard.overdueTickets, `${dashboard.overdueFirstResponse} first response · ${dashboard.overdueResolution} resolution`],
    ["Resolved", dashboard.resolvedTickets],
    ["Closed", dashboard.closedTickets],
    ["Urgent", dashboard.urgentTickets],
    ["Critical", dashboard.criticalTickets],
    ["Average first response", formatDuration(dashboard.averageFirstResponseMinutes)],
    ["Average resolution", formatDuration(dashboard.averageResolutionMinutes)],
    ["Customer satisfaction", dashboard.averageSatisfaction == null ? "—" : `${dashboard.averageSatisfaction.toFixed(1)} / 5`, `${dashboard.feedbackResponses} submitted ratings`],
  ] as const;
  const largestCategory = Math.max(1, ...dashboard.categoryBreakdown.map((category) => category.count));

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Support overview"
        description="Live ticket and SLA records from the platform support system."
      />
      <Link href="/admin/support/ai-overview" className="inline-flex rounded-lg border bg-card px-4 py-2 text-sm font-semibold text-primary">AI Overview &amp; conversations</Link>
      <section aria-label="Support metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {metrics.map(([label, value, detail]) => <Metric key={label} label={label} value={value} detail={detail} />)}
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(18rem,0.8fr)]">
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-3">
            <div><CardTitle>Needs attention</CardTitle><p className="mt-1 text-sm text-muted-foreground">Urgent tickets and active tickets past their recorded SLA deadline.</p></div>
            <Link className="text-sm font-medium text-primary hover:underline" href="/admin/support/tickets">All tickets</Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {dashboard.attentionTickets.length === 0 ? <EmptyState title="No urgent or overdue tickets" description="The current ticket records have no open urgent issues or missed SLA deadlines." /> : dashboard.attentionTickets.map((ticket) => (
              <Link key={ticket.id} href={`/admin/support/tickets/${ticket.id}`} className="block rounded-lg border p-3 transition-colors hover:bg-muted/40">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0"><p className="font-medium">{ticket.ticketNumber} · {ticket.subject}</p><p className="mt-1 text-sm text-muted-foreground">{ticket.school.name} · {ticket.category.name}</p></div>
                  <div className="flex gap-2"><Badge variant={ticket.priority === "URGENT" || ticket.priority === "CRITICAL" ? "destructive" : "secondary"}>{ticket.priority}</Badge><Badge variant="outline">{ticket.status.replaceAll("_", " ")}</Badge></div>
                </div>
                {ticket.messages[0] ? <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{ticket.messages[0].body}</p> : null}
                <p className="mt-2 text-xs text-muted-foreground">Last activity {dateTime.format(ticket.lastActivityAt)}</p>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Ticket categories</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {dashboard.categoryBreakdown.length === 0 ? <p className="text-sm text-muted-foreground">No categorized tickets have been recorded.</p> : dashboard.categoryBreakdown.map((category) => (
              <div key={category.id}>
                <div className="mb-1 flex justify-between gap-3 text-sm"><span>{category.name}</span><span className="tabular-nums text-muted-foreground">{category.count}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(3, (category.count / largestCategory) * 100)}%` }} /></div>
              </div>
            ))}
            <div className="border-t pt-3 text-sm text-muted-foreground">
              First response overdue: <strong className="text-foreground">{dashboard.overdueFirstResponse}</strong><br />
              Resolution overdue: <strong className="text-foreground">{dashboard.overdueResolution}</strong>
            </div>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
