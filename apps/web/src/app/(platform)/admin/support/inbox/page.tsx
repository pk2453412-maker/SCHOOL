import Link from "next/link";
import {
  AccessDeniedState,
  Badge,
  Card,
  CardContent,
  EmptyState,
  PageContainer,
  PageHeader,
} from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { PlatformSupportError, listPlatformSupportTickets } from "@/server/platform/platform-support.service";
import { SalesCrmError } from "@/server/marketing/sales-crm.service";
import { listAdminPartnerSupportTickets } from "@/server/marketing/sales-partner-support.service";

export const dynamic = "force-dynamic";

type InboxItem = {
  id: string;
  ticketNumber: string;
  subject: string;
  status: string;
  priority: string;
  channel: "School support" | "Partner support";
  requester: string;
  latestMessage: string | null;
  activityAt: Date;
  href: string;
};

export default async function UnifiedSupportInboxPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; channel?: string | string[] }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const params = await searchParams;
  const searchTerm = (Array.isArray(params.q) ? params.q[0] : params.q) ?? "";
  const selectedChannel = Array.isArray(params.channel) ? params.channel[0] : params.channel;
  const query = searchTerm.trim().toLocaleLowerCase();
  const channelFilter = selectedChannel === "school" || selectedChannel === "partner" ? selectedChannel : "all";

  let schoolItems: InboxItem[] = [];
  let partnerItems: InboxItem[] = [];
  let canSeeSchoolTickets = false;
  let canSeePartnerTickets = false;
  try {
    const tickets = await listPlatformSupportTickets(actor, { page: 0, pageSize: 50, search: searchTerm });
    canSeeSchoolTickets = true;
    schoolItems = tickets.items.map((ticket) => ({
      id: ticket.id,
      ticketNumber: ticket.ticketNumber,
      subject: ticket.subject,
      status: ticket.status,
      priority: ticket.priority,
      channel: "School support",
      requester: `${ticket.school.name} (${ticket.school.schoolCode})`,
      latestMessage: ticket.messages[0]?.body ?? null,
      activityAt: ticket.lastActivityAt,
      href: `/admin/support/tickets/${ticket.id}`,
    }));
  } catch (error) {
    if (!(error instanceof PlatformSupportError) || error.status !== 403) throw error;
  }
  try {
    const tickets = await listAdminPartnerSupportTickets(actor);
    canSeePartnerTickets = true;
    partnerItems = tickets.map((ticket) => {
      const activityAt = ticket.updated_at instanceof Date ? ticket.updated_at : new Date(String(ticket.updated_at));
      return {
        id: String(ticket.id),
        ticketNumber: String(ticket.ticket_number),
        subject: String(ticket.subject),
        status: String(ticket.status),
        priority: "NORMAL",
        channel: "Partner support",
        requester: `${String(ticket.partner_name)}${ticket.partner_id ? ` · ${String(ticket.partner_id)}` : ""}`,
        latestMessage: typeof ticket.latest_message === "string" ? ticket.latest_message : null,
        activityAt,
        href: `/admin/sales/partners/support?ticket=${encodeURIComponent(String(ticket.id))}`,
      };
    });
  } catch (error) {
    if (!(error instanceof SalesCrmError) || error.status !== 403) throw error;
  }

  if (!canSeeSchoolTickets && !canSeePartnerTickets) return <AccessDeniedState />;
  const allItems = [...schoolItems, ...partnerItems]
    .filter((item) => channelFilter === "all" || (channelFilter === "school" ? item.channel === "School support" : item.channel === "Partner support"))
    .filter((item) => !query || `${item.ticketNumber} ${item.subject} ${item.requester} ${item.latestMessage ?? ""}`.toLocaleLowerCase().includes(query))
    .sort((left, right) => right.activityAt.getTime() - left.activityAt.getTime());

  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Unified support inbox" description="Recent school and Sales Partner support requests. Each thread opens in its existing permission-checked workspace." />
      <form action="/admin/support/inbox" className="grid gap-2 rounded-xl border bg-card p-3 sm:grid-cols-[minmax(12rem,1fr)_12rem_auto]">
        <label className="sr-only" htmlFor="support-inbox-search">Search tickets</label>
        <input id="support-inbox-search" name="q" defaultValue={searchTerm} placeholder="Search ticket, customer, or message" className="h-10 rounded-md border border-input bg-background px-3 text-sm" />
        <label className="sr-only" htmlFor="support-inbox-channel">Support channel</label>
        <select id="support-inbox-channel" name="channel" defaultValue={channelFilter} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
          <option value="all">All support</option><option value="school">School support</option><option value="partner">Partner support</option>
        </select>
        <button className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground" type="submit">Search</button>
      </form>
      {allItems.length === 0 ? <EmptyState title="No matching support requests" description="There are no accessible tickets matching these filters." /> : (
        <div className="space-y-2">
          {allItems.map((item) => (
            <Card key={`${item.channel}:${item.id}`}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link href={item.href} className="font-medium text-primary hover:underline">{item.ticketNumber} · {item.subject}</Link>
                  <p className="mt-1 text-sm text-muted-foreground">{item.requester}{item.latestMessage ? ` · ${item.latestMessage}` : ""}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Updated {item.activityAt.toLocaleString()}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2"><Badge variant="outline">{item.channel}</Badge><Badge variant={item.priority === "URGENT" || item.priority === "CRITICAL" ? "destructive" : "secondary"}>{item.priority}</Badge><Badge variant="outline">{item.status.replaceAll("_", " ")}</Badge></div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
