import Link from "next/link";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { AccessDeniedState, Button, Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { isSchoolDemoWorkspace } from "@/server/platform/school-demo-environment";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getCompanySchoolPopulation, getCompanySchoolDistribution, getSchoolOverviewMobileMetrics, getSchoolOverviewSubscriptionMetrics, getSchoolOverviewCounts } from "@/server/platform/company-school-insights.service";
import { getPlatformDashboard, PlatformReportingError } from "@/server/platform/platform-reporting.service";

export default async function SchoolOverviewPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const now = new Date();
  const iso = now.toISOString();
  const month = iso.slice(0, 7) + "-01";
  const year = iso.slice(0, 4) + "-01-01";
  const ifAllowed = async <T,>(request: Promise<T>): Promise<T | null> => {
    try { return await request; }
    catch (error) {
      if (error instanceof PlatformReportingError && error.status === 403) return null;
      throw error;
    }
  };
  try {
    const [dashboard, distribution, population, counts, canCreate, apps, billing] = await Promise.all([
      getPlatformDashboard(actor, { months: "12" }),
      getCompanySchoolDistribution(actor),
      getCompanySchoolPopulation(actor).catch((error) => {
        if (error instanceof PlatformReportingError && error.status === 403) return [];
        throw error;
      }),
      getSchoolOverviewCounts(actor, month, year),
      authorizePlatformPermission({ actor, permission: "platform.schools.create" }),
      ifAllowed(getSchoolOverviewMobileMetrics(actor)), ifAllowed(getSchoolOverviewSubscriptionMetrics(actor, now)),
    ]);
    const school = dashboard.schools;
    const people = population.find((row) => row.school_id === null);
    const metrics: Array<[string, number, string?]> = [
      ["Total schools", school.total, "/admin/schools"],
      ["Active schools", school.active, "/admin/schools?status=ACTIVE"],
      ["Trial schools", school.trial, "/admin/schools?status=TRIAL"],
      ["Pending activation", school.pending, "/admin/schools/onboarding"],
      ["Suspended schools", school.suspended, "/admin/schools?status=SUSPENDED"],
      ["Archived schools", distribution.find((row) => row.group_name === "status" && row.label === "ARCHIVED")?.count ?? 0, "/admin/schools?status=ARCHIVED"],
      ["Expiring in 30 days", counts.due, "/admin/schools?due=30"],
      ["Expired subscriptions", counts.expired, "/admin/schools?subscription=EXPIRED"],
      ["Missing active owner", counts.missing_owner, "/admin/schools?owner=missing"],
    ];
    if (dashboard.branches) metrics.push(["Total branches", dashboard.branches.total, "/admin/branches"]);
    if (dashboard.websites) metrics.push(["Schools with published pages", dashboard.websites.withPublishedPages, "/admin/schools?website=PUBLISHED"]);
    if (apps) metrics.push(["Android apps with a signed build", apps.android, "/admin/mobile-apps"], ["Configured iPhone PWAs", apps.iphone, "/admin/mobile-apps"]);
    if (people) metrics.push(["Registered students", people.students], ["Employees", people.employees]);
    const business: Array<[string, number, string?]> = [
      ["Registered this month", counts.registered_month, "/admin/schools?from=" + month],
      ["Registered this year", counts.registered_year, "/admin/schools?from=" + year],
      ["Sales Partner acquisitions", counts.partner, "/admin/schools?source=partner"],
      ["Reported direct acquisitions", counts.direct, "/admin/schools?source=direct"],
    ];
    if (billing) business.push(["Trial conversions in 12 months", billing.trend.reduce((sum, row) => sum + row.count, 0)]);
    const followUps: Array<[string, number, string]> = [
      ["Follow-ups due", counts.follow_up, "/admin/schools?followUp=due"],
      ["Trials ending in 7 days", counts.expiring_trials, "/admin/schools?subscription=TRIALING&due=7"],
      ["Website records missing", counts.missing_site, "/admin/schools?website=MISSING"],
      ["Applications missing", counts.missing_app, "/admin/schools?app=MISSING"],
    ];
    const maxRegistrations = Math.max(1, ...dashboard.growth.map((row) => row.registrations));
    return <PageContainer className="space-y-5">
      <PageHeader title="School overview" description="School network, registrations and operational follow-up." actions={<>
        <Button variant="outline" asChild><Link href="/admin/schools">School directory</Link></Button>
        <Button variant="outline" asChild><Link href="/admin/schools/onboarding">Onboarding</Link></Button>
        <Button variant="outline" asChild><Link href="/admin/schools/reports">School reports</Link></Button>
        {canCreate.allowed && isSchoolDemoWorkspace() && <Button variant="outline" asChild><Link href="/admin/schools/demo">Create demo school</Link></Button>}
        {canCreate.allowed && <Button asChild><Link href="/admin/schools/new?returnTo=/admin/schools/overview">Add school</Link></Button>}
      </>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {metrics.map(([label, count, href]) => <Card key={label} className="school-panel"><CardContent className="p-4">
          <p className="text-2xl font-semibold tabular-nums">{count.toLocaleString()}</p>
          {href ? <Link href={href} className="text-sm text-primary hover:underline">{label}</Link> : <p className="text-sm text-muted-foreground">{label}</p>}
        </CardContent></Card>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="school-panel"><CardContent className="space-y-3"><h2 className="font-semibold">Acquisition and conversions</h2>
          <ul className="space-y-2">{business.map(([label, count, href]) => <li key={label} className="flex justify-between gap-3 text-sm">
            {href ? <Link href={href} className="text-primary hover:underline">{label}</Link> : <span>{label}</span>}
            <span className="tabular-nums">{count.toLocaleString()}</span>
          </li>)}</ul>
        </CardContent></Card>
        <Card className="school-panel"><CardContent className="space-y-3"><h2 className="font-semibold">Follow-up queue</h2>
          <ul className="space-y-2">{followUps.map(([label, count, href]) => <li key={label} className="flex justify-between gap-3 text-sm">
            <Link href={href} className="text-primary hover:underline">{label}</Link><span className="tabular-nums">{count.toLocaleString()}</span>
          </li>)}</ul>
        </CardContent></Card>
      </div>
      {billing && <div className="grid gap-4 md:grid-cols-2">
        <Card className="school-panel"><CardContent className="space-y-3"><h2 className="font-semibold">Trial-to-paid conversions by month</h2>
          <ul className="grid gap-2 text-sm">{dashboard.growth.map(({ month: label }) => <li key={label} className="flex justify-between">
            <span>{label}</span><span className="tabular-nums">{billing.trend.find((row) => row.month === label)?.count ?? 0}</span>
          </li>)}</ul>
        </CardContent></Card>
        <Card className="school-panel"><CardContent className="space-y-3"><h2 className="font-semibold">Average active subscription price</h2>
          {billing.averages.length ? <ul className="space-y-2 text-sm">{billing.averages.map((row) => <li key={row.currency + row.cycle} className="flex justify-between">
            <span>{row.cycle.replaceAll("_", " ")}</span><span>{formatBillingAmount(row.currency, row.average)}</span>
          </li>)}</ul> : <p className="text-sm text-muted-foreground">No current paid subscriptions.</p>}
        </CardContent></Card>
      </div>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="school-panel"><CardContent className="space-y-3">
          <h2 className="font-semibold">Monthly school registrations</h2>
          <ul className="space-y-2">{dashboard.growth.map((row) => <li key={row.month} className="grid grid-cols-[5rem_1fr_3rem] items-center gap-2 text-sm">
            <span>{row.month}</span><meter className="h-3 w-full accent-primary" min={0} max={maxRegistrations} value={row.registrations} aria-label={row.month + " registrations"} />
            <span className="text-right tabular-nums">{row.registrations}</span>
          </li>)}</ul>
        </CardContent></Card>
        <div className="grid gap-4 sm:grid-cols-2">
          {([["status", "School statuses", "status"], ["state", "Schools by state", "state"], ["district", "Schools by district", "district"], ["plan", "Subscription plans", "plan"], ["board", "Education boards", "board"]] as const).map(([group, heading, filter]) => <Card key={group}><CardContent className="space-y-3">
            <h2 className="font-semibold">{heading}</h2>
            <ul className="space-y-2">{distribution.filter((row) => row.group_name === group).slice(0, 10).map((row) => <li key={row.label} className="flex justify-between gap-2 text-sm">
              <Link className="text-primary hover:underline" href={"/admin/schools?" + new URLSearchParams({ [filter]: row.key })}>{row.label.replaceAll("_", " ")}</Link>
              <span className="tabular-nums">{row.count.toLocaleString()}</span>
            </li>)}</ul>
          </CardContent></Card>)}
        </div>
      </div>
    </PageContainer>;
  } catch (error) {
    if (error instanceof PlatformReportingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
}
