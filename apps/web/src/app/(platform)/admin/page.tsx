import Link from "next/link";
import { Activity, ArrowRight, Banknote, Building2, CalendarClock, CircleDollarSign, GraduationCap, Receipt, Users } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { AccessDeniedState, AreaChartWidget, Badge, BarChartWidget, Button, Card, CardContent, CardHeader, CardTitle, ChartEmpty, DonutChartWidget, LineChartWidget, NativeSelect, PageContainer, Sparkline } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { CompanyRefresh } from "@/features/platform/company-refresh";
import { formatBillingAmount, formatBillingDate, parseBillingPage } from "@/features/platform/billing-format";
import { getReportingPeriod, periodLabels, reportingBuckets } from "@/features/platform/reporting-period";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getCompanyDashboard } from "@/server/platform/company-dashboard.service";
import { getCompanyActions } from "@/server/platform/company-actions.service";
import { getCompanyAccountSettings } from "@/server/platform/company-settings.service";
import { getPlatformProfile } from "@/server/platform/platform-reporting.service";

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

function Metric({ title, value, detail, href, icon: Icon, series }: {
  title: string; value: ReactNode; detail: string; href?: string; icon: typeof Building2; series?: number[];
}) {
  return <Card className="min-w-0 gap-0 overflow-hidden rounded-xl py-0 shadow-none">
    <CardContent className="space-y-2 p-4">
      <div className="flex items-center justify-between gap-2"><p className="text-sm font-medium text-muted-foreground">{title}</p><Icon className="size-4 shrink-0 text-primary" aria-hidden /></div>
      <div className="break-words text-[1.4rem] font-semibold leading-tight tracking-tight tabular-nums">{value}</div>
      <p className="text-xs leading-relaxed text-muted-foreground">{detail}</p>
      {!!series?.length && <Sparkline values={series} label={title + " trend"} />}
      {href && <Link className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline" href={href}>View details <ArrowRight size={12} /></Link>}
    </CardContent>
  </Card>;
}

function Chart({ title, detail, children, rows }: {
  title: string; detail: string; children: ReactNode; rows?: { label: string; values: string[] }[];
}) {
  return <Card className="min-w-0 rounded-xl shadow-none">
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
  return <Card className="min-w-0 rounded-xl shadow-none">
    <CardHeader><CardTitle className="text-base">Today’s action center</CardTitle><p className="text-xs text-muted-foreground">Open items ordered by priority.</p></CardHeader>
    <CardContent>
      {!actions ? <p role="alert" className="text-sm text-muted-foreground">Action center unavailable. Refresh the dashboard to try again.</p> :
        <>
          {!!actions.unavailable && <p className="mb-3 text-xs text-muted-foreground">Some workflows could not be loaded.</p>}
          {actions.items.length ? <ul className="divide-y divide-border">{actions.items.map((task) => <li key={task.id} className="flex items-start justify-between gap-3 py-3 first:pt-0">
            <div className="min-w-0 space-y-1">
              <Link href={task.href} className="block break-words text-sm font-medium text-primary hover:underline">{task.title}</Link>
              <p className="break-words text-xs text-muted-foreground">{task.subject} · {formatBillingDate(task.date)}</p>
              <p className="text-xs text-muted-foreground">{pretty(task.status)}</p>
            </div>
            <Badge variant={task.priority === "urgent" ? "destructive" : "outline"}>{task.priority}</Badge>
          </li>)}</ul> : <p className="text-sm text-muted-foreground">No actions to review.</p>}
        </>}
    </CardContent>
  </Card>;
}

export default async function CompanyDashboard({ searchParams }: { searchParams: Promise<Params> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const [access, exportAccess, params, profile, company] = await Promise.all([
    authorizePlatformPermission({ actor, permission: "platform.schools.view" }),
    authorizePlatformPermission({ actor, permission: "platform.dashboard.view" }),
    searchParams,
    getPlatformProfile(actor),
    getCompanyAccountSettings(actor).catch(() => null),
  ]);
  if (!access.allowed || access.scope !== "PLATFORM") return <AccessDeniedState />;
  const range = getReportingPeriod({ period: first(params.period), from: first(params.from), to: first(params.to), group: first(params.group) });
  const search = first(params.schoolSearch)?.trim().slice(0, 100);
  const candidate = first(params.schoolStatus);
  const status = candidate && statuses.includes(candidate) ? candidate : undefined;
  const sort = first(params.schoolSort) === "name" ? "name" as const : "recent" as const;
  const dashboard = await getCompanyDashboard(actor, range, { search, status, sort, page: parseBillingPage(params.schoolPage) });
  const { network, growth, payments, invoices, plans, sales, tickets, recent, mobile } = dashboard;
  const count = network?.schools;
  const buckets = reportingBuckets(range);
  const labelBucket = (value: string) => range.group === "year" ? value.slice(0, 4) : range.group === "month" ? value.slice(0, 7) : value.slice(5);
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
  const query = new URLSearchParams(Object.entries(params).flatMap(([key, value]) => typeof value === "string" ? [[key, value]] : []));
  const urlForPage = (page: number) => { const next = new URLSearchParams(query); next.set("schoolPage", String(page)); return "/admin?" + next.toString() + "#recent-schools"; };
  const preferences = company?.preferences;
  const dashboardDate = new Intl.DateTimeFormat(preferences?.language === "hi" ? "hi-IN" : "en-IN", {
    dateStyle: preferences?.dateFormat ?? "medium", timeZone: preferences?.timezone ?? "UTC",
  });
  const dateText = (date: Date) => formatBillingDate(date);
  const options = Object.entries(periodLabels);
  const rangeSummary = dateText(range.start) + " – " + dateText(new Date(range.end.getTime() - 86_400_000)) + " UTC";
  const exportQuery = new URLSearchParams();
  for (const key of ["period", "from", "to", "group"]) if (query.has(key)) exportQuery.set(key, query.get(key)!);
  return (
    <PageContainer className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>{dashboardDate.format(range.now)} · {preferences?.timezone ?? "UTC"}</span><span aria-hidden>·</span><span>{periodLabels[range.preset]}</span></div>
          <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-[1.75rem]">Welcome back, {profile.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Company dashboard</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {exportAccess.allowed && <Button asChild variant="outline"><Link href={"/api/v1/platform/company/dashboard?" + exportQuery.toString()} prefetch={false}>Export summary</Link></Button>}
          <CompanyRefresh />
        </div>
      </header>
      <Card className="rounded-xl py-0 shadow-none"><CardContent className="p-4">
        <form className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-xs font-medium">Reporting period
            <NativeSelect name="period" defaultValue={range.preset}>{options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</NativeSelect>
          </label>
          <label className="grid gap-1 text-xs font-medium">Custom from
            <input className="h-9 rounded-md border border-border bg-background px-2 text-sm" type="date" name="from" defaultValue={first(params.from)} max={range.today.toISOString().slice(0, 10)} />
          </label>
          <label className="grid gap-1 text-xs font-medium">Custom to
            <input className="h-9 rounded-md border border-border bg-background px-2 text-sm" type="date" name="to" defaultValue={first(params.to)} max={range.today.toISOString().slice(0, 10)} />
          </label>
          <label className="grid gap-1 text-xs font-medium">Chart interval
            <NativeSelect name="group" defaultValue={range.group}>
              <option value="day">Daily</option><option value="week">Weekly</option><option value="month">Monthly</option><option value="year">Yearly</option>
            </NativeSelect>
          </label>
          <Button type="submit" size="sm">Apply</Button>
        </form>
        {range.error && <p role="alert" className="mt-2 text-sm text-destructive">{range.error}</p>}
        <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
          <span>{rangeSummary} · Financial year starts 1 April</span>
          <span>{dashboard.refreshedAt ? "Last refresh " + dashboard.refreshedAt.toISOString().slice(11, 19) + " UTC" : "Refresh unavailable"}</span>
        </div>
      </CardContent></Card>

      {count?.total === 0 && <Card className="rounded-xl py-0 shadow-none">
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <p className="mr-auto text-sm font-medium">Set up your school network</p>
          <Button asChild size="sm"><Link href="/admin/schools/new">Add your first school</Link></Button>
          <Button asChild size="sm" variant="outline"><Link href="/admin/billing/workflows/plan">Configure a plan</Link></Button>
          <Button asChild size="sm" variant="outline"><Link href="/admin/settings/company">Set company information</Link></Button>
        </CardContent>
      </Card>}

      <section aria-label="Business metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric title="Total schools" icon={Building2} value={number(count?.total)} detail="Registered schools, current total" href="/admin/schools" />
        <Metric title="Active schools" icon={GraduationCap} value={number(count?.active)} detail="Current school status" href="/admin/schools?status=ACTIVE" />
        <Metric title="Monthly recurring revenue" icon={CircleDollarSign} value={money(plans?.mrr, preferences?.currency)} detail="Current recurring subscription value by currency" href={dashboard.access.subscriptions ? "/admin/subscriptions?status=ACTIVE" : undefined} />
        <Metric title="Total collection" icon={Banknote} value={money(payments, preferences?.currency)} detail="Selected period, after completed refunds and reversals" href={dashboard.access.finance ? "/admin/billing/payments" : undefined} />
        <Metric title="Trial schools" icon={GraduationCap} value={number(count?.trial)} detail="Current school status" href="/admin/schools?status=TRIAL" />
        <Metric title="Upcoming renewals" icon={CalendarClock} value={number(plans?.soon)} detail="Next 30 days" href={dashboard.access.subscriptions ? "/admin/subscriptions?status=renewing" : undefined} />
        <Metric title="Pending payments" icon={Receipt} value={number(dashboard.pendingPayments)} detail="Manual payments awaiting verification" href={dashboard.access.finance ? "/admin/billing/payments?status=pending" : undefined} />
        <Metric title="Active sales partners" icon={Users} value={number(sales?.partners)} detail="Active platform assignments" href={dashboard.access.sales ? "/platform/roles" : undefined} />
      </section>

      <section aria-label="Additional metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric title="New schools" icon={Building2} value={number(totalNew)} detail={growthDetail} series={growthSeries.map((row) => row.current)} />
        <Metric title="Suspended schools" icon={Building2} value={number(count?.suspended)} detail="Current status" href="/admin/schools?status=SUSPENDED" />
        <Metric title="Expired subscriptions" icon={CalendarClock} value={number(plans?.expired)} detail="Current subscription status" href={dashboard.access.subscriptions ? "/admin/subscriptions?status=EXPIRED" : undefined} />
        <Metric title="Outstanding invoices" icon={Receipt} value={money(invoices?.filter((row) => row.outstanding !== "0").map((row) => ({ currency: row.currency, minor: row.outstanding })), preferences?.currency)} detail="Current open balance after allocated payments" href={dashboard.access.finance ? "/admin/billing/invoices?status=outstanding" : undefined} />
      </section>

      <Card className="py-0 shadow-none"><CardContent className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
        <div><p className="text-xs text-muted-foreground">Invoices issued in period</p><p className="break-words text-sm font-semibold">{money(invoices?.map((row) => ({ currency: row.currency, minor: row.issued })))}</p></div>
        <div><p className="text-xs text-muted-foreground">Overdue balance</p><p className="break-words text-sm font-semibold">{money(invoices?.map((row) => ({ currency: row.currency, minor: row.overdue })))}</p></div>
        <div><p className="text-xs text-muted-foreground">Company expenses</p><p className="text-sm font-semibold">Unavailable</p></div>
        <div><p className="text-xs text-muted-foreground">Net business income</p><p className="text-sm font-semibold">Unavailable</p></div>
      </CardContent></Card>

      <section aria-label="Business charts" className="grid gap-4 xl:grid-cols-2">
        <Chart title="Revenue trend" detail="Net collection by currency compared with the preceding period"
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
        </Chart>
        <Chart title="School growth" detail="Registrations in the selected and preceding periods"
          rows={growthSeries.map((row) => ({ label: row.bucket, values: [number(row.current) + " current", number(row.previous) + " previous"] }))}>
          {growthSeries.length ? <AreaChartWidget data={growthSeries.map((row) => ({ bucket: labelBucket(row.bucket), current: row.current, previous: row.previous }))}
            xKey="bucket" series={[{ key: "current", label: "Registrations" }, { key: "previous", label: "Previous period" }]}
            label="School registrations by reporting interval" height={230} showLegend /> : <ChartEmpty label={growth ? "No registrations in either period" : "Registration data unavailable"} />}
        </Chart>
        <Chart title="Subscription distribution" detail="Current active and trial schools by plan and billing cycle"
          rows={plans?.plans.map((row) => ({ label: row.plan + " · " + pretty(row.cycle), values: [number(row.schools)] }))}>
          {plans?.plans.length ? <DonutChartWidget data={plans.plans.slice(0, 12).map((row) => ({ name: row.plan + " · " + pretty(row.cycle), value: row.schools }))} label="Subscription distribution, top 12 plan and cycle combinations" height={245} /> : <ChartEmpty label={plans ? "No current subscriptions" : "Subscription data unavailable"} />}
        </Chart>
        <Chart title="Sales performance" detail={sales && sales.total ? "Selected lead cohort · " + new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 }).format(sales.won / sales.total) + " won" : "Selected reporting period"}
          rows={salesStats.map((row) => ({ label: row.label, values: [number(row.value)] }))}>
          <BarChartWidget data={salesStats} xKey="label" series={[{ key: "value", label: "Records" }]} label="Sales performance" height={245} />
        </Chart>
        <Chart title="Support overview" detail="Current queue and overdue SLAs, plus resolutions in the selected period"
          rows={supportStats.map((row) => ({ label: row.label, values: [number(row.value)] }))}>
          <BarChartWidget data={supportStats} xKey="label" series={[{ key: "value", label: "Tickets" }]} label="Support ticket counts" height={245} />
        </Chart>
        <Chart title="Platform usage" detail="Current school status and operational records"
          rows={schoolStates.map((row) => ({ label: row.name, values: [number(row.value)] }))}>
          {schoolStates.some((row) => row.value > 0) ? <DonutChartWidget data={schoolStates.filter((row) => row.value > 0)} label="Schools by current status" height={200} /> :
            <ChartEmpty label={network ? "No schools registered" : "Usage data unavailable"} />}
          <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
            <div><dt className="text-xs text-muted-foreground">Student records</dt><dd>{number(dashboard.population?.students)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Employee records</dt><dd>{number(dashboard.population?.employees)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Total branches</dt><dd>{number(network?.branches?.total)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Active branches</dt><dd>{number(network?.branches?.active)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Websites with published pages</dt><dd>{number(network?.websites?.withPublishedPages)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Published releases</dt><dd>{number(mobile)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Tracked website views in period</dt><dd>{dashboard.websiteViews === null ? "Unavailable" : new Intl.NumberFormat("en-IN").format(dashboard.websiteViews)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Android download requests in period</dt><dd>{number(dashboard.distribution ? dashboard.distribution.find((row) => row.eventType === "ANDROID_DOWNLOAD_REQUESTED")?._count._all ?? 0 : null)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">iPhone PWA launches in period</dt><dd>{number(dashboard.distribution ? dashboard.distribution.find((row) => row.eventType === "PWA_STANDALONE_LAUNCH")?._count._all ?? 0 : null)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Tracked storage</dt><dd>{network?.storage ? new Intl.NumberFormat("en-IN").format(BigInt(network.storage.trackedBytes)) + " bytes" : "Unavailable"}</dd></div>
          </dl>
        </Chart>
      </section>

      <section className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(19rem,1fr)]">
        <Card id="recent-schools" className="min-w-0 scroll-mt-20 rounded-xl shadow-none">
          <CardHeader className="flex flex-wrap items-center justify-between gap-2"><CardTitle className="text-base">Recent schools</CardTitle>
            <Link href="/admin/schools" className="text-sm font-medium text-primary hover:underline">View all schools</Link></CardHeader>
          <CardContent className="space-y-4">
            <form className="flex flex-wrap items-center gap-2" action="/admin#recent-schools">
              {[...exportQuery].map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
              <input name="schoolSearch" aria-label="Search recent schools" placeholder="School name or code" maxLength={100} defaultValue={search} className="min-w-0 rounded-md border border-border bg-background px-3 py-2 text-sm" />
              <NativeSelect name="schoolStatus" aria-label="School status" defaultValue={status ?? ""}><option value="">All statuses</option>{statuses.map((entry) => <option key={entry} value={entry}>{pretty(entry)}</option>)}</NativeSelect>
              <NativeSelect name="schoolSort" aria-label="Sort schools" defaultValue={sort}><option value="recent">Newest first</option><option value="name">Name A–Z</option></NativeSelect>
              <Button variant="outline" size="sm" type="submit">Filter</Button>
            </form>
            {!recent ? <p className="py-3 text-sm text-muted-foreground">The school directory is unavailable.</p> : recent.items.length ? <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[48rem] text-left text-sm">
                  <thead className="border-b border-border bg-muted/60 text-xs text-muted-foreground"><tr>
                    {["School", "Location", "Owner", "Plan", "Students", "Subscription", "Registered", "Renewal", "Actions"].map((label) => <th key={label} scope="col" className="px-3 py-2 font-medium">{label}</th>)}
                  </tr></thead>
                  <tbody className="divide-y divide-border">{recent.items.map((school) => {
                    const sub = recent.subscriptions.find((row) => row.schoolId === school.id);
                    const owner = recent.owners.find((row) => row.school_id === school.id);
                    const population = recent.population.find((row) => row.school_id === school.id);
                    return <tr key={school.id} className="hover:bg-muted/40">
                      <td className="min-w-48 max-w-60 px-3 py-2.5"><div className="flex items-center gap-2">
                        {population?.logo ?
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={"/api/public/website-media/" + school.id + "/" + population.logo} alt="" width={28} height={28} loading="lazy" className="size-7 shrink-0 rounded object-contain" /> :
                          <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded bg-primary/10 text-xs font-semibold text-primary">{school.name.slice(0, 2).toUpperCase()}</span>}
                        <div className="min-w-0"><Link href={"/admin/schools/" + school.id} className="block break-words font-medium text-primary hover:underline">{school.name}</Link><span className="text-xs text-muted-foreground">{school.schoolCode} · {pretty(school.status)}</span></div>
                      </div></td>
                      <td className="px-3 py-2.5">{[school.city, school.stateProvince].filter(Boolean).join(", ") || "—"}</td>
                      <td className="max-w-36 break-words px-3 py-2.5">{owner?.owner ?? "—"}</td>
                      <td className="px-3 py-2.5">{sub?.name ?? "—"}</td>
                      <td className="px-3 py-2.5 tabular-nums">{population ? number(population.students) : "—"}</td>
                      <td className="px-3 py-2.5">{sub ? <Badge variant={sub.status === "ACTIVE" ? "success" : "outline"}>{pretty(sub.status)}</Badge> : "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2.5">{formatBillingDate(school.createdAt)}</td>
                      <td className="whitespace-nowrap px-3 py-2.5">{formatBillingDate(sub?.renewalAt)}</td>
                      <td className="px-3 py-2.5"><details className="min-w-20"><summary className="cursor-pointer text-primary">Review</summary><div className="mt-1 grid gap-1 text-xs">
                        <Link className="hover:underline" href={"/admin/schools/" + school.id}>School profile</Link>
                        {sub && <Link className="hover:underline" href={"/admin/subscriptions?record=" + sub.id}>Subscription</Link>}
                        <Link className="hover:underline" href={"/admin/websites?search=" + encodeURIComponent(school.schoolCode)}>Website</Link>
                        <Link className="hover:underline" href={"/admin/mobile-apps?schoolId=" + school.id}>Applications</Link>
                        <Link className="hover:underline" href={"/admin/billing/payments?schoolId=" + school.id}>Payments</Link>
                        <Link className="hover:underline" href={"/admin/activity?school=" + school.id}>Activity</Link>
                      </div></details></td>
                    </tr>;
                  })}</tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>{number(recent.total)} schools</span><div className="flex gap-3">
                  {recent.page > 0 && <Link className="text-primary hover:underline" href={urlForPage(recent.page - 1)}>Previous</Link>}
                  {(recent.page + 1) * recent.pageSize < recent.total && <Link className="text-primary hover:underline" href={urlForPage(recent.page + 1)}>Next</Link>}
                </div>
              </div>
            </> : <div className="space-y-2 text-sm text-muted-foreground"><p>No schools match this view.</p>
              {recent.page > 0 ? <Link className="text-primary hover:underline" href={urlForPage(0)}>Return to first page</Link> :
                <Link href={search || status ? "/admin#recent-schools" : "/admin/schools/new"} className="text-primary hover:underline">{search || status ? "Clear filters" : "Add your first school"}</Link>}
            </div>}
          </CardContent>
        </Card>
        <Suspense fallback={<Card className="p-5 text-sm text-muted-foreground" role="status"><Activity size={16} />Loading action center…</Card>}>
          <ActionCenter actor={actor} />
        </Suspense>
      </section>
    </PageContainer>
  );
}
