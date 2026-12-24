"use client";

import { SalesLink as Link } from "./sales-link";
import { startTransition, useCallback, useEffect, useState } from "react";
import {
  AreaChartWidget,
  BarChartWidget,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ChartCard,
  ChartEmpty,
  DashboardGrid,
  DashboardSkeleton,
  DonutChartWidget,
  MetricCard,
} from "@arclivo/ui";
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckSquare,
  RefreshCw,
  School,
  Sparkles,
  Users,
} from "lucide-react";
import {
  formatSalesDate,
  formatSalesDateTime,
  SalesErrorBanner,
  SalesStatusBadge,
  salesApiFetch,
} from "./sales-ui-helpers";

interface DashboardResponse {
  access: {
    canAssignAll: boolean;
    canManageLeads: boolean;
    canViewProspects: boolean;
    canManageProspects: boolean;
    canBookDemos: boolean;
    canManageOnboarding: boolean;
    canViewAnalytics: boolean;
  };
  metrics: {
    totalAssignedLeads: number;
    newLeads: number;
    contactedLeads: number;
    qualifiedProspects: number;
    upcomingDemos: number;
    pendingDemoRequests: number;
    pendingFollowUps: number;
    overdueFollowUps: number;
    todayFollowUps: number;
    completedFollowUps: number;
    schoolsConverted: number;
    schoolsInOnboarding: number;
  };
  charts: {
    leadActivityOverTime: { date: string; leads: number }[];
    stageDistribution: { name: string; value: number }[];
    demoActivity: { status: string; count: number }[];
    followUpSummary: { status: string; count: number }[];
  };
  lists: {
    recentLeads: Array<{
      id: string;
      referenceCode: string;
      schoolName: string;
      contactName: string | null;
      city: string;
      stateProvince: string | null;
      status: string;
      leadSource: string;
      followUpAt: string | null;
      updatedAt: string;
    }>;
    todayFollowUps: Array<{
      id: string;
      title: string;
      followUpType: string;
      priority: string;
      dueAt: string;
      lead: { id: string; schoolName: string; contactName: string | null; referenceCode: string };
    }>;
    overdueFollowUps: Array<{
      id: string;
      title: string;
      followUpType: string;
      priority: string;
      dueAt: string;
      lead: { id: string; schoolName: string; contactName: string | null; referenceCode: string };
    }>;
    upcomingDemos: Array<{
      id: string;
      referenceCode: string;
      demoType: string;
      status: string;
      requestedDate: string | null;
      confirmedAt: string | null;
      preferredTimeSlot: string | null;
      lead: { id: string; schoolName: string; contactName: string | null; city: string };
    }>;
    recentProspects: Array<{
      id: string;
      referenceCode: string;
      schoolName: string;
      contactName: string;
      stage: string;
      nextFollowUpAt: string | null;
      updatedAt: string;
    }>;
    activeOnboardings: Array<{
      id: string;
      referenceCode: string;
      schoolName: string;
      stage: string;
      responsibleDepartment: string;
      updatedAt: string;
    }>;
  };
}

export function SalesDashboardWorkspace() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await salesApiFetch<DashboardResponse>("/api/v1/platform/sales/dashboard");
      setData(payload);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    startTransition(() => {
      void load();
    });
  }, [load]);

  if (loading && !data) {
    return <DashboardSkeleton />;
  }

  if (error && !data) {
    return <SalesErrorBanner error={error} onRetry={() => void load()} />;
  }

  if (!data) return null;

  const { metrics, access, charts, lists } = data;
  const hasLeadActivity = charts.leadActivityOverTime.some((d) => d.leads > 0);

  return (
    <div className="space-y-6">
      {error ? <SalesErrorBanner error={error} onRetry={() => void load()} /> : null}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
        <div className="space-y-0.5">
          <p className="text-sm font-medium">
            {access.canAssignAll
              ? "Platform-wide School Sales Pipeline"
              : "My Assigned Sales Workspace"}
          </p>
          <p className="text-xs text-muted-foreground">
            All metrics reflect database-backed records scoped strictly to your authorized assignment policy.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw aria-hidden="true" className="mr-1.5 size-3.5" />
            Refresh
          </Button>
          <Button asChild size="sm">
            <Link href="/admin/sales/leads">Open Leads</Link>
          </Button>
        </div>
      </div>

      <section aria-label="Sales overview metrics">
        <DashboardGrid>
          <MetricCard
            title="Total Assigned Leads"
            value={metrics.totalAssignedLeads}
            description={`${metrics.newLeads} new/assigned · ${metrics.contactedLeads} contacted`}
            icon={Users}
          />
          {access.canViewProspects && (
            <MetricCard
              title="Qualified Prospects"
              value={metrics.qualifiedProspects}
              description="Converted school opportunities"
              icon={Sparkles}
            />
          )}
          <MetricCard
            title="Upcoming Demos"
            value={metrics.upcomingDemos}
            description={`${metrics.pendingDemoRequests} pending confirmation`}
            icon={CalendarClock}
          />
          <MetricCard
            title="Pending Follow-ups"
            value={metrics.pendingFollowUps}
            description={`${metrics.overdueFollowUps} overdue · ${metrics.todayFollowUps} due today`}
            icon={CheckSquare}
          />
          <MetricCard
            title="Schools Converted"
            value={metrics.schoolsConverted}
            description="Opportunities marked Won"
            icon={School}
          />
          {access.canManageOnboarding && (
            <MetricCard
              title="Schools in Onboarding"
              value={metrics.schoolsInOnboarding}
              description="Active sales-to-operations handoffs"
              icon={BarChart3}
            />
          )}
        </DashboardGrid>
      </section>

      <section aria-label="Quick workspace navigation" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Link
          href="/admin/sales/leads"
          className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3 text-sm font-medium hover:bg-muted"
        >
          <span>Leads</span>
          <ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" />
        </Link>
        {access.canViewProspects && (
          <Link
            href="/admin/sales/prospects"
            className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3 text-sm font-medium hover:bg-muted"
          >
            <span>Prospects</span>
            <ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" />
          </Link>
        )}
        {access.canBookDemos && (
          <Link
            href="/admin/sales/demos"
            className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3 text-sm font-medium hover:bg-muted"
          >
            <span>Demo Requests</span>
            <ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" />
          </Link>
        )}
        <Link
          href="/admin/sales/follow-ups"
          className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3 text-sm font-medium hover:bg-muted"
        >
          <span>Follow-ups</span>
          <ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" />
        </Link>
        {access.canManageOnboarding && (
          <Link
            href="/admin/sales/onboarding"
            className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3 text-sm font-medium hover:bg-muted"
          >
            <span>School Onboarding</span>
            <ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" />
          </Link>
        )}
        {access.canViewAnalytics && (
          <Link
            href="/admin/sales/analytics"
            className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3 text-sm font-medium hover:bg-muted"
          >
            <span>Analytics</span>
            <ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" />
          </Link>
        )}
      </section>

      <section aria-label="Sales pipeline charts" className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Lead activity (14 days)"
          description="Daily count of assigned leads created in the last 14 days."
        >
          {hasLeadActivity ? (
            <AreaChartWidget
              data={charts.leadActivityOverTime}
              xKey="date"
              series={[{ key: "leads", label: "Assigned leads" }]}
              label="Assigned lead activity over the past 14 days"
              height={240}
            />
          ) : (
            <ChartEmpty label="No lead activity in the past 14 days" />
          )}
        </ChartCard>

        <ChartCard
          title="Lead stage distribution"
          description="Current status distribution across your assigned leads."
        >
          {charts.stageDistribution.length > 0 ? (
            <DonutChartWidget
              data={charts.stageDistribution}
              label="Lead distribution by status"
              height={240}
            />
          ) : (
            <ChartEmpty label="No assigned leads to chart" />
          )}
        </ChartCard>

        <ChartCard
          title="Demo request activity"
          description="Breakdown of requested, confirmed, completed, and rescheduled demos."
        >
          {charts.demoActivity.length > 0 ? (
            <BarChartWidget
              data={charts.demoActivity}
              xKey="status"
              series={[{ key: "count", label: "Demos" }]}
              label="Demo request counts by status"
              height={220}
            />
          ) : (
            <ChartEmpty label="No demo requests recorded" />
          )}
        </ChartCard>

        <ChartCard
          title="Follow-up completion status"
          description="Overdue, due today, upcoming, and completed follow-up tasks."
        >
          {charts.followUpSummary.length > 0 ? (
            <BarChartWidget
              data={charts.followUpSummary}
              xKey="status"
              series={[{ key: "count", label: "Follow-ups" }]}
              label="Follow-up tasks by bucket"
              height={220}
            />
          ) : (
            <ChartEmpty label="No follow-up tasks recorded" />
          )}
        </ChartCard>
      </section>

      <section aria-label="Daily work queues" className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Today&apos;s &amp; overdue follow-ups</CardTitle>
            <Link href="/admin/sales/follow-ups" className="text-xs font-medium text-primary hover:underline">
              Open queue
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            {lists.overdueFollowUps.length === 0 && lists.todayFollowUps.length === 0 ? (
              <p className="text-sm text-muted-foreground">No follow-ups overdue or due today.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {[...lists.overdueFollowUps, ...lists.todayFollowUps].map((task) => {
                  const isOverdue = lists.overdueFollowUps.some((o) => o.id === task.id);
                  return (
                    <li key={task.id} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <Link
                          href={`/admin/sales/leads/${task.lead.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {task.lead.schoolName}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {task.title} · {task.followUpType} · Due {formatSalesDateTime(task.dueAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <SalesStatusBadge status={isOverdue ? "OVERDUE" : task.priority} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Upcoming demo requests</CardTitle>
            <Link href="/admin/sales/demos" className="text-xs font-medium text-primary hover:underline">
              Manage demos
            </Link>
          </CardHeader>
          <CardContent>
            {lists.upcomingDemos.length === 0 ? (
              <p className="text-sm text-muted-foreground">No pending or confirmed demo requests.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {lists.upcomingDemos.map((demo) => (
                  <li key={demo.id} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <Link
                        href={`/admin/sales/demos/${demo.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {demo.lead.schoolName}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {demo.referenceCode} · {demo.confirmedAt ? `Confirmed ${formatSalesDateTime(demo.confirmedAt)}` : `Requested ${formatSalesDate(demo.requestedDate)}`}
                      </p>
                    </div>
                    <SalesStatusBadge status={demo.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recent assigned leads</CardTitle>
            <Link href="/admin/sales/leads" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {lists.recentLeads.length === 0 ? (
              <p className="text-sm text-muted-foreground">No leads currently assigned.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {lists.recentLeads.map((lead) => (
                  <li key={lead.id} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <Link
                        href={`/admin/sales/leads/${lead.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {lead.schoolName}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {lead.contactName || "Contact not added"} · {[lead.city, lead.stateProvince].filter(Boolean).join(", ")} · {lead.referenceCode}
                      </p>
                    </div>
                    <SalesStatusBadge status={lead.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">
              {access.canManageOnboarding ? "Prospects & active onboarding" : "Recent prospect updates"}
            </CardTitle>
            {access.canViewProspects && (
              <Link href="/admin/sales/prospects" className="text-xs font-medium text-primary hover:underline">
                View pipeline
              </Link>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            {lists.recentProspects.length === 0 && lists.activeOnboardings.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active prospects or onboarding records yet.</p>
            ) : (
              <>
                {lists.recentProspects.length > 0 && (
                  <ul className="divide-y divide-border text-sm">
                    {lists.recentProspects.map((prospect) => (
                      <li key={prospect.id} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                        <div className="min-w-0">
                          <Link
                            href={`/admin/sales/prospects/${prospect.id}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {prospect.schoolName}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            Prospect · {prospect.contactName} · {prospect.referenceCode}
                          </p>
                        </div>
                        <SalesStatusBadge status={prospect.stage} />
                      </li>
                    ))}
                  </ul>
                )}
                {access.canManageOnboarding && lists.activeOnboardings.length > 0 && (
                  <div className="border-t border-border pt-3">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Active onboarding handoffs
                    </p>
                    <ul className="divide-y divide-border text-sm">
                      {lists.activeOnboardings.map((onb) => (
                        <li key={onb.id} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                          <div className="min-w-0">
                            <Link
                              href={`/admin/sales/onboarding/${onb.id}`}
                              className="font-medium text-primary hover:underline"
                            >
                              {onb.schoolName}
                            </Link>
                            <p className="text-xs text-muted-foreground">
                              {onb.referenceCode} · Dept: {onb.responsibleDepartment.replaceAll("_", " ")}
                            </p>
                          </div>
                          <SalesStatusBadge status={onb.stage} />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
