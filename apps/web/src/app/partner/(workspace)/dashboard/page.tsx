import Link from "next/link";
import { CalendarClock, ChevronRight, ListChecks, School, Users } from "lucide-react";
import { Button, PageContainer } from "@arclivo/ui";
import { checkSalesPageAuthorization, renderSalesAccessDenied } from "@/server/marketing/sales-page-guard";
import { getSalesDashboardData } from "@/server/marketing/sales-workspace.service";
import { getSalesPartnerTargetProgress } from "@/server/marketing/sales-partner-targets.service";
import { listAttributedPartnerSchools } from "@/server/marketing/sales-partner-schools.service";
import { getPartnerWallet } from "@/server/billing/partner-financial.service";
import { getPlatformProfile } from "@/server/platform/platform-reporting.service";
import { SalesContact } from "@/features/sales/SalesContact";
import { PartnerTaskDone } from "@/features/sales/PartnerTaskDone";
import { formatBillingAmount } from "@/features/platform/billing-format";

const time = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
function title(label: string, href: string) {
  return <Link className="flex items-center justify-between gap-2 hover:text-primary" href={href}><h2>{label}</h2><ChevronRight size={16} /></Link>;
}

export default async function PartnerDashboard() {
  const { actor } = await checkSalesPageAuthorization(["platform.sales.leads.view", "platform.sales.view_leads"]);
  if (!actor) return renderSalesAccessDenied();
  // Load the primary CRM data before opening connections for optional cards.
  const profile = await getPlatformProfile(actor);
  const data = await getSalesDashboardData(actor);
  const [wallet, targets, active] = await Promise.all([
    getPartnerWallet(actor).catch(() => null), getSalesPartnerTargetProgress(actor).catch(() => null),
    listAttributedPartnerSchools(actor, { status: "ACTIVE", page: 0 }).catch(() => null),
  ]);
  const { metrics, lists, access } = data;
  const tasks = [...lists.overdueFollowUps, ...lists.todayFollowUps];
  const cards = [
    { href: "leads", icon: Users, label: "Assigned leads", value: metrics.totalAssignedLeads },
    { href: "follow-ups", icon: ListChecks, label: "Due today", value: metrics.todayFollowUps },
    ...(access.canBookDemos ? [{ href: "demos", icon: CalendarClock, label: "Open demos", value: metrics.upcomingDemos }] : []),
    { href: "schools?status=ACTIVE", icon: School, label: "Active subscriptions", value: active ? String(active.total) : "Unavailable" },
  ];
  return <PageContainer className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-semibold tracking-tight">Hello, {profile.name.split(" ")[0]}</h1>
      <p className="partner-caption">{time.format(new Date())} IST · {metrics.overdueFollowUps} overdue · {metrics.todayFollowUps} due today</p></div>
      <div className="flex gap-2"><Button variant="outline" asChild><Link href="/partner/pipeline">View pipeline</Link></Button>
      {access.canBookDemos && <Button asChild><Link href="/partner/demos?create=1">Book demo</Link></Button>}</div>
    </div>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{cards.map(({ href, icon: Icon, label, value }) =>
      <Link className="partner-panel hover:border-primary" key={href} href={"/partner/" + href}>
        <div className="flex items-center justify-between gap-1"><span className="partner-caption">{label}</span><Icon className="text-primary" size={17} /></div>
        <strong className={typeof value === "string" && !active ? "text-sm" : "mt-2 block text-2xl tabular-nums"}>{value}</strong>
      </Link>)}</div>
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(19rem,1fr)]">
      <div className="grid min-w-0 gap-4">
        <section className="partner-panel">{title("Calls & follow-ups", "/partner/follow-ups")}
          {!tasks.length && <p className="partner-caption mt-4">You’re caught up. Open a lead to plan your next call.</p>}
          {tasks.map((task, index) => <div key={task.id} className="partner-row">
            <div className="min-w-0 flex-1 basis-44"><div className={index < lists.overdueFollowUps.length ? "text-xs font-semibold text-destructive" : "text-xs text-primary"}>
              {index < lists.overdueFollowUps.length && "Overdue · "}{time.format(task.dueAt)}</div>
              <Link className="text-sm font-semibold hover:text-primary" href={"/partner/leads/" + task.lead.id}>{task.lead.schoolName}</Link>
              <p className="partner-caption">{task.title} · {task.priority.toLowerCase()}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2"><SalesContact phone={task.lead.phone} />
              {access.canManageLeads && <PartnerTaskDone taskId={task.id} />}</div>
          </div>)}
          <Link className="mt-4 block text-sm font-medium text-primary" href="/partner/follow-ups">All follow-ups ({metrics.pendingFollowUps} pending) →</Link>
        </section>
        {access.canBookDemos && <section className="partner-panel">{title("Demo schedule", "/partner/demos")}
          {!lists.upcomingDemos.length && <p className="partner-caption mt-4">No open demos.</p>}
          {lists.upcomingDemos.map(demo => <Link className="partner-row text-sm hover:text-primary" key={demo.id} href={"/partner/demos/" + demo.id}>
            <div><strong>{demo.lead.schoolName}</strong><p className="partner-caption">{demo.status.replaceAll("_"," ")}</p></div>
            <span>{demo.confirmedAt ? time.format(demo.confirmedAt) : demo.requestedDate ? time.format(demo.requestedDate).split(",")[0] + " · " + (demo.preferredTimeSlot || "Confirm time") : "Choose a date"}</span>
          </Link>)}</section>}
        <section className="partner-panel">{title("Recent leads", "/partner/leads")}
          {!lists.recentLeads.length && <Link className="mt-4 block text-sm text-primary" href="/partner/leads/new">Add your first lead →</Link>}
          {lists.recentLeads.map(lead => <Link className="partner-row text-sm hover:text-primary" key={lead.id} href={"/partner/leads/" + lead.id}>
            <div><strong>{lead.schoolName}</strong><p className="partner-caption">{lead.city}</p></div><span className="partner-caption">{lead.status.replaceAll("_"," ")}</span>
          </Link>)}</section>
      </div>
      <div className="grid min-w-0 gap-4">
        <section className="partner-panel partner-balance">{title("Wallet", "/partner/wallet")}
          {!wallet ? <p className="mt-4 text-sm">Balance unavailable. Open wallet to retry.</p> : <>
          <p className="mt-5 text-xs">Available for withdrawal</p>
          <strong className="text-3xl tracking-tight">{formatBillingAmount(wallet.currency, wallet.balances.availableMinor)}</strong>
          <dl className="my-5 grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs text-blue-100">On hold</dt><dd>{formatBillingAmount(wallet.currency, wallet.balances.pendingMinor)}</dd></div>
            <div><dt className="text-xs text-blue-100">Lifetime net</dt><dd>{formatBillingAmount(wallet.currency, wallet.balances.lifetimeNetMinor)}</dd></div>
          </dl>
          <Link className="block rounded-lg bg-white p-2 text-center text-sm font-semibold text-blue-800" href="/partner/withdrawals">Withdrawals →</Link></>}
        </section>
        <section className="partner-panel">{title("Monthly targets", "/partner/targets")}
          {targets ? targets.metrics.map(m => <div className="mt-4" key={m.key}>
            <div className="flex justify-between gap-2 text-sm"><span>{m.label}</span><strong>{m.actual} / {m.target || "Not set"}</strong></div>
            {m.target > 0 && <progress aria-label={m.label} value={Math.min(m.target,m.actual)} max={m.target} />}
          </div>) : <p className="partner-caption mt-4">Targets unavailable</p>}
        </section>
        <section className="partner-panel">{title("Deal progress","/partner/pipeline")}
          <p className="partner-row text-sm">Won deals <strong>{metrics.schoolsConverted}</strong></p>
          {access.canManageOnboarding && <Link href="/partner/onboarding" className="partner-row text-sm">In onboarding <strong>{metrics.schoolsInOnboarding}</strong></Link>}
          <Link href="/partner/renewals" className="partner-row text-sm text-primary">Upcoming renewals →</Link>
        </section>
      </div>
    </div>
  </PageContainer>;
}
