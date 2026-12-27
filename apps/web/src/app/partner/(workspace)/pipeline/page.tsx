import { ArrowUpRight, CalendarClock, MapPin, Search } from "lucide-react";
import Link from "next/link";
import { PageContainer, PageHeader, Button } from "@arclivo/ui";
import {
  checkSalesPageAuthorization,
  renderSalesAccessDenied,
} from "@/server/marketing/sales-page-guard";
import { platformTx } from "@/server/marketing/sales-crm.service";
import { PipelineStage } from "@/features/sales/PipelineStage";
import { parseBillingPage } from "@/features/platform/billing-format";
import { salesDay } from "@/features/sales/sales-time";
import type { SalesLeadStatusValue } from "@/server/marketing/marketing-schemas";

const lanes: { title: string; statuses: SalesLeadStatusValue[]; color: string }[] = [
  { title: "Inbox", statuses: ["NEW", "ASSIGNED"], color: "#477de7" },
  { title: "In conversation", statuses: ["CONTACTED", "QUALIFIED"], color: "#7c62dc" },
  {
    title: "Demo",
    statuses: ["DEMO_REQUESTED", "DEMO_SCHEDULED", "DEMO_COMPLETED"],
    color: "#0b9488",
  },
  { title: "Proposal", statuses: ["PROPOSAL_SENT", "NEGOTIATION"], color: "#ce850e" },
  { title: "Won", statuses: ["WON"], color: "#15925b" },
  { title: "On hold", statuses: ["ON_HOLD"], color: "#79889a" },
  { title: "Lost", statuses: ["LOST"], color: "#ce4553" },
];

export default async function Pipeline({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const { actor } = await checkSalesPageAuthorization([
    "platform.sales.leads.view",
    "platform.sales.view_leads",
  ]);
  if (!actor) return renderSalesAccessDenied();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const size = 8;
  const columns = await platformTx(actor, async (tx) => {
    const scope = {
      assignedToUserId: actor.userId,
      ...(q && {
        OR: [
          { schoolName: { contains: q, mode: "insensitive" as const } },
          { city: { contains: q, mode: "insensitive" as const } },
          { phone: { contains: q } },
        ],
      }),
    };
    const totals = await tx.salesLead.groupBy({
      by: ["status"],
      where: scope,
      _count: { _all: true },
    });
    return Promise.all(
      lanes.map(async (lane) => {
        const count = totals
          .filter((row) => lane.statuses.includes(row.status))
          .reduce((sum, row) => sum + row._count._all, 0);
        const key = lane.statuses[0];
        const page = Math.min(
          parseBillingPage(params[key]),
          Math.max(0, Math.ceil(count / size) - 1),
        );
        const items = !count
          ? []
          : await tx.salesLead.findMany({
              where: { ...scope, status: { in: lane.statuses } },
              orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
              skip: page * size,
              take: size,
              select: { id: true, schoolName: true, city: true, status: true, followUpAt: true },
            });
        return { ...lane, key, page, count, items };
      }),
    );
  });
  const href = (key: string, page: number) => {
    const query = new URLSearchParams({ q });
    for (const lane of columns) if (lane.page) query.set(lane.key, String(lane.page));
    query.set(key, String(page));
    return "/partner/pipeline?" + query + "#" + key;
  };
  return (
    <PageContainer className="sp-pipeline space-y-5">
      <PageHeader
        title="Sales pipeline"
        description="Open a school to review its history or move a deal to its next stage."
      />
      <form className="sp-toolbar partner-panel">
        <div className="sp-search">
          <Search size={17} aria-hidden />
          <input
            aria-label="Search pipeline"
            name="q"
            defaultValue={q}
            maxLength={100}
            placeholder="School, city or phone"
            className="bg-card h-10 flex-1 rounded-lg border px-3 text-sm"
          />
        </div>
        <Button type="submit">Search</Button>
        {q && <Link href="/partner/pipeline">Clear</Link>}
      </form>
      <nav className="sp-jump" aria-label="Jump to stage">
        {columns.map((c) => (
          <a key={c.key} href={"#" + c.key}>
            <span style={{ backgroundColor: c.color }} />
            {c.title} <strong>{c.count}</strong>
          </a>
        ))}
      </nav>
      <div className="sp-board">
        {columns.map((c) => (
          <section key={c.key} id={c.key} className="sp-lane" style={{ borderColor: c.color }}>
            <h2 className="flex justify-between text-sm font-semibold">
              {c.title}
              <span className="sp-count">{c.count}</span>
            </h2>
            {!c.count && <p className="sp-empty">No leads in this stage</p>}
            {c.items.map((row) => (
              <article key={row.id} className="partner-panel sp-deal">
                <Link href={"/partner/leads/" + row.id} className="sp-school-link">
                  {row.schoolName} <ArrowUpRight size={16} aria-hidden />
                </Link>
                {row.city && (
                  <p className="partner-caption">
                    <MapPin size={14} aria-hidden />
                    {row.city}
                  </p>
                )}
                <span className="sp-status">{row.status.replaceAll("_", " ").toLowerCase()}</span>
                {row.followUpAt && (
                  <p className="text-xs">
                    <CalendarClock size={14} aria-hidden />
                    Follow-up · {salesDay(row.followUpAt)}
                  </p>
                )}
                <PipelineStage id={row.id} status={row.status} />
              </article>
            ))}
            {c.count > size && (
              <div className="text-primary flex justify-between text-sm">
                {c.page > 0 && <Link href={href(c.key, c.page - 1)}>Previous</Link>}
                {(c.page + 1) * size < c.count && <Link href={href(c.key, c.page + 1)}>Next</Link>}
              </div>
            )}
          </section>
        ))}
      </div>
    </PageContainer>
  );
}
