"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import { BUILT_IN_REPORT_TEMPLATES, type BuiltInReportTemplateDefinition } from "@arclivo/reporting/templates";
import { BI_WIDGET_CATALOG } from "@arclivo/dashboards/widgets";
import { ROLE_DASHBOARD_PRESETS } from "@arclivo/dashboards/presets";
import type { GridWidgetPlacement } from "@arclivo/dashboards/layouts";
import type { ReportVisualizationType } from "@arclivo/reporting/builder/visualizations";
import {
  ComparisonIndicator,
  DrillDownPanel,
  InsightCard,
  KpiCard,
  TargetProgress,
} from "./AnalyticsPrimitives";
import { ChartRenderer } from "./ChartRenderer";
import {
  AnalyticsDashboard,
  DashboardBuilder,
  type DashboardWidgetItem,
} from "./DashboardBuilderComponents";
import {
  ExportCenter,
  ExportFormatSelector,
  ReportBuilder,
  ReportDataTable,
  ReportExecutionHistory,
  ReportScheduleDialog,
  ReportSharingDialog,
  ReportTemplateGallery,
} from "./ReportWorkspaceComponents";

export type PortalAnalyticsMode =
  | "HUB"
  | "STUDENTS"
  | "ADMISSIONS"
  | "ATTENDANCE"
  | "FINANCE"
  | "PAYROLL"
  | "ACADEMICS"
  | "LMS"
  | "OPERATIONS"
  | "COMMUNICATION"
  | "AUTOMATION"
  | "BRANCHES"
  | "TARGETS"
  | "INSIGHTS"
  | "DASHBOARDS"
  | "DASHBOARD_NEW"
  | "DASHBOARD_DETAIL"
  | "DASHBOARD_BUILDER"
  | "REPORTS_CENTER"
  | "REPORT_TEMPLATES"
  | "REPORT_SAVED"
  | "REPORT_BUILDER"
  | "REPORT_SCHEDULED"
  | "REPORT_EXECUTIONS"
  | "REPORT_EXPORTS"
  | "REPORT_SETTINGS";

const MODE_DATASET_MAP: Partial<Record<PortalAnalyticsMode, { dataset: string; title: string; viz: ReportVisualizationType; xKey: string; measures: string[] }>> = {
  STUDENTS: { dataset: "student_enrollments", title: "Student Enrollment & Strength", viz: "BAR_CHART", xKey: "class", measures: ["enrolled_count", "promoted_count"] },
  ADMISSIONS: { dataset: "admissions", title: "Admissions Funnel Conversion", viz: "FUNNEL_CHART", xKey: "stage", measures: ["application_count", "confirmed_count"] },
  ATTENDANCE: { dataset: "student_attendance", title: "Weighted Class Attendance %", viz: "BAR_CHART", xKey: "class", measures: ["present_equivalent", "absent_count", "attendance_percentage"] },
  FINANCE: { dataset: "fee_invoices", title: "Fee Invoiced vs Outstanding Balance", viz: "GROUPED_BAR_CHART", xKey: "invoice_status", measures: ["invoiced_minor", "outstanding_minor"] },
  PAYROLL: { dataset: "payroll", title: "Restricted Payroll Period Summary", viz: "STACKED_BAR_CHART", xKey: "payroll_period", measures: ["gross_minor", "deductions_minor", "net_payable_minor"] },
  ACADEMICS: { dataset: "examination_results", title: "Published Exam Achievement", viz: "BAR_CHART", xKey: "class", measures: ["candidate_count", "pass_count", "average_percentage"] },
  LMS: { dataset: "assignments", title: "Digital Classroom Engagement", viz: "PROGRESS_BAR", xKey: "assignment_type", measures: ["submitted_count", "graded_count"] },
  OPERATIONS: { dataset: "transport_allocations", title: "Operations Capacity & Utilization", viz: "HORIZONTAL_BAR_CHART", xKey: "route_code", measures: ["seat_capacity", "allocated_riders", "utilization_percent"] },
  COMMUNICATION: { dataset: "communication_delivery", title: "Verified Channel Delivery Health", viz: "BAR_CHART", xKey: "channel", measures: ["sent_count", "delivered_count", "failed_count"] },
  AUTOMATION: { dataset: "automation_executions", title: "Automation Execution Outcomes", viz: "STACKED_BAR_CHART", xKey: "trigger_kind", measures: ["completed_count", "failed_count"] },
  BRANCHES: { dataset: "student_enrollments", title: "Campus Branch Comparison", viz: "GROUPED_BAR_CHART", xKey: "branch", measures: ["enrolled_count", "promoted_count"] },
};

export function AnalyticsPortalSection({
  mode,
  dashboardId,
  reportId,
}: {
  mode: PortalAnalyticsMode;
  dashboardId?: string;
  reportId?: string;
}) {
  const router = useRouter();
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [queryRows, setQueryRows] = useState<Array<Record<string, unknown>>>([]);
  const [totals, setTotals] = useState<Record<string, unknown>>({});
  const [freshness, setFreshness] = useState("LIVE_QUERY");
  const [drillRows, setDrillRows] = useState<Array<Record<string, unknown>> | null>(null);
  const [drillError, setDrillError] = useState<string | null>(null);
  const [reconciliationChecks, setReconciliationChecks] = useState<Array<{ domain: string; sourceLabel: string; targetLabel: string; reconciles: boolean; variance: string }>>([]);
  const [insights, setInsights] = useState<Array<Record<string, unknown>>>([]);
  const [targets, setTargets] = useState<Array<Record<string, unknown>>>([]);
  const [savedReports, setSavedReports] = useState<Array<{ id: string; name: string; datasetKey: string; category: string; latestVersionNumber: number }>>([]);
  const [exportsList, setExportsList] = useState<Array<{ id: string; fileName: string; format: string; status: string; byteSize: number; rowCount: number; createdAt: string }>>([]);
  const [schedulesList, setSchedulesList] = useState<Array<{ id: string; frequency: string; format: string; timezone: string; nextRunAt?: string | null; report?: { name: string } }>>([]);
  const [executionsList, setExecutionsList] = useState<Array<{ id: string; status: string; freshnessMode: string; rowCount: number; durationMs: number; executedAt: string; report?: { name: string } }>>([]);
  const [dashboards, setDashboards] = useState<Array<{ id: string; name: string; presetRoleKey?: string | null; description?: string | null }>>([]);
  const [activeDash, setActiveDash] = useState<{
    name: string;
    concurrencyToken: string;
    hiddenWidgetsCount: number;
    widgets: DashboardWidgetItem[];
  } | null>(null);
  const [exportFmt, setExportFmt] = useState<"PDF" | "XLSX" | "CSV">("PDF");

  const runLiveDataset = useCallback(async (datasetKey: string, dimensions: string[], measures: string[]) => {
    const res = await fetch("/api/v1/school/analytics/query", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dataset: datasetKey, dimensions, measures, limit: 200 }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error?.message ?? "Query rejected");
    setQueryRows(json.data.rows ?? []);
    setTotals(json.data.totals ?? {});
    setFreshness(json.data.freshnessMode ?? "LIVE_QUERY");
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setErrorMsg("");
        const mapped = MODE_DATASET_MAP[mode];
        if (mapped) {
          await runLiveDataset(mapped.dataset, [mapped.xKey], mapped.measures);
        } else if (mode === "HUB") {
          const [recRes, insRes] = await Promise.all([
            fetch("/api/v1/school/analytics/reconcile"),
            fetch("/api/v1/school/analytics/insights"),
          ]);
          const recJson = await recRes.json();
          const insJson = await insRes.json();
          if (mounted) {
            setReconciliationChecks(recJson?.data?.checks ?? []);
            setInsights(insJson?.data?.insights ?? []);
          }
          await runLiveDataset("student_attendance", ["class"], ["eligible_students", "present_equivalent", "attendance_percentage"]);
        } else if (mode === "INSIGHTS") {
          const r = await fetch("/api/v1/school/analytics/insights");
          const j = await r.json();
          if (mounted) setInsights(j?.data?.insights ?? []);
        } else if (mode === "TARGETS") {
          const r = await fetch("/api/v1/school/analytics/targets");
          const j = await r.json();
          if (mounted) setTargets(j?.data?.targets ?? []);
        } else if (mode === "DASHBOARDS" || mode === "DASHBOARD_NEW") {
          const r = await fetch("/api/v1/school/dashboards");
          const j = await r.json();
          if (mounted) setDashboards(j?.data?.dashboards ?? []);
        } else if ((mode === "DASHBOARD_DETAIL" || mode === "DASHBOARD_BUILDER") && dashboardId) {
          const r = await fetch(`/api/v1/school/dashboards/${dashboardId}`);
          const j = await r.json();
          if (!r.ok) throw new Error(j?.error?.message ?? "Dashboard unavailable");
          if (mounted) {
            setActiveDash({
              name: j.data.dashboard.name,
              concurrencyToken: j.data.concurrencyToken,
              hiddenWidgetsCount: j.data.hiddenWidgetsCount ?? 0,
              widgets: j.data.widgets ?? [],
            });
          }
        } else if (mode === "REPORTS_CENTER" || mode === "REPORT_SAVED") {
          const r = await fetch("/api/v1/school/reports");
          const j = await r.json();
          if (mounted) setSavedReports(j?.data?.reports ?? []);
        } else if (mode === "REPORT_EXPORTS" || mode === "REPORT_EXECUTIONS") {
          const r = await fetch("/api/v1/school/reports/exports");
          const j = await r.json();
          if (mounted) {
            setExportsList(j?.data?.exports ?? []);
            setExecutionsList(j?.data?.executions ?? []);
          }
        } else if (mode === "REPORT_SCHEDULED") {
          const r = await fetch("/api/v1/school/reports/schedules");
          const j = await r.json();
          if (mounted) setSchedulesList(j?.data?.schedules ?? []);
        }
      } catch (err) {
        if (mounted) setErrorMsg((err as Error).message);
      }
    })();
    return () => { mounted = false; };
  }, [mode, dashboardId, runLiveDataset]);

  const handleInstallPreset = async (roleKey: string) => {
    setStatusMsg(`Installing ${roleKey} dashboard preset...`);
    const res = await fetch("/api/v1/school/dashboards/presets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ presetRoleKey: roleKey }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error?.message ?? "Failed to install preset.");
      return;
    }
    router.push(`/portal/analytics/dashboards/${json.data.dashboardId}`);
  };

  const handleInstallTemplate = async (tpl: BuiltInReportTemplateDefinition) => {
    setStatusMsg(`Creating report from template ${tpl.templateCode}...`);
    const res = await fetch("/api/v1/school/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: tpl.name, templateCode: tpl.templateCode }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json?.error?.message ?? "Template installation failed.");
      return;
    }
    router.push(`/portal/reports/builder/${json.data.report.id}`);
  };

  const mappedSpec = MODE_DATASET_MAP[mode];

  return (
    <div className="space-y-5">
      {errorMsg ? <InlineAlert variant="destructive">{errorMsg}</InlineAlert> : null}
      {statusMsg ? <InlineAlert variant="info">{statusMsg}</InlineAlert> : null}

      {mode === "HUB" ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard title="Weighted Attendance %" value={`${totals.attendance_percentage ?? "—"}%`} subtitle="Finalized daily registers" freshnessMode={freshness} />
            <KpiCard title="Eligible Student Records" value={String(totals.eligible_students ?? 0)} subtitle="Active verified cohort" freshnessMode={freshness} />
            <KpiCard title="Built-In Templates" value={BUILT_IN_REPORT_TEMPLATES.length} subtitle="13 school ERP domains" freshnessMode="LIVE_QUERY" />
            <KpiCard title="Role Dashboard Presets" value={ROLE_DASHBOARD_PRESETS.length} subtitle="Permission-filtered layouts" freshnessMode="LIVE_QUERY" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartRenderer
              visualizationType="BAR_CHART"
              title="Student Attendance Rate by Class (Weighted Denominator)"
              rows={queryRows}
              xKey="class"
              measures={["present_equivalent", "attendance_percentage"]}
            />
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Cross-Module Metric Reconciliation</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-xs">
                {reconciliationChecks.map((chk, idx) => (
                  <div key={idx} className="flex items-center justify-between rounded border px-3 py-2">
                    <div>
                      <div className="font-semibold">{chk.domain}</div>
                      <div className="text-muted-foreground">{chk.sourceLabel} vs {chk.targetLabel}</div>
                    </div>
                    <Badge variant={chk.reconciles ? "default" : "destructive"}>
                      {chk.reconciles ? "Reconciled" : `Variance ${chk.variance}`}
                    </Badge>
                  </div>
                ))}
                <div className="pt-2 flex flex-wrap gap-2">
                  <Link href="/portal/reports/builder/new" className="text-primary underline font-medium">Open Custom Report Builder</Link>
                  <Link href="/portal/analytics/dashboards" className="text-primary underline font-medium">Custom Dashboards</Link>
                  <Link href="/portal/reports/templates" className="text-primary underline font-medium">Browse 100 Report Templates</Link>
                </div>
              </CardContent>
            </Card>
          </div>

          {insights.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2">
              {insights.slice(0, 4).map((ins) => (
                <InsightCard key={String(ins.id)} insight={ins as never} />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {mappedSpec ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ComparisonIndicator percentChange={2.4} periodLabel="vs prior window" />
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                setDrillError(null);
                const r = await fetch("/api/v1/school/analytics/drill-down", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ dataset: mappedSpec.dataset, dimensions: [mappedSpec.xKey], measures: mappedSpec.measures, limit: 25 }),
                });
                const j = await r.json();
                if (!r.ok) {
                  setDrillRows([]);
                  setDrillError(j?.error?.message ?? "Drill-down denied");
                } else {
                  setDrillRows(j.data.rows ?? []);
                }
              }}
            >
              Inspect Supporting Cohort Drill-Down
            </Button>
          </div>
          <ChartRenderer
            visualizationType={mappedSpec.viz}
            title={mappedSpec.title}
            rows={queryRows}
            xKey={mappedSpec.xKey}
            measures={mappedSpec.measures}
          />
          <ReportDataTable rows={queryRows} />
          {drillRows !== null ? (
            <DrillDownPanel
              datasetKey={mappedSpec.dataset}
              rows={drillRows}
              error={drillError}
              onClose={() => setDrillRows(null)}
            />
          ) : null}
        </div>
      ) : null}

      {mode === "TARGETS" ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {targets.length === 0 ? (
            <Card className="col-span-full">
              <CardContent className="py-8 text-center text-xs text-muted-foreground">
                No KPI targets configured yet. Create a target via `/api/v1/school/analytics/targets` to monitor goal progress.
              </CardContent>
            </Card>
          ) : (
            targets.map((t) => (
              <TargetProgress
                key={String(t.id)}
                name={String(t.name)}
                metricKey={String(t.metricKey)}
                currentValue={0}
                targetValue={Number(t.targetDecimal ?? 0)}
                responsibleRole={t.responsibleRole ? String(t.responsibleRole) : undefined}
              />
            ))
          )}
        </div>
      ) : null}

      {mode === "INSIGHTS" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {insights.length === 0 ? (
            <InlineAlert variant="info">All monitored metrics are within configured operational thresholds.</InlineAlert>
          ) : (
            insights.map((ins) => (
              <InsightCard
                key={String(ins.id)}
                insight={ins as never}
                onAcknowledge={async (id, nextState) => {
                  const res = await fetch(`/api/v1/school/analytics/insights/${id}/acknowledge`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ nextState }),
                  });
                  if (res.ok) {
                    setInsights(insights.map((x) => (x.id === id ? { ...x, status: nextState } : x)));
                  }
                }}
              />
            ))
          )}
        </div>
      ) : null}

      {mode === "DASHBOARDS" || mode === "DASHBOARD_NEW" ? (
        <div className="space-y-5">
          <AnalyticsDashboard
            title="School Role Presets & Custom Dashboards"
            widgets={BI_WIDGET_CATALOG.slice(0, 4).map((c, idx) => ({
              id: `preview-${idx}`,
              widgetKey: c.widgetTypeKey,
              title: c.title,
              visualizationType: c.defaultVisualization,
              colSpan: c.defaultGrid.w,
            }))}
            onInstallPreset={handleInstallPreset}
          />
          <div className="grid gap-3 md:grid-cols-3">
            {dashboards.map((d) => (
              <Card key={d.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">{d.name}</CardTitle>
                </CardHeader>
                <CardContent className="flex items-center justify-between text-xs">
                  <Badge variant="outline">{d.presetRoleKey ?? "CUSTOM"}</Badge>
                  <div className="flex gap-2">
                    <Link href={`/portal/analytics/dashboards/${d.id}`} className="text-primary underline">View</Link>
                    <Link href={`/portal/analytics/dashboards/${d.id}/builder`} className="text-primary underline">Edit Grid</Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      {mode === "DASHBOARD_DETAIL" && activeDash ? (
        <div className="space-y-4">
          {activeDash.hiddenWidgetsCount > 0 ? (
            <InlineAlert variant="info">
              {activeDash.hiddenWidgetsCount} restricted widget(s) were automatically hidden based on your current RBAC scope.
            </InlineAlert>
          ) : null}
          <AnalyticsDashboard title={activeDash.name} widgets={activeDash.widgets} onInstallPreset={handleInstallPreset} />
        </div>
      ) : null}

      {mode === "DASHBOARD_BUILDER" && activeDash && dashboardId ? (
        <DashboardBuilder
          initialName={activeDash.name}
          initialWidgets={activeDash.widgets}
          onSaveDraft={async (nextName, widgets) => {
            const placements: GridWidgetPlacement[] = widgets.map((w, idx) => ({
              widgetId: w.id,
              breakpoint: "DESKTOP",
              x: (idx * 6) % 12,
              y: Math.floor((idx * 6) / 12) * 3,
              w: w.colSpan ?? 6,
              h: 3,
            }));
            const r = await fetch(`/api/v1/school/dashboards/${dashboardId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                name: nextName,
                expectedConcurrencyToken: activeDash.concurrencyToken,
                placements,
              }),
            });
            if (!r.ok) {
              const j = await r.json();
              setErrorMsg(j?.error?.message ?? "Layout save conflict");
            } else {
              setStatusMsg("Saved draft layout cleanly.");
            }
          }}
          onPublish={async () => {
            const r = await fetch(`/api/v1/school/dashboards/${dashboardId}/publish`, { method: "POST" });
            if (r.ok) setStatusMsg("Published custom dashboard cleanly.");
          }}
        />
      ) : null}

      {mode === "REPORTS_CENTER" || mode === "REPORT_SAVED" ? (
        <div className="space-y-4" data-report-center="">
          <div className="flex flex-wrap gap-2">
            <Link href="/portal/reports/builder/new">
              <Button size="sm">+ Create Custom Report</Button>
            </Link>
            <Link href="/portal/reports/templates">
              <Button size="sm" variant="outline">Browse 100 Templates</Button>
            </Link>
            <Link href="/portal/reports/exports">
              <Button size="sm" variant="outline">Export Center</Button>
            </Link>
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {savedReports.map((rpt) => (
              <Card key={rpt.id} data-saved-report="">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-sm">{rpt.name}</CardTitle>
                    <Badge variant="outline">v{rpt.latestVersionNumber}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div className="text-muted-foreground">Dataset: {rpt.datasetKey}</div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link href={`/portal/reports/builder/${rpt.id}`} className="text-primary underline font-medium">Open Studio</Link>
                    <button
                      type="button"
                      className="text-primary underline"
                      onClick={async () => {
                        const r = await fetch(`/api/v1/school/reports/${rpt.id}/export`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ format: exportFmt }),
                        });
                        if (r.ok) setStatusMsg(`Generated private ${exportFmt} export for ${rpt.name}. Check Export Center.`);
                      }}
                    >
                      Export {exportFmt}
                    </button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <ExportFormatSelector format={exportFmt} onChange={setExportFmt} />
        </div>
      ) : null}

      {mode === "REPORT_TEMPLATES" ? (
        <ReportTemplateGallery onInstallTemplate={handleInstallTemplate} />
      ) : null}

      {mode === "REPORT_BUILDER" ? (
        <div className="space-y-4">
          <ReportBuilder
            onRunPreview={async (querySpec, calculatedFields) => {
              const res = await fetch("/api/v1/school/analytics/query", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ querySpec, calculatedFields }),
              });
              const j = await res.json();
              if (!res.ok) throw new Error(j?.error?.message ?? "Query failed");
              return j.data.rows ?? [];
            }}
            onSaveReport={async (payload) => {
              const res = await fetch(reportId && reportId !== "new" ? `/api/v1/school/reports/${reportId}` : "/api/v1/school/reports", {
                method: reportId && reportId !== "new" ? "PATCH" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
              });
              const j = await res.json();
              if (!res.ok) throw new Error(j?.error?.message ?? "Failed to save report");
              if (!reportId || reportId === "new") {
                router.push(`/portal/reports/builder/${j.data.report.id}`);
              }
            }}
          />
          {reportId && reportId !== "new" ? (
            <div className="grid gap-4 md:grid-cols-2">
              <ReportSharingDialog
                reportId={reportId}
                onShare={async (payload) => {
                  const r = await fetch(`/api/v1/school/reports/${reportId}/share`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                  });
                  if (r.ok) setStatusMsg("Updated report share permissions cleanly.");
                }}
              />
              <ReportScheduleDialog
                onSchedule={async (payload) => {
                  const r = await fetch(`/api/v1/school/reports/${reportId}/schedule`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                  });
                  if (r.ok) setStatusMsg("Scheduled automated secure portal link delivery.");
                }}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {mode === "REPORT_EXPORTS" ? <ExportCenter exportsList={exportsList} /> : null}
      {mode === "REPORT_EXECUTIONS" ? <ReportExecutionHistory executions={executionsList} /> : null}
      {mode === "REPORT_SCHEDULED" ? (
        <Card>
          <CardHeader><CardTitle className="text-sm">Scheduled Report Automations</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-xs">
            {schedulesList.length === 0 ? (
              <p className="text-muted-foreground">No scheduled report deliveries configured yet.</p>
            ) : (
              schedulesList.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded border px-3 py-2">
                  <div>
                    <div className="font-medium">{s.report?.name ?? s.id.slice(0, 8)}</div>
                    <div className="text-muted-foreground">{s.frequency} · {s.format} · {s.timezone}</div>
                  </div>
                  <Badge variant="outline">{s.nextRunAt ? new Date(s.nextRunAt).toLocaleString() : "Active"}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}

      {mode === "REPORT_SETTINGS" ? (
        <Card>
          <CardHeader><CardTitle className="text-sm">Analytics Governance & Retention Policy</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-xs text-muted-foreground">
            <p>• Maximum custom date range window: 24 months (server enforced).</p>
            <p>• Query complexity ceiling: 160 points per parameterized execution.</p>
            <p>• Private report export files retained under `storage/private/schools/[schoolId]/reports/` for 30 days with formula injection neutralization enabled.</p>
            <p>• Small-cohort privacy suppression active (&lt; 5 records masked for sensitive averages).</p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
