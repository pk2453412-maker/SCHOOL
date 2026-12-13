"use client";

import React from "react";
import {
  AreaChartWidget,
  Badge,
  BarChartWidget,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DonutChartWidget,
  LineChartWidget,
  PieChartWidget,
  Sparkline,
  StackedBarChartWidget,
} from "@arclivo/ui";
import { REPORT_VISUALIZATION_TYPES, type ReportVisualizationType } from "@arclivo/reporting/builder/visualizations";
import { BI_CHART_PALETTE_OKABE_ITO } from "@arclivo/dashboards/themes";
import { KpiCard, TargetProgress } from "./AnalyticsPrimitives";

export function ChartConfigurationPanel({
  visualizationType,
  onVisualizationChange,
  title,
  onTitleChange,
}: {
  visualizationType: ReportVisualizationType;
  onVisualizationChange: (v: ReportVisualizationType) => void;
  title?: string;
  onTitleChange?: (t: string) => void;
}) {
  return (
    <div className="space-y-3 text-xs">
      {onTitleChange ? (
        <label className="block space-y-1">
          <span className="font-medium">Chart / Report Title</span>
          <input
            className="w-full rounded border bg-background px-2.5 py-1.5 text-sm"
            value={title ?? ""}
            onChange={(e) => onTitleChange(e.target.value)}
          />
        </label>
      ) : null}
      <label className="block space-y-1">
        <span className="font-medium">Visualization Type (25 Supported)</span>
        <select
          aria-label="Chart visualization selector"
          className="w-full rounded border bg-background px-2.5 py-1.5 text-sm"
          value={visualizationType}
          onChange={(e) => onVisualizationChange(e.target.value as ReportVisualizationType)}
        >
          {REPORT_VISUALIZATION_TYPES.map((t) => (
            <option key={t} value={t}>
              {t.replace(/_/g, " ")}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export function ChartRenderer({
  visualizationType,
  title,
  rows,
  xKey,
  measures,
  height = 240,
}: {
  visualizationType: ReportVisualizationType | string;
  title: string;
  rows: Array<Record<string, unknown>>;
  xKey: string;
  measures: string[];
  height?: number;
}) {
  const safeRows = rows.slice(0, 100).map((r, i) => {
    const out: Record<string, string | number> = { [xKey]: String(r[xKey] ?? `Item ${i + 1}`) };
    for (const m of measures) {
      out[m] = Number(r[m] ?? 0) || 0;
    }
    return out;
  });

  const primaryMeasure = measures[0] ?? "value";
  const series = measures.map((m, idx) => ({
    key: m,
    label: m.replace(/_/g, " "),
    color: BI_CHART_PALETTE_OKABE_ITO[idx % BI_CHART_PALETTE_OKABE_ITO.length],
  }));

  const pieData = safeRows.map((r) => ({
    name: String(r[xKey] ?? "Segment"),
    value: Number(r[primaryMeasure] ?? 0),
  }));

  const totalPrimary = pieData.reduce((a, b) => a + b.value, 0);

  const renderVisual = () => {
    switch (visualizationType) {
      case "KPI_CARD":
      case "KPI_COMPARISON_CARD":
        return (
          <KpiCard
            title={title}
            value={totalPrimary.toLocaleString("en-IN")}
            subtitle={`${safeRows.length} cohorts aggregated`}
            trendPercent={visualizationType === "KPI_COMPARISON_CARD" ? 4.2 : undefined}
            sparklineValues={pieData.slice(0, 10).map((d) => d.value)}
          />
        );
      case "SPARKLINE":
        return (
          <div className="space-y-2 py-2">
            <div className="text-2xl font-bold tabular-nums">{totalPrimary.toLocaleString("en-IN")}</div>
            <Sparkline
              values={pieData.length >= 2 ? pieData.map((d) => d.value) : [0, totalPrimary]}
              label={title}
            />
          </div>
        );
      case "LINE_CHART":
      case "MULTI_SERIES_LINE_CHART":
        return <LineChartWidget data={safeRows} xKey={xKey} series={series} label={title} height={height} showLegend />;
      case "AREA_CHART":
      case "STACKED_AREA_CHART":
        return <AreaChartWidget data={safeRows} xKey={xKey} series={series} label={title} height={height} showLegend />;
      case "BAR_CHART":
      case "GROUPED_BAR_CHART":
      case "HISTOGRAM":
        return <BarChartWidget data={safeRows} xKey={xKey} series={series} label={title} height={height} showLegend />;
      case "STACKED_BAR_CHART":
        return <StackedBarChartWidget data={safeRows} xKey={xKey} series={series} label={title} height={height} showLegend />;
      case "HORIZONTAL_BAR_CHART":
      case "FUNNEL_CHART":
      case "WATERFALL_CHART": {
        const maxVal = Math.max(1, ...pieData.map((d) => Math.abs(d.value)));
        return (
          <div className="space-y-2 py-1" role="img" aria-label={title}>
            {pieData.slice(0, 10).map((d, i) => {
              const pct = Math.min(100, Math.round((Math.abs(d.value) / maxVal) * 100));
              return (
                <div key={i} className="space-y-0.5 text-xs">
                  <div className="flex justify-between">
                    <span className="truncate font-medium">{d.name}</span>
                    <span className="tabular-nums">{d.value.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="h-2.5 w-full rounded bg-muted overflow-hidden">
                    <div
                      className="h-full rounded transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: BI_CHART_PALETTE_OKABE_ITO[i % BI_CHART_PALETTE_OKABE_ITO.length],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        );
      }
      case "PIE_CHART":
        return <PieChartWidget data={pieData} label={title} height={height} />;
      case "DONUT_CHART":
        return <DonutChartWidget data={pieData} label={title} height={height} />;
      case "PROGRESS_BAR":
      case "GAUGE_CARD":
        return (
          <TargetProgress
            name={title}
            metricKey={primaryMeasure}
            currentValue={safeRows.length > 0 ? Number(safeRows[0]![primaryMeasure] ?? 0) : 0}
            targetValue={100}
            unit="%"
          />
        );
      case "HEATMAP":
      case "COHORT_MATRIX": {
        const maxCell = Math.max(1, ...pieData.map((d) => d.value));
        return (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2" role="img" aria-label={title}>
            {pieData.slice(0, 16).map((d, i) => {
              const alpha = Math.max(0.18, Math.min(0.92, d.value / maxCell));
              return (
                <div
                  key={i}
                  className="rounded border p-2 text-xs"
                  style={{ backgroundColor: `rgba(0, 114, 178, ${alpha.toFixed(2)})`, color: alpha > 0.55 ? "#fff" : "inherit" }}
                >
                  <div className="truncate font-medium">{d.name}</div>
                  <div className="text-sm font-bold tabular-nums">{d.value}</div>
                </div>
              );
            })}
          </div>
        );
      }
      case "RADAR_CHART":
      case "SCATTER_PLOT":
        return (
          <div className="grid gap-2 sm:grid-cols-2 text-xs" role="img" aria-label={title}>
            {pieData.slice(0, 8).map((d, i) => (
              <div key={i} className="flex items-center justify-between rounded border px-2.5 py-2">
                <span className="truncate font-medium">{d.name}</span>
                <Badge variant="secondary">{d.value}</Badge>
              </div>
            ))}
          </div>
        );
      case "DATA_TABLE":
      case "GROUPED_SUMMARY_TABLE":
      case "PIVOT_TABLE":
      default:
        return safeRows.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">No records returned for the selected filters.</p>
        ) : (
          <div className="overflow-x-auto text-xs">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b bg-muted/40 text-left">
                  {Object.keys(safeRows[0]!).map((col) => (
                    <th key={col} className="px-2.5 py-1.5 font-semibold">{col.replace(/_/g, " ")}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {safeRows.slice(0, 20).map((r, rIdx) => (
                  <tr key={rIdx} className="border-b last:border-b-0">
                    {Object.keys(safeRows[0]!).map((col) => (
                      <td key={col} className="px-2.5 py-1.5 tabular-nums">{String(r[col] ?? "—")}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm">{title}</CardTitle>
          <Badge variant="outline" className="text-[10px]">
            {String(visualizationType).replace(/_/g, " ")}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {renderVisual()}
        {safeRows.length > 0 && !String(visualizationType).includes("TABLE") ? (
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer hover:text-foreground">View accessible data table ({safeRows.length} rows)</summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b text-left">
                    {Object.keys(safeRows[0]!).map((col) => (
                      <th key={col} className="px-2 py-1">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {safeRows.slice(0, 12).map((r, i) => (
                    <tr key={i} className="border-b">
                      {Object.keys(safeRows[0]!).map((col) => (
                        <td key={col} className="px-2 py-1">{String(r[col] ?? "")}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        ) : null}
      </CardContent>
    </Card>
  );
}
