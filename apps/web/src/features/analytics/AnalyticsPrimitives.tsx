"use client";

import React from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, MetricCard, TrendIndicator } from "@arclivo/ui";
import { ANALYTICS_DATASET_REGISTRY } from "@arclivo/analytics/datasets";
import { ANALYTICS_METRIC_REGISTRY } from "@arclivo/analytics/metrics";
import { ANALYTICS_DATE_PRESETS, ANALYTICS_FILTER_OPERATORS, type AnalyticsDatePreset, type AnalyticsFilterClause, type AnalyticsFreshnessMode } from "@arclivo/analytics/types";
import { Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, Clock, Database, Filter, Sparkles, Target } from "lucide-react";

export function DataFreshnessIndicator({
  mode,
  label,
}: {
  mode: AnalyticsFreshnessMode | string;
  label?: string;
}) {
  const variant =
    mode === "LIVE_QUERY" || mode === "RECENT_CACHE"
      ? "default"
      : mode === "UNAVAILABLE" || mode === "PROVISIONAL"
        ? "destructive"
        : "secondary";

  return (
    <Badge variant={variant} className="inline-flex items-center gap-1.5 text-xs">
      <Clock className="size-3" />
      <span>{label ?? mode.replace(/_/g, " ")}</span>
    </Badge>
  );
}

export function ComparisonIndicator({
  percentChange,
  percentagePointDelta,
  baselineStatus,
  periodLabel = "vs prior period",
}: {
  percentChange?: number | null;
  percentagePointDelta?: number | null;
  baselineStatus?: "VALID" | "ZERO_BASELINE";
  periodLabel?: string;
}) {
  if (baselineStatus === "ZERO_BASELINE" || (percentChange == null && percentagePointDelta == null)) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        No baseline comparison ({periodLabel})
      </span>
    );
  }
  const effectiveDelta = percentagePointDelta ?? percentChange ?? 0;
  const suffix = percentagePointDelta != null ? "pp" : "%";
  const positive = effectiveDelta > 0;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${positive ? "text-emerald-600" : effectiveDelta < 0 ? "text-rose-600" : "text-muted-foreground"}`}>
      {positive ? <ArrowUpRight className="size-3.5" /> : effectiveDelta < 0 ? <ArrowDownRight className="size-3.5" /> : null}
      {positive ? "+" : ""}
      {effectiveDelta.toFixed(1)}
      {suffix} {periodLabel}
    </span>
  );
}

export function KpiCard({
  title,
  value,
  subtitle,
  trendPercent,
  freshnessMode = "LIVE_QUERY",
  sparklineValues,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  trendPercent?: number | null;
  freshnessMode?: AnalyticsFreshnessMode | string;
  sparklineValues?: number[];
}) {
  return (
    <div className="space-y-1.5">
      <MetricCard
        title={title}
        value={value}
        description={subtitle}
        trend={trendPercent ?? undefined}
        sparkline={sparklineValues}
        icon={Activity}
      />
      <div className="flex items-center justify-between px-1">
        <DataFreshnessIndicator mode={freshnessMode} />
        {trendPercent != null ? <TrendIndicator value={trendPercent} /> : null}
      </div>
    </div>
  );
}

export function TargetProgress({
  name,
  metricKey,
  currentValue,
  targetValue,
  unit = "%",
  responsibleRole,
}: {
  name: string;
  metricKey: string;
  currentValue: number;
  targetValue: number;
  unit?: string;
  responsibleRole?: string | null;
}) {
  const pct = targetValue > 0 ? Math.min(100, Math.round((currentValue / targetValue) * 100)) : 0;
  const statusTone = pct >= 95 ? "bg-emerald-600" : pct >= 75 ? "bg-amber-500" : "bg-rose-600";
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-sm flex items-center gap-1.5">
              <Target className="size-4 text-primary" />
              {name}
            </CardTitle>
            <p className="text-xs text-muted-foreground">{metricKey}</p>
          </div>
          <Badge variant={pct >= 95 ? "default" : "secondary"}>{pct}% achieved</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex justify-between text-xs">
          <span>Current: {currentValue}{unit}</span>
          <span>Target: {targetValue}{unit}</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className={`h-full ${statusTone}`} style={{ width: `${pct}%` }} />
        </div>
        {responsibleRole ? (
          <p className="text-[11px] text-muted-foreground">Owner role: {responsibleRole}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function InsightCard({
  insight,
  onAcknowledge,
}: {
  insight: {
    id: string;
    title: string;
    explanation: string;
    suggestedAction: string;
    measuredValueText: string;
    thresholdText: string;
    severity: string;
    status: string;
    sourceMetricKey: string;
  };
  onAcknowledge?: (id: string, nextState: "ACKNOWLEDGED" | "RESOLVED" | "DISMISSED") => void;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            {insight.severity === "CRITICAL" || insight.severity === "WARNING" ? (
              <AlertTriangle className="size-4 text-amber-600 shrink-0" />
            ) : (
              <Sparkles className="size-4 text-primary shrink-0" />
            )}
            <CardTitle className="text-sm">{insight.title}</CardTitle>
          </div>
          <Badge variant={insight.status === "RESOLVED" ? "secondary" : insight.severity === "CRITICAL" ? "destructive" : "default"}>
            {insight.status}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        <p className="text-muted-foreground">{insight.explanation}</p>
        <div className="grid grid-cols-2 gap-2 rounded-md border bg-muted/30 p-2">
          <div><span className="font-medium">Measured:</span> {insight.measuredValueText}</div>
          <div><span className="font-medium">Threshold:</span> {insight.thresholdText}</div>
        </div>
        <p><span className="font-medium">Suggested action:</span> {insight.suggestedAction}</p>
        {onAcknowledge && insight.status !== "RESOLVED" ? (
          <div className="flex flex-wrap gap-2 pt-1">
            <Button size="sm" variant="outline" onClick={() => onAcknowledge(insight.id, "ACKNOWLEDGED")}>
              Acknowledge
            </Button>
            <Button size="sm" onClick={() => onAcknowledge(insight.id, "RESOLVED")}>
              <CheckCircle2 className="mr-1 size-3.5" /> Mark Resolved
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function DrillDownPanel({
  datasetKey,
  rows,
  error,
  onClose,
}: {
  datasetKey: string;
  rows: Array<Record<string, unknown>>;
  error?: string | null;
  onClose?: () => void;
}) {
  return (
    <Card className="border-primary/40">
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-sm">Authorized Drill-Down Inspection ({datasetKey})</CardTitle>
          <p className="text-xs text-muted-foreground">Row detail access requires explicit drill-down permission.</p>
        </div>
        {onClose ? (
          <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
        ) : null}
      </CardHeader>
      <CardContent>
        {error ? (
          <p className="text-xs text-destructive">{error}</p>
        ) : rows.length === 0 ? (
          <p className="text-xs text-muted-foreground">No supporting records matched the selected cohort.</p>
        ) : (
          <div className="overflow-x-auto text-xs">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  {Object.keys(rows[0]!).map((k) => (
                    <th key={k} className="px-2 py-1 font-medium">{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 25).map((r, i) => (
                  <tr key={i} className="border-b last:border-b-0">
                    {Object.keys(rows[0]!).map((k) => (
                      <td key={k} className="px-2 py-1">{String(r[k] ?? "—")}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function DatasetSelector({
  value,
  onChange,
  datasets = ANALYTICS_DATASET_REGISTRY,
}: {
  value: string;
  onChange: (datasetKey: string) => void;
  datasets?: ReadonlyArray<{ datasetKey: string; displayName: string; domain: string }>;
}) {
  return (
    <label className="block space-y-1 text-xs">
      <span className="font-medium flex items-center gap-1"><Database className="size-3.5" /> Dataset</span>
      <select
        aria-label="Analytics dataset selector"
        className="w-full rounded-md border bg-background px-2.5 py-1.5 text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {datasets.map((d) => (
          <option key={d.datasetKey} value={d.datasetKey}>
            [{d.domain}] {d.displayName}
          </option>
        ))}
      </select>
    </label>
  );
}

export function MetricSelector({
  datasetKey,
  selectedMeasures,
  onChange,
}: {
  datasetKey: string;
  selectedMeasures: string[];
  onChange: (measures: string[]) => void;
}) {
  const ds = ANALYTICS_DATASET_REGISTRY.find((d) => d.datasetKey === datasetKey);
  const measureFields = ds?.fields.filter((f) => f.role === "MEASURE") ?? [];
  const datasetMetrics = ANALYTICS_METRIC_REGISTRY.filter((m) => m.datasetKey === datasetKey);

  const toggle = (key: string) => {
    if (selectedMeasures.includes(key)) {
      if (selectedMeasures.length > 1) onChange(selectedMeasures.filter((x) => x !== key));
    } else {
      onChange([...selectedMeasures, key]);
    }
  };

  return (
    <div className="space-y-1.5 text-xs">
      <span className="font-medium block">Measures ({selectedMeasures.length} active)</span>
      <div className="flex flex-wrap gap-1.5">
        {measureFields.map((f) => {
          const active = selectedMeasures.includes(f.key);
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => toggle(f.key)}
              className={`rounded border px-2 py-1 text-left transition ${
                active ? "border-primary bg-primary/10 font-medium text-primary" : "border-border text-muted-foreground"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>
      {datasetMetrics.length > 0 ? (
        <p className="text-[11px] text-muted-foreground">
          Registered KPIs: {datasetMetrics.map((m) => m.displayName).join(" · ")}
        </p>
      ) : null}
    </div>
  );
}

export function DimensionSelector({
  datasetKey,
  selectedDimensions,
  onChange,
}: {
  datasetKey: string;
  selectedDimensions: string[];
  onChange: (dims: string[]) => void;
}) {
  const ds = ANALYTICS_DATASET_REGISTRY.find((d) => d.datasetKey === datasetKey);
  const dimFields = ds?.fields.filter((f) => f.role === "DIMENSION") ?? [];

  const toggle = (key: string) => {
    if (selectedDimensions.includes(key)) {
      onChange(selectedDimensions.filter((x) => x !== key));
    } else {
      onChange([...selectedDimensions, key]);
    }
  };

  return (
    <div className="space-y-1.5 text-xs">
      <span className="font-medium block">Grouping Dimensions</span>
      <div className="flex flex-wrap gap-1.5">
        {dimFields.map((f) => {
          const active = selectedDimensions.includes(f.key);
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => toggle(f.key)}
              className={`rounded border px-2 py-1 transition ${
                active ? "border-primary bg-primary/10 font-medium text-primary" : "border-border text-muted-foreground"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DateRangeFilter({
  preset,
  onPresetChange,
  fromIso,
  toIso,
  onCustomChange,
}: {
  preset: AnalyticsDatePreset;
  onPresetChange: (p: AnalyticsDatePreset) => void;
  fromIso?: string;
  toIso?: string;
  onCustomChange?: (fromIso: string, toIso: string) => void;
}) {
  return (
    <div className="space-y-2 text-xs">
      <label className="block space-y-1">
        <span className="font-medium">Reporting Date Window</span>
        <select
          aria-label="Date preset selector"
          className="w-full rounded-md border bg-background px-2 py-1.5 text-sm"
          value={preset}
          onChange={(e) => onPresetChange(e.target.value as AnalyticsDatePreset)}
        >
          {ANALYTICS_DATE_PRESETS.map((p) => (
            <option key={p} value={p}>{p.replace(/_/g, " ")}</option>
          ))}
        </select>
      </label>
      {preset === "custom" && onCustomChange ? (
        <div className="grid grid-cols-2 gap-2">
          <input
            type="date"
            aria-label="From date"
            className="rounded border bg-background px-2 py-1"
            value={(fromIso ?? "").slice(0, 10)}
            onChange={(e) => onCustomChange(`${e.target.value}T00:00:00.000Z`, toIso ?? `${e.target.value}T23:59:59.999Z`)}
          />
          <input
            type="date"
            aria-label="To date"
            className="rounded border bg-background px-2 py-1"
            value={(toIso ?? "").slice(0, 10)}
            onChange={(e) => onCustomChange(fromIso ?? `${e.target.value}T00:00:00.000Z`, `${e.target.value}T23:59:59.999Z`)}
          />
        </div>
      ) : null}
    </div>
  );
}

export function AnalyticsFilterBuilder({
  datasetKey,
  filters,
  onChange,
}: {
  datasetKey: string;
  filters: AnalyticsFilterClause[];
  onChange: (next: AnalyticsFilterClause[]) => void;
}) {
  const ds = ANALYTICS_DATASET_REGISTRY.find((d) => d.datasetKey === datasetKey);
  const fields = ds?.fields ?? [];

  const addFilter = () => {
    if (fields.length === 0) return;
    onChange([...filters, { field: fields[0]!.key, operator: "eq", value: "" }]);
  };

  return (
    <div className="space-y-2 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-medium flex items-center gap-1"><Filter className="size-3.5" /> Active Filters</span>
        <Button size="sm" variant="outline" onClick={addFilter}>+ Add Filter</Button>
      </div>
      {filters.map((f, idx) => (
        <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
          <select
            className="col-span-4 rounded border bg-background px-1.5 py-1"
            value={f.field}
            onChange={(e) => {
              const next = [...filters];
              next[idx] = { ...f, field: e.target.value };
              onChange(next);
            }}
          >
            {fields.map((fld) => (
              <option key={fld.key} value={fld.key}>{fld.label}</option>
            ))}
          </select>
          <select
            className="col-span-3 rounded border bg-background px-1.5 py-1"
            value={f.operator}
            onChange={(e) => {
              const next = [...filters];
              next[idx] = { ...f, operator: e.target.value as AnalyticsFilterClause["operator"] };
              onChange(next);
            }}
          >
            {ANALYTICS_FILTER_OPERATORS.map((op) => (
              <option key={op} value={op}>{op}</option>
            ))}
          </select>
          <input
            className="col-span-4 rounded border bg-background px-2 py-1"
            placeholder="Value"
            value={String(f.value ?? "")}
            onChange={(e) => {
              const next = [...filters];
              next[idx] = { ...f, value: e.target.value };
              onChange(next);
            }}
          />
          <button
            type="button"
            className="col-span-1 text-destructive font-bold"
            onClick={() => onChange(filters.filter((_, i) => i !== idx))}
            aria-label="Remove filter"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
