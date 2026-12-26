import { schoolLink } from "@/features/platform/school-links";
import Link from "next/link";
import { Activity, ArrowUpRight, CheckCheck, Download, School, Search, Banknote, Building2, CalendarClock, CircleDollarSign, GraduationCap, Receipt, Users } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { AccessDeniedState, AreaChartWidget, Badge, BarChartWidget, Button, Card, CardContent, CardHeader, CardTitle, ChartEmpty, DonutChartWidget, LineChartWidget, NativeSelect, PageContainer } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { CompanyRefresh } from "@/features/platform/company-refresh";
import { formatBillingAmount, formatBillingDate, parseBillingPage } from "@/features/platform/billing-format";
import { getReportingPeriod, reportingBuckets } from "@/features/platform/reporting-period";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getCompanyDashboard } from "@/server/platform/company-dashboard.service";
import { getCompanyActions } from "@/server/platform/company-actions.service";
import { getCompanyAccountSettings } from "@/server/platform/company-settings.service";
import { DashboardFilters } from "@/features/platform/dashboard-filters";
import "./dashboard.css";

const views = { overview: "Overview", reports: "Reports", usage: "Usage" };

type Params = Record<string, string | string[] | undefined>;
const statuses = ["ACTIVE", "TRIAL", "PENDING", "SUSPENDED", "DRAFT", "INACTIVE", "ARCHIVED"];
const first = (value: Params[string]) => typeof value === "string" ? value : undefined;
const number = (value: number | null | undefined) => value === null || value === undefined ? "Unavailable" : new Intl.NumberFormat("en-IN").format(value);
const pretty = (value: string) => value.toLowerCase().replaceAll("_", " ").replace(/^./, (character) => character.toUpperCase());

function money(rows: { currency: string; minor: string }[] | null | undefined, preferredCurrency?: string) {
  if (!rows) return "Unavailable";
  if (!rows.length) return "0";
  return [...rows].sort((left, right) => Number(right.currency === preferredCurrency) - Number(left.currency === preferredCurrency)).map((row) => <span key={row.currency} className="block">{formatBillingAmount(row.currency, row.minor)}</span>);
}

function Metric({ title, value, detail, href, icon: Icon }: {
  title: string; value: ReactNode; detail: string; href: string; icon: typeof Building2;
}) {
  return <Link className="dashboard-metric" href={href} prefetch={false}>
    <div className="flex items-center gap-2.5">
      <span className="metric-icon"><Icon size={18} aria-hidden /></span>
      <span className="flex-1 text-[.82rem] font-medium">{title}</span>
      <ArrowUpRight className="text-muted-foreground" size={15} aria-hidden />
    </div>
    <strong>{value}</strong>
    <span className="text-xs text-muted-foreground">{detail}</span>
  </Link>;
}

function Chart({ title, detail, children, rows }: {
  title: string; detail: string; children: ReactNode; rows?: { label: string; values: string[] }[];
}) {
  return <Card className="dashboard-chart min-w-0">
    <CardHeader><CardTitle className="text-base">{title}</CardTitle><p className="text-xs text-muted-foreground">{detail}</p></CardHeader>
    <CardContent>
      {children}
      {!!rows?.length && <details className="mt-3 rounded-md border border-border">
        <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-primary">View data table</summary>
        <div className="max-h-56 overflow-auto">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">{title} values</caption>
            <tbody>{rows.map((row) => <tr key={row.label} className="border-t border-border">
              <th scope="row" className="whitespace-nowrap px-3 py-2 font-medium">{row.label}</th>
              {row.values.map((value, index) => <td key={index} className="whitespace-nowrap px-3 py-2 tabular-nums">{value}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      </details>}
    </CardContent>
  </Card>;
}

type Actor = NonNullable<Awaited<ReturnType<typeof getVerifiedPlatformActor>>>;

async function ActionCenter({ actor }: { actor: Actor }) {
  const actions = await getCompanyActions(actor).catch(() => null);
  return <Card className="dashboard-actions min-w-0">
    <CardHeader><CardTitle className="text-base">Action center</CardTitle><p className="text-xs text-muted-foreground">Highest priority first</p></CardHeader>
    <CardContent>
      {!actions ? <p role="alert" className="text-sm text-muted-foreground">Action center unavailable. Refresh the dashboard to try again.</p> :
        <>
          {!!actions.unavailable && <p className="mb-3 text-xs text-muted-foreground">Some workflows could not be loaded.</p>}
          {actions.items.length ? <ul className="max-h-72 divide-y divide-border overflow-y-auto pr-1">{actions.items.map((task) => <li key={task.id} className="flex items-start justify-between gap-3 py-3 first:pt-0">
            <div className="min-w-0 space-y-1">
              <Link href={task.href} className="block break-words text-sm font-medium text-primary hover:underline">{task.title}</Link>
              <p className="break-words text-xs text-muted-foreground">{task.subject} · {formatBillingDate(task.date)}</p>
              <p className="text-xs text-muted-foreground">{pretty(task.status)}</p>
            </div>
            <Badge variant={task.priority === "urgent" ? "destructive" : "outline"}>{task.priority}</Badge>
          </li>)}</ul> : !actions.unavailable && <div className="grid min-h-48 place-content-center justify-items-center gap-3 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-teal-500/10 text-teal-700 dark:text-teal-300"><CheckCheck aria-hidden /></span>
            <p className="text-sm font-medium">No pending actions</p>
          </div>}
        </>}
    </CardContent>
  </Card>;
}

export default async function CompanyDashboard({ searchParams }: { searchParams: Promise<Params> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const [access, exportAccess, params, company] = await Promise.all([
    authorizePlatformPermission({ actor, permission: "platform.schools.view" }),
    authorizePlatformPermission({ actor, permission: "platform.dashboard.view" }),
    searchParams,
    getCompanyAccountSettings(actor).catch(() => null),
  ]);
  if (!access.allowed || access.scope !== "PLATFORM") return <AccessDeniedState />;
  const range = getReportingPeriod({ period: first(params.period), from: first(params.from), to: first(params.to), group: first(params.group) });
  const search = first(params.schoolSearch)?.trim().slice(0, 100);
  const candidate = first(params.schoolStatus);
  const status = candidate && statuses.includes(candidate) ? candidate : undefined;
  const sort = first(params.schoolSort) === "name" ? "name" as const : "recent" as const;
  const requestedView = first(params.view);
  const view = requestedView === "reports" || requestedView === "usage" ? requestedView : "overview";
  const schoolPage = parseBillingPage(params.schoolPage);
  const dashboard = await getCompanyDashboard(actor, range, { search, status, sort, page: schoolPage }, view);
  const { network, growth, payments, invoices, plans, sales, tickets, recent, mobile } = dashboard;
  const count = network?.schools;
  const buckets = reportingBuckets(range);
  const bucketFormat = new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC", ...(range.group === "year" ? { year: "numeric" } :
      range.group === "month" ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" }),
  });
  const labelBucket = (value: string) => bucketFormat.format(new Date(value + "T00:00:00Z"));
  const growthByDate = new Map(growth?.map((point) => [point.bucket, point]));
  const growthSeries = growth?.length ? buckets.map((bucket) => growthByDate.get(bucket) ?? { bucket, current: 0, previous: 0 }) : [];
  const totalNew = growth?.reduce((sum, row) => sum + row.current, 0);
  const priorNew = growth?.reduce((sum, row) => sum + row.previous, 0);
  const growthDetail = priorNew && totalNew !== undefined ? new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" }).format((totalNew - priorNew) / priorNew) + " vs prior period"
    : priorNew === 0 ? "Previous period: 0" : "Selected period";
  const schoolStates = count ? [
    { name: "Active", value: count.active }, { name: "Trial", value: count.trial }, { name: "Suspended", value: count.suspended },
    { name: "Pending", value: count.pending }, { name: "Draft", value: count.draft },
    { name: "Other", value: Math.max(count.total - count.active - count.trial - count.suspended - count.pending - count.draft, 0) },
  ] : [];
  const salesStats = sales ? [
    { label: "Leads received", value: sales.total }, { label: "Contacted or further along", value: sales.contacted },
    { label: "Demos created", value: sales.demos }, { label: "Converted schools", value: sales.converted },
  ] : [];
  const supportStats = tickets ? [
    { label: "Open", value: tickets.open }, { label: "In progress", value: tickets.inProgress },
    { label: "Resolved in period", value: tickets.resolved }, { label: "Overdue", value: tickets.overdue },
  ] : [];
  const preferences = company?.preferences;
  const { access: can } = dashboard;
  const from = range.start.toISOString().slice(0, 10);
  const end = new Date(range.end.getTime() - 86_400_000);
  const to = end.toISOString().slice(0, 10);
  const exportQuery = new URLSearchParams({ period: range.preset });
  if (range.preset === "custom") {
    exportQuery.set("from", from);
    exportQuery.set("to", to);
  }
  if (first(params.group) === range.group) exportQuery.set("group", range.group);
  const query = new URLSearchParams(exportQuery);
  if (search) query.set("schoolSearch", search);
  if (status) query.set("schoolStatus", status);
  if (sort === "name") query.set("schoolSort", sort);
  if (schoolPage) query.set("schoolPage", String(schoolPage));
  function viewUrl(nextView: string) {
    const next = new URLSearchParams(query);
    next.set("view", nextView);
    return "/admin?" + next.toString();
  }
  function urlForPage(page: number) {
    const next = new URLSearchParams(query);
    next.set("schoolPage", String(page));
    return "/admin?" + next.toString() + "#recent-schools";
  }
  const keep = [...query].filter(([key]) => key.startsWith("school"));
  keep.push(["view", view]);
  const directoryOrigin = viewUrl("overview") + "#recent-schools";
  const clearSchools = "/admin?" + exportQuery.toString() + "#recent-schools";
  const date = new Intl.DateTimeFormat(preferences?.language === "hi" ? "hi-IN" : "en-IN", {
    dateStyle: preferences?.dateFormat ?? "medium", timeZone: "UTC",
  });
  const updated = dashboard.refreshedAt?.toLocaleTimeString("en-IN", {
    timeStyle: "short", timeZone: preferences?.timezone ?? "UTC",
  });
  return (
    <PageContainer className="admin-dashboard">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-[1.8rem]">Company dashboard</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>{date.format(range.start)} – {date.format(end)} UTC</span>
            {updated && <span>Updated {updated} {preferences?.timezone ?? "UTC"}</span>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <CompanyRefresh />
          {exportAccess.allowed && exportAccess.scope === "PLATFORM" && !range.error &&
            <Button asChild variant="outline"><a href={"/api/v1/platform/company/dashboard?" + exportQuery.toString()} download>
              <Download size={15} aria-hidden /> Export CSV
            </a></Button>}
        </div>
      </header>
      <div className="dashboard-toolbar">
        <nav aria-label="Dashboard views">
          {Object.entries(views).map(([id, label]) => <Link key={id} href={viewUrl(id)} scroll={false} prefetch={false}
            aria-current={view === id ? "page" : undefined}>{label}</Link>)}
        </nav>
        <DashboardFilters key={exportQuery.toString()} preset={range.preset} group={exportQuery.get("group") ?? ""}
          from={from} to={to} today={range.today.toISOString().slice(0, 10)} keep={keep} />
      </div>
      {range.error && <p role="alert" className="text-sm text-destructive">{range.error}</p>}
      {view === "overview" && <>
        {count?.total === 0 && can.createSchool && <Card className="flex flex-row flex-wrap items-center justify-between gap-3 p-4">
          <p className="font-medium">Set up your school network</p>
          <Button asChild size="sm"><Link href={schoolLink("/admin/schools/new",directoryOrigin)}>Add your first school</Link></Button>
        </Card>}
        <section aria-label="Business metrics" className="dashboard-metrics">
          <Metric title="Total schools" icon={Building2} value={number(count?.total)}
            detail={count ? number(count.active) + " active schools" : "Current registrations"} href="/admin/schools" />
          {can.subscriptions ?
            <Metric title="Monthly recurring revenue" icon={CircleDollarSign} value={money(plans?.mrr, preferences?.currency)}
              detail="Current subscription value" href="/admin/subscriptions?status=ACTIVE" /> :
            <Metric title="Active schools" icon={GraduationCap} value={number(count?.active)} detail="Current status" href="/admin/schools?status=ACTIVE" />}
          {can.payments ?
            <Metric title="Net collections" icon={Banknote} value={money(payments, preferences?.currency)}
              detail="After refunds and reversals" href="/admin/billing/payments" /> :
            <Metric title="New schools" icon={School} value={number(totalNew)} detail={growthDetail} href="#school-growth" />}
          {can.subscriptions ?
            <Metric title="Upcoming renewals" icon={CalendarClock} value={number(plans?.soon)}
              detail="Due in the next 30 days" href="/admin/subscriptions?status=renewing" /> :
            <Metric title="Trial schools" icon={CalendarClock} value={number(count?.trial)} detail="Currently on trial" href="/admin/schools?status=TRIAL" />}
        </section>
        <section className="dashboard-focus" aria-label="School growth and actions" id="school-growth">
          <Chart title="School growth" detail={growth ? number(totalNew) + " new schools · " + growthDetail : "Registrations by reporting interval"}
          rows={growthSeries.map((row) => ({ label: row.bucket, values: [number(row.current) + " current", number(row.previous) + " previous"] }))}>
          {growthSeries.length === 1 ? <BarChartWidget label="School registrations" data={[{bucket: labelBucket(growthSeries[0].bucket), current: growthSeries[0].current, previous: growthSeries[0].previous}]}
          xKey="bucket" series={[{ key: "current", label: "Selected period" }, { key: "previous", label: "Previous period" }]} height={230} showLegend /> : growthSeries.length ? <AreaChartWidget data={growthSeries.map((row) => ({ bucket: labelBucket(row.bucket), current: row.current, previous: row.previous }))}
            xKey="bucket" series={[{ key: "current", label: "Selected period" }, { key: "previous", label: "Previous period" }]}
            label="School registrations by reporting interval" height={230} showLegend /> : <ChartEmpty label={growth ? "No registrations in either period" : "Registration data unavailable"} />}
        </Chart>
        <Suspense fallback={<Card className="p-5 text-sm text-muted-foreground" role="status"><Activity size={16} />Loading action center…</Card>}>
          <ActionCenter actor={actor} />
        </Suspense>
        </section>
        <Card id="recent-schools" className="min-w-0 scroll-mt-20">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Recent schools</CardTitle>
            <Link href="/admin/schools" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              View all schools <ArrowUpRight size={15} aria-hidden />
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            <form key={query.toString()} className="dashboard-directory" action="/admin#recent-schools">
              {[...exportQuery].map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
              <label className="relative min-w-0">
                <Search className="absolute left-3 top-2.5 text-muted-foreground" size={16} aria-hidden />
                <input name="schoolSearch" aria-label="Search recent schools" placeholder="School name or code" maxLength={100} defaultValue={search}
                  className="h-9 w-full rounded-md border border-border bg-card pl-9 pr-3 text-sm" />
              </label>
              <NativeSelect name="schoolStatus" aria-label="School status" defaultValue={status ?? ""}><option value="">All statuses</option>{statuses.map((entry) => <option key={entry} value={entry}>{pretty(entry)}</option>)}</NativeSelect>
              <NativeSelect name="schoolSort" aria-label="Sort schools" defaultValue={sort}><option value="recent">Newest first</option><option value="name">Name A–Z</option></NativeSelect>
              <Button variant="outline" type="submit">Filter</Button>
              {(search || status || sort === "name") && <Link href={clearSchools} className="text-sm text-primary hover:underline">Clear filters</Link>}
            </form>
            {!recent ? <p role="alert" className="py-3 text-sm text-muted-foreground">The school directory is unavailable. Refresh to try again.</p> : recent.items.length ? <>
              <div className="overflow-x-auto">
                <table className="dashboard-schools w-full text-left text-sm">
                  <caption className="sr-only">Schools ordered by {sort === "name" ? "name" : "registration date"}</caption>
                  <thead><tr>
                    <th scope="col">School</th><th scope="col">Status</th>
                    {can.analytics && <th scope="col">Students</th>}
                    {can.subscriptions && <th scope="col">Subscription</th>}
                    <th scope="col">Registered</th><th scope="col">Details</th>
                  </tr></thead>
                  <tbody>{recent.items.map((school) => {
                    const sub = recent.subscriptions.find((row) => row.schoolId === school.id);
                    const owner = recent.owners.find((row) => row.school_id === school.id);
                    const population = recent.population.find((row) => row.school_id === school.id);
                    return <tr key={school.id}>
                      <th scope="row"><div className="flex items-center gap-3">
                        {population?.logo ?
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={"/api/public/website-media/" + school.id + "/" + population.logo} alt="" width={34} height={34} loading="lazy" className="size-9 shrink-0 rounded-lg object-contain" /> :
                          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">{school.name.slice(0, 2).toUpperCase()}</span>}
                        <div className="min-w-0"><Link href={schoolLink("/admin/schools/" + school.id, directoryOrigin)} className="block font-semibold hover:text-primary hover:underline">{school.name}</Link>
                          <span className="text-xs font-normal text-muted-foreground">{school.schoolCode}</span></div>
                      </div></th>
                      <td data-label="Status"><Badge variant={school.status === "ACTIVE" ? "success" : school.status === "SUSPENDED" ? "destructive" : "outline"}>{pretty(school.status)}</Badge></td>
                      {can.analytics && <td data-label="Students" className="tabular-nums">{population ? number(population.students) : "—"}</td>}
                      {can.subscriptions && <td data-label="Subscription">{sub ? <span>{sub.name}<span className="block text-xs text-muted-foreground">{pretty(sub.status)}</span></span> : "—"}</td>}
                      <td data-label="Registered">{formatBillingDate(school.createdAt)}</td>
                      <td data-label="Details"><details>
                        <summary className="cursor-pointer text-primary">Review<span className="sr-only"> {school.name}</span></summary>
                        <div className="mt-2 grid gap-2 text-xs">
                          <span>{[school.city, school.stateProvince].filter(Boolean).join(", ") || "Location unknown"}</span>
                          {can.owners && <span>Owner · {owner?.owner ?? "—"}</span>}
                          {sub && <span>Renewal · {formatBillingDate(sub.renewalAt)}</span>}
                          <Link href={schoolLink("/admin/schools/" + school.id, directoryOrigin)}>School profile</Link>
                          {sub && <Link href={"/admin/subscriptions?record=" + sub.id}>Subscription</Link>}
                          {can.websites && <Link href={"/admin/websites?search=" + encodeURIComponent(school.schoolCode)}>Website</Link>}
                          {can.mobile && <Link href={"/admin/mobile-apps?schoolId=" + school.id}>Applications</Link>}
                          {can.payments && <Link href={"/admin/billing/payments?schoolId=" + school.id}>Payments</Link>}
                          {can.activity && <Link href={"/admin/activity?school=" + school.id}>Activity</Link>}
                        </div>
                      </details></td>
                    </tr>;
                  })}</tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>{number(recent.page * recent.pageSize + 1)}–{number(recent.page * recent.pageSize + recent.items.length)} of {number(recent.total)} schools</span>
                <div className="flex gap-3">
                  {recent.page > 0 && <Link className="text-primary hover:underline" href={urlForPage(recent.page - 1)}>Previous</Link>}
                  {(recent.page + 1) * recent.pageSize < recent.total && <Link className="text-primary hover:underline" href={urlForPage(recent.page + 1)}>Next</Link>}
                </div>
              </div>
            </> : <div className="space-y-2 text-sm text-muted-foreground">
              <p>{search || status || recent.page ? "No schools match this view." : "No schools registered yet."}</p>
              {recent.page > 0 && <Link className="text-primary hover:underline" href={urlForPage(0)}>Return to first page</Link>}
            </div>}
          </CardContent>
        </Card>
      </>}
      {view === "reports" && <>
        <section aria-label="Business reports" className="dashboard-metrics">
          <Metric title="Active schools" icon={GraduationCap} value={number(count?.active)} detail="Current status" href="/admin/schools?status=ACTIVE" />
          <Metric title="Trial schools" icon={School} value={number(count?.trial)} detail="Currently on trial" href="/admin/schools?status=TRIAL" />
          <Metric title="Suspended schools" icon={Building2} value={number(count?.suspended)} detail="Current status" href="/admin/schools?status=SUSPENDED" />
          {can.subscriptions && <Metric title="Expired subscriptions" icon={CalendarClock} value={number(plans?.expired)} detail="Current status" href="/admin/subscriptions?status=EXPIRED" />}
          {can.payments && <Metric title="Pending payments" icon={Receipt} value={number(dashboard.pendingPayments)} detail="Awaiting verification" href="/admin/billing/payments?status=pending" />}
          {can.sales && <Metric title="Active sales partners" icon={Users} value={number(sales?.partners)} detail="Active assignments" href="/admin/sales/partners" />}
          {can.invoices && <>
            <Metric title="Outstanding invoices" icon={Receipt} value={money(invoices?.filter((row) => row.outstanding !== "0").map((row) => ({ currency: row.currency, minor: row.outstanding })), preferences?.currency)}
              detail="Current open balance" href="/admin/billing/invoices?status=outstanding" />
            <Metric title="Overdue balance" icon={CalendarClock} value={money(invoices?.map((row) => ({ currency: row.currency, minor: row.overdue })), preferences?.currency)}
              detail="Past the due date" href="/admin/billing/invoices" />
            <Metric title="Invoices issued" icon={Receipt} value={money(invoices?.map((row) => ({ currency: row.currency, minor: row.issued })), preferences?.currency)}
              detail="Selected reporting period" href="/admin/billing/invoices" />
          </>}
        </section>
        {can.invoices && <Link href="/admin/finance/profit-loss" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">View company expenses and profit &amp; loss <ArrowUpRight size={16} aria-hidden /></Link>}
        <section aria-label="Business charts" className="grid gap-4 xl:grid-cols-2">
          {can.payments && <Chart title="Revenue trend" detail="Net collection by currency compared with the preceding period"
          rows={payments?.flatMap((flow) => flow.series.map((row) => ({ label: flow.currency + " · " + row.bucket, values: [formatBillingAmount(flow.currency, row.current) + " current", formatBillingAmount(flow.currency, row.previous) + " previous"] })))}>
          {payments?.length ? payments.map((flow) => {
            const fraction = new Intl.NumberFormat("en", { style: "currency", currency: flow.currency }).resolvedOptions().maximumFractionDigits ?? 2;
            const points = new Map(flow.series.map((point) => [point.bucket, point]));
            const series = buckets.map((bucket) => points.get(bucket) ?? { bucket, current: "0", previous: "0" });
            return <div key={flow.currency} className="mb-5 last:mb-0">
              <h3 className="mb-2 text-sm font-semibold">{flow.currency}</h3>
              <LineChartWidget label={flow.currency + " net collection"} data={series.map((row) => ({
                period: labelBucket(row.bucket), current: Number(row.current) / 10 ** fraction, previous: Number(row.previous) / 10 ** fraction,
              }))} xKey="period" series={[{ key: "current", label: "Current" }, { key: "previous", label: "Previous" }]} height={230} valueFormat="currency" currencyCode={flow.currency} showLegend />
              <p className="mt-3 break-words text-xs text-muted-foreground">
                Captured {formatBillingAmount(flow.currency, flow.collectedMinor)} · Refunded {formatBillingAmount(flow.currency, flow.refundedMinor)} · Reversed {formatBillingAmount(flow.currency, flow.reversedMinor)}
              </p>
            </div>;
          }) : <ChartEmpty label={payments ? "No collection records in either period" : "Collection data unavailable"} />}
        </Chart>}
          {can.subscriptions && <Chart title="Subscription distribution" detail="Current active and trial schools by plan and billing cycle"
          rows={plans?.plans.map((row) => ({ label: row.plan + " · " + pretty(row.cycle), values: [number(row.schools)] }))}>
          {plans?.plans.length ? <DonutChartWidget data={plans.plans.slice(0, 12).map((row) => ({ name: row.plan + " · " + pretty(row.cycle), value: row.schools }))} label="Subscription distribution, top 12 plan and cycle combinations" height={245} /> : <ChartEmpty label={plans ? "No current subscriptions" : "Subscription data unavailable"} />}
        </Chart>}
          {can.sales && <Chart title="Sales performance" detail={sales && sales.total ? "Selected lead cohort · " + new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 }).format(sales.won / sales.total) + " won" : "Selected reporting period"}
          rows={salesStats.map((row) => ({ label: row.label, values: [number(row.value)] }))}>
          {sales ? <BarChartWidget data={salesStats} xKey="label" series={[{ key: "value", label: "Records" }]} label="Sales performance" height={245} /> : <ChartEmpty label="Sales performance unavailable" />}
        </Chart>}
          {can.support && <Chart title="Support overview" detail="Current queue and overdue SLAs, plus resolutions in the selected period"
          rows={supportStats.map((row) => ({ label: row.label, values: [number(row.value)] }))}>
          {tickets ? <BarChartWidget data={supportStats} xKey="label" series={[{ key: "value", label: "Tickets" }]} label="Support ticket counts" height={245} /> : <ChartEmpty label="Support overview unavailable" />}
        </Chart>}
        </section>
      </>}
      {view === "usage" && <section aria-label="Platform usage" className="dashboard-usage">
        <Chart title="Platform usage" detail="Current school status and operational records"
          rows={schoolStates.map((row) => ({ label: row.name, values: [number(row.value)] }))}>
          {schoolStates.some((row) => row.value > 0) ? <DonutChartWidget data={schoolStates.filter((row) => row.value > 0)} label="Schools by current status" height={200} /> :
            <ChartEmpty label={network ? "No schools registered" : "Usage data unavailable"} />}
          <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
            {can.analytics && <div><dt className="text-xs text-muted-foreground">Student records</dt><dd>{number(dashboard.population?.students)}</dd></div>}
            {can.analytics && <div><dt className="text-xs text-muted-foreground">Employee records</dt><dd>{number(dashboard.population?.employees)}</dd></div>}
            {can.branches && <div><dt className="text-xs text-muted-foreground">Total branches</dt><dd>{number(network?.branches?.total)}</dd></div>}
            {can.branches && <div><dt className="text-xs text-muted-foreground">Active branches</dt><dd>{number(network?.branches?.active)}</dd></div>}
            {can.websites && <div><dt className="text-xs text-muted-foreground">Websites with published pages</dt><dd>{number(network?.websites?.withPublishedPages)}</dd></div>}
            {can.mobile && <div><dt className="text-xs text-muted-foreground">Published releases</dt><dd>{number(mobile)}</dd></div>}
            {can.websiteUsage && <div><dt className="text-xs text-muted-foreground">Tracked website views in period</dt><dd>{dashboard.websiteViews === null ? "Unavailable" : new Intl.NumberFormat("en-IN").format(dashboard.websiteViews)}</dd></div>}
            {can.distribution && <div><dt className="text-xs text-muted-foreground">Android download requests in period</dt><dd>{number(dashboard.distribution ? dashboard.distribution.find((row) => row.eventType === "ANDROID_DOWNLOAD_REQUESTED")?._count._all ?? 0 : null)}</dd></div>}
            {can.distribution && <div><dt className="text-xs text-muted-foreground">iPhone PWA launches in period</dt><dd>{number(dashboard.distribution ? dashboard.distribution.find((row) => row.eventType === "PWA_STANDALONE_LAUNCH")?._count._all ?? 0 : null)}</dd></div>}
            {network?.access.system && <div><dt className="text-xs text-muted-foreground">Tracked storage</dt><dd>{network?.storage ? new Intl.NumberFormat("en-IN").format(BigInt(network.storage.trackedBytes)) + " bytes" : "Unavailable"}</dd></div>}
          </dl>
        </Chart>
      </section>}
    </PageContainer>
  );
}
