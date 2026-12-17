import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AccessDeniedState,
  AreaChartWidget,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DashboardGrid,
  DonutChartWidget,
  MetricCard,
  PageContainer,
} from "@arclivo/ui";
import { authorizePlatformPermission, getEffectivePlatformPermissions } from "@arclivo/permissions/server";
import { NativeSelect } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformDashboard, getPlatformSchools } from "@/server/platform/platform-reporting.service";

type SearchParams = Promise<{ period?: string; months?: string }>;

function percentageChange(current: number, previous: number) {
  if (previous === 0) return undefined;
  return ((current - previous) / previous) * 100;
}

function formatNumber(value: number) {
  return new Intl.NumberFormat().format(value);
}

function formatBytes(value: string) {
  return `${new Intl.NumberFormat().format(BigInt(value))} bytes`;
}

export default async function PlatformDashboardPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;
  const params = await searchParams;
  const schoolAccess = await authorizePlatformPermission({ actor, permission: "platform.schools.view" });
  if (!schoolAccess.allowed || schoolAccess.scope !== "PLATFORM") {
    const grants = await getEffectivePlatformPermissions(actor);
    const keys = new Set(grants.map((g) => g.permissionKey));
    if (keys.has("platform.sales.leads.view") || keys.has("platform.sales.view_leads")) {
      redirect("/admin/sales");
    }
    if (keys.has("platform.billing.view")) {
      redirect("/admin/billing");
    }
    if (keys.has("platform.website_projects.view") || keys.has("platform.websites.view")) {
      redirect("/admin/websites");
    }
    if (keys.has("platform.support.view")) {
      redirect("/admin/support/tickets");
    }
    if (keys.has("platform.support.grant_access")) {
      redirect("/platform/support-access");
    }
    return <PageContainer><AccessDeniedState /></PageContainer>;
  }

  const dashboard = await getPlatformDashboard(actor, params);
  const recentSchools = dashboard.access.branches
    ? await getPlatformSchools(actor, { page: 0, pageSize: 5 })
    : null;
  const statusData = [
    { name: "Active", value: dashboard.schools.active },
    { name: "Trial", value: dashboard.schools.trial },
    { name: "Pending", value: dashboard.schools.pending },
    { name: "Suspended", value: dashboard.schools.suspended },
    { name: "Draft", value: dashboard.schools.draft },
  ].filter((entry) => entry.value > 0);
  const knownStatusCount = statusData.reduce((total, entry) => total + entry.value, 0);
  const otherStatusCount = Math.max(0, dashboard.schools.total - knownStatusCount);
  if (otherStatusCount > 0) statusData.push({ name: "Inactive / archived", value: otherStatusCount });
  const periodLabel = dashboard.filters.period === "7d"
    ? "last 7 days"
    : dashboard.filters.period === "90d"
      ? "last 90 days"
      : "last 30 days";

  return (
    <PageContainer className="space-y-7">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Platform control center</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Welcome to Arclivo</h1>
          <p className="mt-1 text-sm text-muted-foreground">A verified overview of the school network and platform services.</p>
        </div>
        <form method="get" className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="period" className="mb-1 block text-xs font-medium text-muted-foreground">Registration comparison</label>
            <NativeSelect id="period" name="period" defaultValue={dashboard.filters.period}>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
            </NativeSelect>
          </div>
          <div>
            <label htmlFor="months" className="mb-1 block text-xs font-medium text-muted-foreground">Growth chart</label>
            <NativeSelect id="months" name="months" defaultValue={dashboard.filters.months}>
              <option value="6">6 months</option>
              <option value="12">12 months</option>
              <option value="24">24 months</option>
            </NativeSelect>
          </div>
          <button type="submit" className="h-9 rounded-md border border-border px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Apply
          </button>
        </form>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-4 py-3">
        <p className="text-sm font-medium">Platform reporting</p>
        <p className="text-xs text-muted-foreground">
          Database-backed · Refreshed {new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(dashboard.updatedAt))}
        </p>
      </div>

      <section aria-label="School statistics">
        <h2 className="mb-3 text-base font-semibold">School network</h2>
        <DashboardGrid>
          <MetricCard title="Total schools" value={formatNumber(dashboard.schools.total)} description="All registered school records" />
          <MetricCard title="Active schools" value={formatNumber(dashboard.schools.active)} description="Current active status" />
          <MetricCard title="Trial schools" value={formatNumber(dashboard.schools.trial)} description="Current trial status" />
          <MetricCard title="Pending schools" value={formatNumber(dashboard.schools.pending)} description="Awaiting platform review" />
          <MetricCard title="Suspended schools" value={formatNumber(dashboard.schools.suspended)} description="Current suspended status" />
          <MetricCard
            title={`New schools · ${periodLabel}`}
            value={formatNumber(dashboard.schools.createdCurrentPeriod)}
            trend={percentageChange(dashboard.schools.createdCurrentPeriod, dashboard.schools.createdPreviousPeriod)}
            trendPeriod={`from the previous ${dashboard.filters.period}`}
            description="Registration count"
          />
          {dashboard.branches && (
            <>
              <MetricCard title="Total branches" value={formatNumber(dashboard.branches.total)} description="Across the school network" />
              <MetricCard title="Active branches" value={formatNumber(dashboard.branches.active)} description="Operational branch records" />
            </>
          )}
          {dashboard.websites && (
            <>
              <MetricCard title="Configured websites" value={formatNumber(dashboard.websites.configured)} description="Website configuration records" />
              <MetricCard title="Websites with published pages" value={formatNumber(dashboard.websites.withPublishedPages)} description="Published page records; not a live-routing check" />
              <MetricCard title="Websites with draft pages" value={formatNumber(dashboard.websites.withDraftPages)} description="At least one draft page record" />
            </>
          )}
          {dashboard.domains && (
            <>
              <MetricCard title="Registered domains" value={formatNumber(dashboard.domains.registered)} description="Active and inactive registry records" />
              <MetricCard title="Verified domains" value={formatNumber(dashboard.domains.verified)} description="Stored verification state" />
              <MetricCard title="Primary domains" value={formatNumber(dashboard.domains.primary)} description="Active primary domain records" />
            </>
          )}
          {dashboard.storage && (
            <MetricCard
              title="Tracked file usage"
              value={formatBytes(dashboard.storage.trackedBytes)}
              description={`${formatNumber(dashboard.storage.trackedFiles)} active FileAsset records; physical disk capacity is not measured`}
            />
          )}
        </DashboardGrid>
      </section>

      <section className="grid gap-4 xl:grid-cols-5">
        <Card className="min-w-0 xl:col-span-3">
          <CardHeader>
            <CardTitle>School registrations</CardTitle>
            <p className="text-xs text-muted-foreground">Monthly registrations and cumulative registered schools.</p>
          </CardHeader>
          <CardContent>
            <AreaChartWidget
              data={dashboard.growth.map((entry) => ({
                month: new Intl.DateTimeFormat(undefined, { month: "short", year: "2-digit" }).format(new Date(`${entry.month}-01T00:00:00Z`)),
                registrations: entry.registrations,
                cumulative: entry.cumulative,
              }))}
              xKey="month"
              series={[
                { key: "registrations", label: "New registrations" },
                { key: "cumulative", label: "Cumulative schools" },
              ]}
              label="Monthly and cumulative school growth"
              showLegend
              height={280}
            />
          </CardContent>
        </Card>
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader>
            <CardTitle>Current school status</CardTitle>
            <p className="text-xs text-muted-foreground">Current records only; historical status changes are not inferred.</p>
          </CardHeader>
          <CardContent>
            <DonutChartWidget data={statusData} label="School counts by current status" height={280} />
          </CardContent>
        </Card>
      </section>

      {dashboard.storage && (
        <Card>
          <CardHeader>
            <CardTitle>Storage overview</CardTitle>
            <p className="text-xs text-muted-foreground">Logical usage aggregated from active file metadata, not physical VPS capacity.</p>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div><p className="text-xs text-muted-foreground">Tracked active files</p><p className="mt-1 text-lg font-semibold">{formatNumber(dashboard.storage.trackedFiles)}</p></div>
            <div><p className="text-xs text-muted-foreground">Public media metadata</p><p className="mt-1 text-lg font-semibold">{formatBytes(dashboard.storage.publicBytes)}</p></div>
            <div><p className="text-xs text-muted-foreground">Private file metadata</p><p className="mt-1 text-lg font-semibold">{formatBytes(dashboard.storage.privateBytes)}</p></div>
          </CardContent>
        </Card>
      )}

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recently registered schools</CardTitle>
            <Link href="/admin/schools" className="text-sm font-medium text-primary hover:underline">View directory</Link>
          </CardHeader>
          <CardContent>
            {recentSchools ? (
              recentSchools.items.length > 0 ? (
                <ul className="divide-y divide-border">
                  {recentSchools.items.map((school) => (
                    <li key={school.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <Link href={`/admin/schools/${school.id}`} className="truncate text-sm font-medium text-primary hover:underline">
                          {school.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">{school.schoolCode} · {school.city ?? "Location not provided"}</p>
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground">{school.status}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted-foreground">No schools have been registered.</p>
            ) : <p className="text-sm text-muted-foreground">Branch-level directory details are not available to this role.</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Operational readiness</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Detailed service checks are available to platform members with system-health permission.</p>
            {dashboard.access.system ? (
              <Link href="/admin/system" className="text-sm font-medium text-primary hover:underline">Open system health</Link>
            ) : <p className="text-sm">System-health metrics are not authorized for this role.</p>}
            <p className="text-xs text-muted-foreground">Revenue, subscription, support-ticket, and host metrics are not connected in this phase.</p>
          </CardContent>
        </Card>
      </section>
    </PageContainer>
  );
}
