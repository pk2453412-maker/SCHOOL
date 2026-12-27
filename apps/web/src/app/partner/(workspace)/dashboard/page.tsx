import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronRight,
  Columns3,
  ListChecks,
  Plus,
  School,
  Target,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { PageContainer } from "@arclivo/ui";
import {
  checkSalesPageAuthorization,
  renderSalesAccessDenied,
} from "@/server/marketing/sales-page-guard";
import { getSalesDashboardData } from "@/server/marketing/sales-workspace.service";
import { getSalesPartnerTargetProgress } from "@/server/marketing/sales-partner-targets.service";
import { listAttributedPartnerSchools } from "@/server/marketing/sales-partner-schools.service";
import { getPartnerWallet } from "@/server/billing/partner-financial.service";
import { getPlatformProfile } from "@/server/platform/platform-reporting.service";
import { SalesContact } from "@/features/sales/SalesContact";
import { PartnerTaskDone } from "@/features/sales/PartnerTaskDone";
import { formatBillingAmount } from "@/features/platform/billing-format";

const time = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});
function title(label: string, href: string, Icon: LucideIcon) {
  return (
    <Link className="sp-section-title" href={href}>
      <Icon size={18} aria-hidden />
      <h2>{label}</h2>
      <ChevronRight size={16} aria-hidden />
    </Link>
  );
}

function Campus() {
  return (
    <svg
      aria-hidden="true"
      className="sp-campus"
      viewBox="0 0 330 145"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <circle cx="218" cy="76" r="48" fill="#ffc960" stroke="none" />
      <path d="M29 48h50m-40 0a9 9 0 0 1 17-4 7 7 0 0 1 12 4m195 9h29m-27 0a8 8 0 0 1 15-2m-184-29 5 3 5-3m-23 10 4 2 4-2" />
      <g fill="#214877">
        <path d="M48 145V80h208v65M41 80l15-14h192l16 14zM134 65V32h36v33m-41-33 23-15 23 15zM152 17V3l17 4-17 4" />
        <path d="M110 145V73h84v72M102 73l50-30 50 30zM104 78h96m-93 62h90M138 140v-24a14 14 0 1 1 28 0v24M152 112v28" />
        <circle cx="152" cy="60" r="7" />
        <path d="M152 55v5l4 2" />
        {[59, 77, 95, 119, 142, 160, 175, 200, 218, 236].map((x) => (
          <path key={x} d={`M${x} 89h9v12h-9z`} />
        ))}
        {[59, 77, 95, 119, 175, 200, 218, 236].map((x) => (
          <path key={x} d={`M${x} 115h9v12h-9z`} />
        ))}
        {[38, 263, 293].map((x) => (
          <g key={x} transform={`translate(${x},0)`}>
            <ellipse cy="110" rx="14" ry="25" />
            <path d="M0 145v-40m0 16-7-7m7 0 6-6" />
          </g>
        ))}
      </g>
    </svg>
  );
}

export default async function PartnerDashboard() {
  const { actor } = await checkSalesPageAuthorization([
    "platform.sales.leads.view",
    "platform.sales.view_leads",
  ]);
  if (!actor) return renderSalesAccessDenied();
  // Load the primary CRM data before opening connections for optional cards.
  const profile = await getPlatformProfile(actor);
  const data = await getSalesDashboardData(actor);
  const [wallet, targets, active] = await Promise.all([
    getPartnerWallet(actor).catch(() => null),
    getSalesPartnerTargetProgress(actor).catch(() => null),
    listAttributedPartnerSchools(actor, { status: "ACTIVE", page: 0 }).catch(() => null),
  ]);
  const { metrics, lists, access } = data;
  const tasks = [...lists.overdueFollowUps, ...lists.todayFollowUps];
  const cards = [
    { href: "leads", icon: Users, label: "Assigned leads", value: metrics.totalAssignedLeads },
    { href: "follow-ups", icon: ListChecks, label: "Due today", value: metrics.todayFollowUps },
    ...(access.canBookDemos
      ? [{ href: "demos", icon: CalendarClock, label: "Open demos", value: metrics.upcomingDemos }]
      : []),
    {
      href: "schools?status=ACTIVE",
      icon: School,
      label: "Active subscriptions",
      value: active ? String(active.total) : "Unavailable",
    },
  ];
  return (
    <PageContainer className="sp-home">
      <section className="sp-welcome">
        <Campus />
        <div>
          <p>
            <CalendarDays size={15} aria-hidden />
            {time.format(new Date())} IST
          </p>
          <h1>Hello, {profile.name.split(" ")[0]}</h1>
          <p>
            {metrics.todayFollowUps} due today <span>·</span> {metrics.overdueFollowUps} overdue
          </p>
        </div>
        <div className="sp-actions">
          <Link href="/partner/pipeline">
            <Columns3 size={16} aria-hidden />
            View pipeline
          </Link>
          {access.canBookDemos && (
            <Link href="/partner/demos?create=1">
              <Plus size={17} aria-hidden />
              Book demo
            </Link>
          )}
        </div>
      </section>
      <div className="sp-stats">
        {cards.map(({ href, icon: Icon, label, value }) => (
          <Link
            className="partner-panel"
            data-metric={href.split("?")[0]}
            key={href}
            href={"/partner/" + href}
          >
            <span className="sp-symbol">
              <Icon size={20} aria-hidden />
            </span>
            <ArrowUpRight size={16} aria-hidden />
            <strong className={value === "Unavailable" ? "text-sm" : "text-2xl"}>{value}</strong>
            <span className="partner-caption">{label}</span>
          </Link>
        ))}
      </div>
      <div className="sp-columns">
        <div className="grid min-w-0 gap-4">
          <section className="partner-panel">
            {title("Calls & follow-ups", "/partner/follow-ups", ListChecks)}
            {!tasks.length && (
              <p className="partner-caption mt-4">
                You’re caught up. Open a lead to plan your next call.
              </p>
            )}
            {tasks.map((task, index) => (
              <div key={task.id} className="partner-row sp-task">
                <div className="min-w-0 flex-1 basis-44">
                  <div
                    className={
                      index < lists.overdueFollowUps.length
                        ? "text-destructive text-xs font-semibold"
                        : "text-primary text-xs"
                    }
                  >
                    {index < lists.overdueFollowUps.length && "Overdue · "}
                    {time.format(task.dueAt)}
                  </div>
                  <Link
                    className="hover:text-primary text-sm font-semibold"
                    href={"/partner/leads/" + task.lead.id}
                  >
                    {task.lead.schoolName}
                  </Link>
                  <p className="partner-caption">
                    {task.title} · {task.priority.toLowerCase()}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <SalesContact phone={task.lead.phone} />
                  {access.canManageLeads && <PartnerTaskDone taskId={task.id} />}
                </div>
              </div>
            ))}
            <Link className="sp-all" href="/partner/follow-ups">
              All follow-ups ({metrics.pendingFollowUps} pending){" "}
              <ArrowRight size={15} aria-hidden />
            </Link>
          </section>
          {access.canBookDemos && (
            <section className="partner-panel">
              {title("Demo schedule", "/partner/demos", CalendarClock)}
              {!lists.upcomingDemos.length && (
                <p className="partner-caption mt-4">No open demos.</p>
              )}
              {lists.upcomingDemos.map((demo) => (
                <Link
                  className="partner-row hover:text-primary text-sm"
                  key={demo.id}
                  href={"/partner/demos/" + demo.id}
                >
                  <div className="sp-identity">
                    <span className="sp-symbol">
                      <CalendarClock size={18} aria-hidden />
                    </span>
                    <div>
                      <strong>{demo.lead.schoolName}</strong>
                      <p className="partner-caption capitalize">
                        {demo.status.replaceAll("_", " ").toLowerCase()}
                      </p>
                    </div>
                  </div>
                  <span>
                    {demo.confirmedAt
                      ? time.format(demo.confirmedAt)
                      : demo.requestedDate
                        ? time.format(demo.requestedDate).split(",")[0] +
                          " · " +
                          (demo.preferredTimeSlot || "Confirm time")
                        : "Choose a date"}
                  </span>
                </Link>
              ))}
            </section>
          )}
          <section className="partner-panel">
            {title("Recent leads", "/partner/leads", Users)}
            {!lists.recentLeads.length && (
              <Link className="text-primary mt-4 block text-sm" href="/partner/leads/new">
                Add your first lead →
              </Link>
            )}
            {lists.recentLeads.map((lead) => (
              <Link
                className="partner-row hover:text-primary text-sm"
                key={lead.id}
                href={"/partner/leads/" + lead.id}
              >
                <div className="sp-identity">
                  <span className="sp-symbol" aria-hidden>
                    {lead.schoolName.slice(0, 1)}
                  </span>
                  <div>
                    <strong>{lead.schoolName}</strong>
                    <p className="partner-caption">{lead.city}</p>
                  </div>
                </div>
                <span className="sp-status">{lead.status.replaceAll("_", " ").toLowerCase()}</span>
              </Link>
            ))}
          </section>
        </div>
        <div className="grid min-w-0 gap-4">
          <section className="partner-panel partner-balance">
            {title("Wallet", "/partner/wallet", Wallet)}
            {!wallet ? (
              <p className="mt-4 text-sm">Balance unavailable. Open wallet to retry.</p>
            ) : (
              <>
                <p className="mt-5 text-xs">Available for withdrawal</p>
                <strong className="text-3xl tracking-tight">
                  {formatBillingAmount(wallet.currency, wallet.balances.availableMinor)}
                </strong>
                <dl className="my-5 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-blue-100">On hold</dt>
                    <dd>{formatBillingAmount(wallet.currency, wallet.balances.pendingMinor)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-blue-100">Lifetime net</dt>
                    <dd>
                      {formatBillingAmount(wallet.currency, wallet.balances.lifetimeNetMinor)}
                    </dd>
                  </div>
                </dl>
                <Link className="sp-withdraw" href="/partner/withdrawals">
                  Withdrawals <ArrowRight size={16} aria-hidden />
                </Link>
              </>
            )}
          </section>
          <section className="partner-panel">
            {title("Monthly targets", "/partner/targets", Target)}
            {targets ? (
              targets.metrics.map((m) => (
                <div className="mt-4" key={m.key}>
                  <div className="flex justify-between gap-2 text-sm">
                    <span>{m.label}</span>
                    <strong>
                      {m.actual} / {m.target || "Not set"}
                    </strong>
                  </div>
                  {m.target > 0 && (
                    <progress
                      aria-label={m.label}
                      value={Math.min(m.target, m.actual)}
                      max={m.target}
                    />
                  )}
                </div>
              ))
            ) : (
              <p className="partner-caption mt-4">Targets unavailable</p>
            )}
          </section>
          <section className="partner-panel">
            {title("Deal progress", "/partner/pipeline", ChartNoAxesCombined)}
            <p className="partner-row text-sm">
              Won deals <strong>{metrics.schoolsConverted}</strong>
            </p>
            {access.canManageOnboarding && (
              <Link href="/partner/onboarding" className="partner-row text-sm">
                In onboarding <strong>{metrics.schoolsInOnboarding}</strong>
              </Link>
            )}
            <Link href="/partner/renewals" className="partner-row text-primary text-sm">
              Upcoming renewals →
            </Link>
          </section>
        </div>
      </div>
    </PageContainer>
  );
}
