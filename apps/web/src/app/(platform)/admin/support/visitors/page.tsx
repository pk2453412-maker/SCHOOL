import Link from "next/link";
import { PageContainer, PageHeader, AccessDeniedState } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import {
  departments,
  departmentCodes,
} from "@/features/marketing/product-assistant/visitor-departments";
import { visitorDashboard } from "@/server/marketing/visitor-operations.service";
import { SalesCrmError } from "@/server/marketing/sales-crm.service";
import { VisitorTicketActions } from "@/features/support/VisitorTicketActions";

const base = "/admin/support/visitors";
const queues = {
  open: "Needs attention",
  unassigned: "Unassigned",
  mine: "My active tickets",
  waiting: "Awaiting visitor",
};
const date = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  dateStyle: "medium",
  timeStyle: "short",
});
const field = "rounded-md border bg-background px-3 py-2 text-sm";
const format = (status: string) => status.toLowerCase().replaceAll("_", " ");
type Search = Record<string, string | string[] | undefined>;
export default async function Visitors({ searchParams }: { searchParams: Promise<Search> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const params = await searchParams;
  const value = (name: string) => (typeof params[name] === "string" ? params[name] : "");
  const q = value("q").trim().slice(0, 120);
  const department = departmentCodes.find((code) => code === value("department"));
  const queue = value("queue");
  let data;
  try {
    data = await visitorDashboard(actor, { ticket: value("ticket"), q, department, queue });
  } catch (error) {
    if (error instanceof SalesCrmError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
  const { counts, rows, ticket: t, rights, messages, available, me, report } = data;
  const { summary, budgets, mode } = report;
  const allowNotice =
    budgets.some((row) => row.key === "notices" && row.used < row.limit) &&
    process.env.QA_EXTERNAL_SERVICES !== "disabled" &&
    process.env.COMMUNICATION_LIVE_DELIVERY_ENABLED !== "false";
  const labels = {
    tickets: "New tickets",
    notices: "Email attempts",
    preview: "Developer previews",
  };
  const query = new URLSearchParams({ q, department: department ?? "", queue });
  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Website visitors"
        description="Assign public requests, reply to visitors and send eligible inquiries to Sales. Times shown in IST."
      />
      {mode !== "active" && (
        <p role="status" className="rounded-lg border p-3 text-sm">
          {mode === "paused"
            ? "New requests paused. Existing conversations are available."
            : "FAQ only. Visitor messaging and new CRM handoffs are paused."}
        </p>
      )}
      <nav
        aria-label="Active tickets across departments"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        {Object.entries(queues).map(([key, label]) => (
          <Link
            key={key}
            href={base + "?queue=" + key}
            aria-current={queue === key ? "page" : undefined}
            className={
              "bg-card hover:border-primary rounded-xl border p-4 " +
              (queue === key ? "border-primary" : "")
            }
          >
            <span className="text-muted-foreground text-sm">{label}</span>
            <strong className="mt-1 block text-2xl tabular-nums">
              {counts?.[key as keyof typeof queues] ?? 0}
            </strong>
          </Link>
        ))}
      </nav>
      {summary && (
        <details className="bg-card rounded-xl border p-4">
          <summary className="cursor-pointer text-sm font-medium">
            Last 7 days · {summary.received} received · {summary.answered} answered ·{" "}
            {summary.closed} resolved or closed · {summary.leads} CRM leads
          </summary>
          <p className="text-muted-foreground mt-2 text-xs">
            Outcomes for tickets created in the last seven days. Daily budgets reset at 05:30 IST.
          </p>
          <div className="my-4 grid gap-4 sm:grid-cols-3">
            {budgets.map(({ key, used, limit }) => (
              <div key={key} className="space-y-1">
                <div className="flex justify-between gap-2 text-sm">
                  <span>{labels[key]}</span>
                  <strong>{limit ? used + " / " + limit : "Off"}</strong>
                </div>
                <progress
                  className="accent-primary block h-2 w-full"
                  aria-label={labels[key]}
                  max={limit || 1}
                  value={limit ? Math.min(used, limit) : 0}
                />
              </div>
            ))}
          </div>
          <p className="text-muted-foreground text-xs">
            {summary.failed} unsuccessful or unconfirmed notices this week · {summary.expired}{" "}
            active tickets with expired receipts · {summary.eligible} closed tickets eligible for
            cleanup
          </p>
        </details>
      )}
      <form className="flex flex-wrap items-center gap-2" action={base}>
        <input
          type="search"
          name="q"
          defaultValue={q}
          aria-label="Search visitor tickets"
          placeholder="Reference, email or message"
          maxLength={120}
          className={field + " min-w-0 flex-1 basis-52"}
        />
        <select
          name="department"
          aria-label="Department"
          defaultValue={department ?? ""}
          className={field}
        >
          <option value="">All departments</option>
          {departmentCodes.map((code) => (
            <option value={code} key={code}>
              {departments[code].en}
            </option>
          ))}
        </select>
        <select name="queue" aria-label="Queue" defaultValue={queue} className={field}>
          <option value="">All tickets</option>
          {Object.entries(queues).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
          <option value="done">Resolved and closed</option>
        </select>
        <button className="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm">
          Filter
        </button>
        <Link className="px-2 text-sm underline" href={base}>
          Reset
        </Link>
      </form>
      <div className="grid gap-4 lg:grid-cols-[minmax(16rem,1fr)_2fr]">
        <nav
          aria-label="Visitor tickets"
          className="bg-card max-h-72 min-w-0 divide-y overflow-y-auto rounded-xl border lg:max-h-[70vh]"
        >
          {!rows.length && <p className="p-5 text-sm">No matching requests.</p>}
          {rows.map((row) => (
            <Link
              key={row.id}
              prefetch={false}
              aria-current={row.id === t?.id ? "page" : undefined}
              href={base + "?" + query.toString() + "&ticket=" + row.id + "#conversation"}
              className={
                "hover:bg-muted block space-y-1 border-l-4 p-4 text-sm " +
                (row.id === t?.id ? "border-l-primary bg-muted" : "border-l-transparent")
              }
            >
              <p className="flex flex-wrap justify-between gap-1 font-medium">
                {departments[row.department].en}
                <span className="text-xs font-normal capitalize">{format(row.status)}</span>
              </p>
              <p className="truncate">{row.email}</p>
              <p className="text-muted-foreground text-xs">
                {row.ticketNumber} · {date.format(row.updatedAt)}
              </p>
            </Link>
          ))}
        </nav>
        <section
          id="conversation"
          aria-label="Conversation"
          className="bg-card min-w-0 scroll-mt-20 space-y-4 rounded-xl border p-5"
        >
          {!t ? (
            <p>
              {value("ticket")
                ? "Ticket unavailable."
                : "Select a request to see the conversation."}
            </p>
          ) : (
            <>
              <div className="space-y-1 break-words">
                <p className="text-muted-foreground text-xs font-medium">
                  {t.ticketNumber} · {departments[t.department].en} · {t.language}
                </p>
                <h2 className="text-lg font-semibold">{t.email}</h2>
                <p className="text-sm capitalize">
                  {format(t.status)} · {t.assignee ?? "Unassigned"}
                </p>
                {t.optedIn && <p className="text-xs">Visitor consented to Sales follow-up.</p>}
              </div>
              <div className="space-y-3 text-sm break-words">
                <article className="bg-muted rounded-lg p-3">
                  <p className="mb-1 text-xs font-medium">Visitor · {date.format(t.createdAt)}</p>
                  {t.message}
                </article>
                {messages.map((item) => (
                  <article
                    key={item.id}
                    className={
                      item.author
                        ? "border-primary/30 ml-5 rounded-lg border p-3"
                        : "bg-muted mr-5 rounded-lg p-3"
                    }
                  >
                    <p className="mb-1 text-xs font-medium">
                      {item.author ?? "Visitor"} · {date.format(item.createdAt)}
                      {item.delivery !== "IN_APP" && " · Email " + format(item.delivery)}
                    </p>
                    <p className="whitespace-pre-wrap">{item.body}</p>
                  </article>
                ))}
              </div>
              <VisitorTicketActions
                key={t.id}
                allowNotice={allowNotice}
                ticket={{
                  id: t.id,
                  agent: t.agent,
                  revision: t.revision,
                  active: t.active,
                  status: t.status,
                  optedIn: t.optedIn,
                  leadId: t.leadId,
                }}
                rights={rights}
                available={available}
                me={me}
              />
            </>
          )}
        </section>
      </div>
    </PageContainer>
  );
}
