import Link from "next/link";
import { listVisitorTickets } from "@/server/marketing/visitor-inbox.service";
import {
  departmentCodes,
  departments,
} from "@/features/marketing/product-assistant/visitor-departments";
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
import {
  PlatformSupportError,
  listPlatformSupportTickets,
} from "@/server/platform/platform-support.service";
import { SalesCrmError } from "@/server/marketing/sales-crm.service";
import { listAdminPartnerSupportTickets } from "@/server/marketing/sales-partner-support.service";

export const dynamic = "force-dynamic";

type InboxItem = {
  id: string;
  ticketNumber: string;
  subject: string;
  status: string;
  priority: string;
  channel: "School support" | "Partner support" | "Website visitor";
  requester: string;
  latestMessage: string | null;
  activityAt: Date;
  href?: string;
};

export default async function UnifiedSupportInboxPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string | string[];
    channel?: string | string[];
    department?: string;
  }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const params = await searchParams;
  const searchTerm = ((Array.isArray(params.q) ? params.q[0] : params.q) ?? "").slice(0, 120);
  const selectedChannel = Array.isArray(params.channel) ? params.channel[0] : params.channel;
  const query = searchTerm.trim().toLocaleLowerCase();
  const team = departmentCodes.find((code) => code === params.department);
  const channelFilter =
    selectedChannel === "visitor" || selectedChannel === "school" || selectedChannel === "partner"
      ? selectedChannel
      : "all";

  let visitorItems: InboxItem[] = [];
  let canSeeVisitorTickets = false;
  const unavailable: string[] = [];
  function reportUnavailable(channel: string, error: unknown) {
    if (
      (error instanceof SalesCrmError || error instanceof PlatformSupportError) &&
      error.status === 403
    )
      return;
    if (channelFilter !== "all") throw error;
    unavailable.push(channel);
  }
  if (channelFilter === "all" || channelFilter === "visitor") {
    try {
      const visitors = await listVisitorTickets(
        actor,
        query,
        channelFilter === "visitor" ? team : undefined,
      );
      canSeeVisitorTickets = true;
      visitorItems = visitors.map((ticket) => ({
        id: ticket.id,
        ticketNumber: ticket.ticketNumber,
        subject: departments[ticket.department].en,
        status: ticket.status,
        priority: "NORMAL",
        channel: "Website visitor",
        href: "/admin/support/visitors?ticket=" + ticket.id,
        requester: ticket.email + " · " + ticket.language,
        latestMessage: ticket.message,
        activityAt: ticket.createdAt,
      }));
    } catch (error) {
      reportUnavailable("Website visitors", error);
    }
  }
  let schoolItems: InboxItem[] = [];
  let partnerItems: InboxItem[] = [];
  let canSeeSchoolTickets = false;
  let canSeePartnerTickets = false;
  if (channelFilter === "all" || channelFilter === "school")
    try {
      const tickets = await listPlatformSupportTickets(actor, {
        page: 0,
        pageSize: 50,
        search: searchTerm,
      });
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
      reportUnavailable("School support", error);
    }
  if (channelFilter === "all" || channelFilter === "partner")
    try {
      const tickets = await listAdminPartnerSupportTickets(actor);
      canSeePartnerTickets = true;
      partnerItems = tickets.map((ticket) => {
        const activityAt =
          ticket.updated_at instanceof Date
            ? ticket.updated_at
            : new Date(String(ticket.updated_at));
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
      reportUnavailable("Partner support", error);
    }

  if (!canSeeSchoolTickets && !canSeePartnerTickets && !canSeeVisitorTickets) {
    if (unavailable.length) throw new Error("Support inbox unavailable");
    return <AccessDeniedState />;
  }
  const allItems = [
    ...visitorItems,
    ...schoolItems,
    ...partnerItems.filter(
      (item) =>
        !query ||
        `${item.ticketNumber} ${item.subject} ${item.requester} ${item.latestMessage ?? ""}`
          .toLocaleLowerCase()
          .includes(query),
    ),
  ].sort((left, right) => right.activityAt.getTime() - left.activityAt.getTime());

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Unified support inbox"
        description="Recent school, partner and website visitor requests. Filter Website visitors to view department queues."
      />
      {unavailable.length > 0 && (
        <p role="alert" className="text-sm">
          Could not load {unavailable.join(", ")}. Other queues are shown below.
        </p>
      )}
      <form
        action="/admin/support/inbox"
        className="bg-card grid gap-2 rounded-xl border p-3 sm:grid-cols-[minmax(12rem,1fr)_12rem_auto]"
      >
        {channelFilter === "visitor" && team && (
          <input type="hidden" name="department" value={team} />
        )}
        <label className="sr-only" htmlFor="support-inbox-search">
          Search tickets
        </label>
        <input
          id="support-inbox-search"
          name="q"
          maxLength={120}
          defaultValue={searchTerm}
          placeholder="Search ticket, customer, or message"
          className="border-input bg-background h-10 rounded-md border px-3 text-sm"
        />
        <label className="sr-only" htmlFor="support-inbox-channel">
          Support channel
        </label>
        <select
          id="support-inbox-channel"
          name="channel"
          defaultValue={channelFilter}
          className="border-input bg-background h-10 rounded-md border px-3 text-sm"
        >
          <option value="all">All support</option>
          <option value="visitor">Website visitors</option>
          <option value="school">School support</option>
          <option value="partner">Partner support</option>
        </select>
        <button
          className="bg-primary text-primary-foreground h-10 rounded-md px-4 text-sm font-medium"
          type="submit"
        >
          Search
        </button>
      </form>
      {canSeeVisitorTickets && (
        <nav aria-label="Visitor departments" className="flex flex-wrap gap-2 text-sm">
          <Link
            className="aria-current:bg-muted rounded-md border px-3 py-1.5"
            aria-current={channelFilter === "visitor" && !team ? "page" : undefined}
            href="/admin/support/inbox?channel=visitor"
          >
            All visitors
          </Link>
          {departmentCodes.map((code) => (
            <Link
              key={code}
              className="aria-current:bg-muted rounded-md border px-3 py-1.5"
              aria-current={channelFilter === "visitor" && team === code ? "page" : undefined}
              href={"/admin/support/inbox?channel=visitor&department=" + code}
            >
              {departments[code].en}
            </Link>
          ))}
        </nav>
      )}
      {allItems.length === 0 ? (
        <EmptyState
          title="No matching support requests"
          description="There are no accessible tickets matching these filters."
        />
      ) : (
        <div className="space-y-2">
          {allItems.map((item) => (
            <Card key={`${item.channel}:${item.id}`}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  {item.href ? (
                    <Link href={item.href} className="text-primary font-medium hover:underline">
                      {item.ticketNumber} · {item.subject}
                    </Link>
                  ) : (
                    <p className="font-medium">
                      {item.ticketNumber} · {item.subject}
                    </p>
                  )}
                  <p className="text-muted-foreground mt-1 text-sm">
                    {item.requester}
                    {item.latestMessage ? ` · ${item.latestMessage}` : ""}
                  </p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    Updated {item.activityAt.toLocaleString()}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Badge variant="outline">{item.channel}</Badge>
                  <Badge
                    variant={
                      item.priority === "URGENT" || item.priority === "CRITICAL"
                        ? "destructive"
                        : "secondary"
                    }
                  >
                    {item.priority}
                  </Badge>
                  <Badge variant="outline">{item.status.replaceAll("_", " ")}</Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
