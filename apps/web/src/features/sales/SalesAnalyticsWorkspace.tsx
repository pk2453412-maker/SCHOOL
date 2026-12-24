"use client";

import { startTransition, useCallback, useEffect, useState } from "react";
import {
  AreaChartWidget,
  Badge,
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
  Input,
  Label,
  MetricCard,
  NativeSelect,
} from "@arclivo/ui";
import { RotateCcw } from "lucide-react";
import { formatEnumLabel, SalesErrorBanner, salesApiFetch } from "./sales-ui-helpers";

interface AnalyticsResponse {
  filters: {
    preset: string;
    dateFrom: string;
    dateTo: string;
    leadSource: string | null;
    status: string | null;
  };
  scope: string;
  availableSources: string[];
  summary: {
    assignedLeads: number;
    qualifiedProspects: number;
    demoRequests: number;
    completedDemos: number;
    convertedSchools: number;
    conversionRatePct: number;
    followUpCompletionRatePct: number;
    demoCompletionRatePct: number;
    pendingFollowUps: number;
    completedFollowUps: number;
    cancelledFollowUps: number;
    overdueFollowUps: number;
    avgHoursToContact: number | null;
    contactSampleSize: number;
    avgDaysToQualify: number | null;
    qualifySampleSize: number;
  };
  charts: {
    leadAcquisitionTrend: Array<{ date: string; leads: number; won: number }>;
    pipelineDistribution: Array<{ name: string; value: number }>;
    demoPerformance: Array<{ status: string; count: number }>;
    followUpPerformance: Array<{ status: string; count: number }>;
  };
  definitions: Record<string, string>;
}

const LEAD_STATUS_OPTIONS = [
  "NEW",
  "ASSIGNED",
  "CONTACTED",
  "QUALIFIED",
  "DEMO_REQUESTED",
  "DEMO_SCHEDULED",
  "DEMO_COMPLETED",
  "PROPOSAL_SENT",
  "NEGOTIATION",
  "WON",
  "LOST",
  "ON_HOLD",
] as const;

export function SalesAnalyticsWorkspace() {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [preset, setPreset] = useState("30d");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [leadSource, setLeadSource] = useState("");
  const [status, setStatus] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    params.set("preset", preset);
    if (preset === "custom") {
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);
    }
    if (leadSource) params.set("leadSource", leadSource);
    if (status) params.set("status", status);

    try {
      const res = await salesApiFetch<AnalyticsResponse>(
        `/api/v1/platform/sales/analytics?${params.toString()}`,
      );
      setData(res);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, leadSource, preset, status]);

  useEffect(() => {
    startTransition(() => {
      if (preset === "custom" && (!dateFrom || !dateTo)) return;
      void load();
    });
  }, [dateFrom, dateTo, load, preset]);

  function resetFilters() {
    setPreset("30d");
    setDateFrom("");
    setDateTo("");
    setLeadSource("");
    setStatus("");
  }

  if (loading && !data) return <DashboardSkeleton />;

  const summary = data?.summary;

  return (
    <div className="space-y-6">
      {error ? <SalesErrorBanner error={error} onRetry={() => void load()} /> : null}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-4 py-3 text-xs">
        <div className="flex items-center gap-2">
          <Badge variant="outline">
            Scope: {data?.scope === "PLATFORM" ? "Platform-wide" : "Assigned Executive Only"}
          </Badge>
          {data && (
            <span className="text-muted-foreground">
              Range: {data.filters.dateFrom} to {data.filters.dateTo}
            </span>
          )}
        </div>
        <span className="text-muted-foreground">
          Calculated directly from PostgreSQL records; zero fabricated revenue or targets.
        </span>
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1">
            <Label htmlFor="ana-preset" className="text-xs">Date range</Label>
            <NativeSelect id="ana-preset" value={preset} onChange={(e) => setPreset(e.target.value)}>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="current_month">Current month</option>
              <option value="previous_month">Previous month</option>
              <option value="custom">Custom range</option>
            </NativeSelect>
          </div>
          {preset === "custom" && (
            <>
              <div className="space-y-1">
                <Label htmlFor="ana-from" className="text-xs">Start date</Label>
                <Input id="ana-from" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ana-to" className="text-xs">End date</Label>
                <Input id="ana-to" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
              </div>
            </>
          )}
          <div className="space-y-1">
            <Label htmlFor="ana-source" className="text-xs">Lead source</Label>
            <NativeSelect id="ana-source" value={leadSource} onChange={(e) => setLeadSource(e.target.value)}>
              <option value="">All sources</option>
              {(data?.availableSources ?? []).map((src) => (
                <option key={src} value={src}>{src}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor="ana-status" className="text-xs">Lead status</Label>
            <NativeSelect id="ana-status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {LEAD_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>{formatEnumLabel(st)}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex items-end gap-2">
            {preset === "custom" && (
              <Button size="sm" onClick={() => void load()}>Apply</Button>
            )}
            <Button variant="outline" size="sm" onClick={resetFilters}>
              <RotateCcw aria-hidden="true" className="mr-1.5 size-3.5" />
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>

      {summary && (
        <DashboardGrid>
          <MetricCard
            title="Assigned leads"
            value={summary.assignedLeads}
            description="Leads created in selected period"
          />
          <MetricCard
            title="Qualified prospects"
            value={summary.qualifiedProspects}
            description="Converted opportunities in period"
          />
          <MetricCard
            title="Demo requests / completed"
            value={`${summary.demoRequests} / ${summary.completedDemos}`}
            description={`${summary.demoCompletionRatePct}% completion rate`}
          />
          <MetricCard
            title="Converted schools (Won)"
            value={summary.convertedSchools}
            description={`${summary.conversionRatePct}% conversion (${summary.convertedSchools}/${summary.assignedLeads})`}
          />
          <MetricCard
            title="Follow-up completion"
            value={`${summary.followUpCompletionRatePct}%`}
            description={`${summary.completedFollowUps} completed · ${summary.pendingFollowUps} pending · ${summary.overdueFollowUps} overdue`}
          />
          <MetricCard
            title="Avg time to first contact"
            value={summary.avgHoursToContact !== null ? `${summary.avgHoursToContact}h` : "Unavailable"}
            description={
              summary.contactSampleSize > 0
                ? `Measured across ${summary.contactSampleSize} contacted lead(s)`
                : "No executive-logged CONTACTED timestamps in period"
            }
          />
          <MetricCard
            title="Avg days to qualify"
            value={summary.avgDaysToQualify !== null ? `${summary.avgDaysToQualify}d` : "Unavailable"}
            description={
              summary.qualifySampleSize > 0
                ? `Measured across ${summary.qualifySampleSize} qualified lead(s)`
                : "No executive-logged QUALIFIED timestamps in period"
            }
          />
        </DashboardGrid>
      )}

      {data && (
        <section aria-label="Sales analytics charts" className="grid gap-4 lg:grid-cols-2">
          <ChartCard
            title="1. Lead acquisition trend"
            description="Assigned leads and Won conversions over the selected timeframe."
          >
            {data.charts.leadAcquisitionTrend.some((d) => d.leads > 0 || d.won > 0) ? (
              <AreaChartWidget
                data={data.charts.leadAcquisitionTrend}
                xKey="date"
                series={[
                  { key: "leads", label: "Assigned leads" },
                  { key: "won", label: "Converted (Won)" },
                ]}
                label="Lead acquisition trend chart"
                showLegend
                height={240}
              />
            ) : (
              <ChartEmpty label="No leads recorded in this date range" />
            )}
          </ChartCard>

          <ChartCard
            title="2. Sales pipeline distribution"
            description="Lead breakdown by current pipeline status."
          >
            {data.charts.pipelineDistribution.length > 0 ? (
              <DonutChartWidget
                data={data.charts.pipelineDistribution}
                label="Sales pipeline distribution by status"
                height={240}
              />
            ) : (
              <ChartEmpty label="No pipeline records match filters" />
            )}
          </ChartCard>

          <ChartCard
            title="3. Demo requests & completion"
            description="Demo requests grouped by scheduling and completion status."
          >
            {data.charts.demoPerformance.length > 0 ? (
              <BarChartWidget
                data={data.charts.demoPerformance}
                xKey="status"
                series={[{ key: "count", label: "Demo count" }]}
                label="Demo requests and completion bar chart"
                height={240}
              />
            ) : (
              <ChartEmpty label="No demo requests in selected range" />
            )}
          </ChartCard>

          <ChartCard
            title="4. Follow-up performance"
            description="Completed, pending, and cancelled follow-up tasks."
          >
            {data.charts.followUpPerformance.length > 0 ? (
              <BarChartWidget
                data={data.charts.followUpPerformance}
                xKey="status"
                series={[{ key: "count", label: "Tasks" }]}
                label="Follow-up performance bar chart"
                height={240}
              />
            ) : (
              <ChartEmpty label="No follow-up tasks in selected range" />
            )}
          </ChartCard>
        </section>
      )}

      {data && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Metric Calculation Definitions</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-xs sm:grid-cols-2">
            {Object.entries(data.definitions).map(([key, def]) => (
              <div key={key} className="rounded-md border border-border p-3">
                <p className="font-semibold capitalize">{key.replaceAll(/([A-Z])/g, " $1")}</p>
                <p className="mt-1 text-muted-foreground">{def}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
