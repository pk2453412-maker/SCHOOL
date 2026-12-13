"use client";

import React, { useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import { ANALYTICS_DATASET_REGISTRY } from "@arclivo/analytics/datasets";
import type { AnalyticsDatePreset, AnalyticsFilterClause } from "@arclivo/analytics/types";
import type { ReportVisualizationType } from "@arclivo/reporting/builder/visualizations";
import { BUILT_IN_REPORT_TEMPLATES, type BuiltInReportTemplateDefinition, type ReportTemplateCategory } from "@arclivo/reporting/templates";
import { Download, FileSpreadsheet, Play, Save, Share2, CalendarClock } from "lucide-react";
import {
  AnalyticsFilterBuilder,
  DatasetSelector,
  DateRangeFilter,
  DimensionSelector,
  MetricSelector,
} from "./AnalyticsPrimitives";
import { ChartConfigurationPanel, ChartRenderer } from "./ChartRenderer";

export function ReportDataTable({
  rows,
  headers,
}: {
  rows: Array<Record<string, unknown>>;
  headers?: string[];
}) {
  if (rows.length === 0) {
    return <p className="py-6 text-center text-xs text-muted-foreground">No rows returned.</p>;
  }
  const cols = headers && headers.length > 0 ? headers : Object.keys(rows[0]!);
  return (
    <div className="overflow-x-auto rounded border text-xs">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b bg-muted/50 text-left">
            {cols.map((c) => (
              <th key={c} className="px-3 py-2 font-semibold">{c.replace(/_/g, " ")}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={idx} className="border-b last:border-b-0 hover:bg-muted/20">
              {cols.map((c) => (
                <td key={c} className="px-3 py-1.5 tabular-nums">
                  {row[c] === null || row[c] === undefined ? "—" : String(row[c])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PivotTableBuilder({
  datasetKey,
  rowDimension,
  columnDimension,
  valueMeasure,
  onChange,
}: {
  datasetKey: string;
  rowDimension: string;
  columnDimension: string;
  valueMeasure: string;
  onChange: (next: { rowDimension: string; columnDimension: string; valueMeasure: string }) => void;
}) {
  const ds = ANALYTICS_DATASET_REGISTRY.find((d) => d.datasetKey === datasetKey);
  const dims = ds?.fields.filter((f) => f.role === "DIMENSION") ?? [];
  const measures = ds?.fields.filter((f) => f.role === "MEASURE") ?? [];

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs">Cross-Tab Pivot Matrix Configuration</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2 sm:grid-cols-3 text-xs">
        <label className="space-y-1">
          <span>Row Dimension</span>
          <select
            className="w-full rounded border bg-background px-2 py-1"
            value={rowDimension}
            onChange={(e) => onChange({ rowDimension: e.target.value, columnDimension, valueMeasure })}
          >
            {dims.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
          </select>
        </label>
        <label className="space-y-1">
          <span>Column Dimension</span>
          <select
            className="w-full rounded border bg-background px-2 py-1"
            value={columnDimension}
            onChange={(e) => onChange({ rowDimension, columnDimension: e.target.value, valueMeasure })}
          >
            {dims.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
          </select>
        </label>
        <label className="space-y-1">
          <span>Aggregated Value</span>
          <select
            className="w-full rounded border bg-background px-2 py-1"
            value={valueMeasure}
            onChange={(e) => onChange({ rowDimension, columnDimension, valueMeasure: e.target.value })}
          >
            {measures.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
          </select>
        </label>
      </CardContent>
    </Card>
  );
}

export function CalculatedFieldEditor({
  datasetKey,
  onAddCalculatedField,
}: {
  datasetKey: string;
  onAddCalculatedField: (field: { key: string; label: string; expression: Record<string, unknown> }) => void;
}) {
  const ds = ANALYTICS_DATASET_REGISTRY.find((d) => d.datasetKey === datasetKey);
  const measures = ds?.fields.filter((f) => f.role === "MEASURE") ?? [];
  const [label, setLabel] = useState("Calculated Ratio %");
  const [leftKey, setLeftKey] = useState(measures[0]?.key ?? "");
  const [rightKey, setRightKey] = useState(measures[1]?.key ?? measures[0]?.key ?? "");
  const [op, setOp] = useState<"PERCENTAGE" | "ADD" | "SUBTRACT" | "DIVIDE">("PERCENTAGE");

  if (measures.length === 0) return null;

  return (
    <div className="space-y-2 rounded border p-2.5 text-xs">
      <p className="font-semibold">AST Calculated Field (Safe Expression Tree)</p>
      <input
        className="w-full rounded border bg-background px-2 py-1"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        placeholder="Field label"
      />
      <div className="grid grid-cols-3 gap-1">
        <select className="rounded border bg-background px-1 py-1" value={leftKey || measures[0]?.key} onChange={(e) => setLeftKey(e.target.value)}>
          {measures.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
        </select>
        <select className="rounded border bg-background px-1 py-1" value={op} onChange={(e) => setOp(e.target.value as typeof op)}>
          <option value="PERCENTAGE">% of</option>
          <option value="DIVIDE">/</option>
          <option value="ADD">+</option>
          <option value="SUBTRACT">-</option>
        </select>
        <select className="rounded border bg-background px-1 py-1" value={rightKey || measures[0]?.key} onChange={(e) => setRightKey(e.target.value)}>
          {measures.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
        </select>
      </div>
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          onAddCalculatedField({
            key: label.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 40) || "calc_field",
            label,
            expression: {
              kind: "binary",
              op,
              left: { kind: "field", fieldKey: leftKey || measures[0]!.key },
              right: { kind: "field", fieldKey: rightKey || measures[0]!.key },
            },
          })
        }
      >
        + Add AST Expression
      </Button>
    </div>
  );
}

export function ReportPreview({
  title,
  visualizationType,
  rows,
  dimensions,
  measures,
  freshnessMode,
}: {
  title: string;
  visualizationType: ReportVisualizationType;
  rows: Array<Record<string, unknown>>;
  dimensions: string[];
  measures: string[];
  freshnessMode?: string;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Preview Scope: {rows.length} aggregated rows</span>
        <span>Freshness: {freshnessMode ?? "LIVE_QUERY"}</span>
      </div>
      <ChartRenderer
        visualizationType={visualizationType}
        title={title}
        rows={rows}
        xKey={dimensions[0] ?? "label"}
        measures={measures}
      />
      <ReportDataTable rows={rows} headers={[...dimensions, ...measures]} />
    </div>
  );
}

export function ReportBuilder({
  initialTitle = "Custom Institutional Report",
  initialDataset = "student_attendance",
  onSaveReport,
  onRunPreview,
}: {
  initialTitle?: string;
  initialDataset?: string;
  onSaveReport?: (payload: {
    name: string;
    datasetKey: string;
    visualizationType: ReportVisualizationType;
    querySpec: Record<string, unknown>;
    calculatedFields: Array<{ key: string; label: string; expression: Record<string, unknown> }>;
  }) => Promise<void>;
  onRunPreview?: (querySpec: Record<string, unknown>, calculatedFields: Array<{ key: string; label: string; expression: Record<string, unknown> }>) => Promise<Array<Record<string, unknown>>>;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [datasetKey, setDatasetKey] = useState(initialDataset);
  const ds = ANALYTICS_DATASET_REGISTRY.find((d) => d.datasetKey === datasetKey) ?? ANALYTICS_DATASET_REGISTRY[0]!;
  const [dimensions, setDimensions] = useState<string[]>(
    ds.fields.filter((f) => f.role === "DIMENSION").slice(0, 2).map((f) => f.key),
  );
  const [measures, setMeasures] = useState<string[]>(
    ds.fields.filter((f) => f.role === "MEASURE").slice(0, 2).map((f) => f.key),
  );
  const [datePreset, setDatePreset] = useState<AnalyticsDatePreset>("current_month");
  const [filters, setFilters] = useState<AnalyticsFilterClause[]>([]);
  const [visualizationType, setVisualizationType] = useState<ReportVisualizationType>("BAR_CHART");
  const [calculatedFields, setCalculatedFields] = useState<Array<{ key: string; label: string; expression: Record<string, unknown> }>>([]);
  const [previewRows, setPreviewRows] = useState<Array<Record<string, unknown>>>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleDatasetChange = (nextKey: string) => {
    setDatasetKey(nextKey);
    const nextDs = ANALYTICS_DATASET_REGISTRY.find((d) => d.datasetKey === nextKey);
    if (nextDs) {
      setDimensions(nextDs.fields.filter((f) => f.role === "DIMENSION").slice(0, 2).map((f) => f.key));
      setMeasures(nextDs.fields.filter((f) => f.role === "MEASURE").slice(0, 2).map((f) => f.key));
      setFilters([]);
    }
  };

  const buildSpec = () => ({
    dataset: datasetKey,
    dimensions,
    measures,
    filters,
    datePreset,
    limit: 500,
    offset: 0,
  });

  const triggerPreview = async () => {
    setStatusMessage("Running validated server preview...");
    try {
      if (onRunPreview) {
        const res = await onRunPreview(buildSpec(), calculatedFields);
        setPreviewRows(res);
      } else {
        setPreviewRows([{ [dimensions[0] ?? "cohort"]: "Preview Cohort", [measures[0] ?? "count"]: 100 }]);
      }
      setStatusMessage("Query validated cleanly via parameterized planner.");
    } catch (err) {
      setStatusMessage((err as Error).message);
    }
  };

  const triggerSave = async () => {
    if (!onSaveReport) return;
    await onSaveReport({
      name: title,
      datasetKey,
      visualizationType,
      querySpec: buildSpec(),
      calculatedFields,
    });
    setStatusMessage("Saved custom report version cleanly.");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="text-xs text-muted-foreground">No-Code Visual Query & Report Studio (SQL-Free Parameterized Planner)</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={triggerPreview}>
            <Play className="mr-1.5 size-3.5" /> Run Preview
          </Button>
          {onSaveReport ? (
            <Button size="sm" onClick={triggerSave}>
              <Save className="mr-1.5 size-3.5" /> Save Report Version
            </Button>
          ) : null}
        </div>
      </div>

      {statusMessage ? <InlineAlert variant="info">{statusMessage}</InlineAlert> : null}

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-3">
          <CardHeader className="pb-2"><CardTitle className="text-sm">1. Data & Fields</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <DatasetSelector value={datasetKey} onChange={handleDatasetChange} />
            <DimensionSelector datasetKey={datasetKey} selectedDimensions={dimensions} onChange={setDimensions} />
            <MetricSelector datasetKey={datasetKey} selectedMeasures={measures} onChange={setMeasures} />
            <DateRangeFilter preset={datePreset} onPresetChange={setDatePreset} />
            <AnalyticsFilterBuilder datasetKey={datasetKey} filters={filters} onChange={setFilters} />
            <CalculatedFieldEditor
              datasetKey={datasetKey}
              onAddCalculatedField={(cf) => setCalculatedFields([...calculatedFields, cf])}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="pb-2"><CardTitle className="text-sm">2. Live Visualization Preview</CardTitle></CardHeader>
          <CardContent>
            <ReportPreview
              title={title}
              visualizationType={visualizationType}
              rows={previewRows}
              dimensions={dimensions}
              measures={[...measures, ...calculatedFields.map((c) => c.key)]}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader className="pb-2"><CardTitle className="text-sm">3. Presentation & Pivot</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <ChartConfigurationPanel
              visualizationType={visualizationType}
              onVisualizationChange={setVisualizationType}
              title={title}
              onTitleChange={setTitle}
            />
            {dimensions.length >= 2 && measures.length >= 1 ? (
              <PivotTableBuilder
                datasetKey={datasetKey}
                rowDimension={dimensions[0]!}
                columnDimension={dimensions[1]!}
                valueMeasure={measures[0]!}
                onChange={() => {}}
              />
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function ReportTemplateGallery({
  onInstallTemplate,
  templates = BUILT_IN_REPORT_TEMPLATES,
}: {
  onInstallTemplate?: (template: BuiltInReportTemplateDefinition) => void;
  templates?: readonly BuiltInReportTemplateDefinition[];
}) {
  const [selectedCat, setSelectedCat] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const categories: ReportTemplateCategory[] = [
    "STUDENT_ADMISSION", "ATTENDANCE_LEAVE", "FEES_ACCOUNTING", "HR_PAYROLL",
    "EXAMINATIONS", "LMS", "LIBRARY", "TRANSPORT", "HOSTEL", "INVENTORY_PROCUREMENT",
    "COMMUNICATION", "AUTOMATION", "ADMINISTRATION",
  ];

  const filtered = templates.filter((t) => {
    if (selectedCat !== "ALL" && t.category !== selectedCat) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return t.name.toLowerCase().includes(q) || t.templateCode.toLowerCase().includes(q) || t.datasetKey.includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          className="rounded border bg-background px-3 py-1.5 text-sm min-w-56"
          placeholder={`Search ${templates.length} templates...`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="rounded border bg-background px-2.5 py-1.5 text-sm"
          value={selectedCat}
          onChange={(e) => setSelectedCat(e.target.value)}
        >
          <option value="ALL">All 13 Domains ({templates.length})</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c.replace(/_/g, " ")}</option>
          ))}
        </select>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {filtered.slice(0, 60).map((tpl) => (
          <Card key={tpl.templateCode}>
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-sm">{tpl.name}</CardTitle>
                <Badge variant="outline">{tpl.templateCode}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <p className="text-muted-foreground">{tpl.description}</p>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] font-mono text-muted-foreground">{tpl.datasetKey}</span>
                {onInstallTemplate ? (
                  <Button size="sm" variant="outline" onClick={() => onInstallTemplate(tpl)}>
                    Use Template
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function ExportFormatSelector({
  format,
  onChange,
  onTriggerExport,
}: {
  format: "PDF" | "XLSX" | "CSV";
  onChange: (fmt: "PDF" | "XLSX" | "CSV") => void;
  onTriggerExport?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <select
        aria-label="Export file format"
        className="rounded border bg-background px-2 py-1.5"
        value={format}
        onChange={(e) => onChange(e.target.value as "PDF" | "XLSX" | "CSV")}
      >
        <option value="PDF">Branded A4 PDF (.pdf)</option>
        <option value="XLSX">Formula-Safe Excel (.xlsx)</option>
        <option value="CSV">UTF-8 Spreadsheet (.csv)</option>
      </select>
      {onTriggerExport ? (
        <Button size="sm" onClick={onTriggerExport}>
          <FileSpreadsheet className="mr-1.5 size-3.5" /> Generate Export
        </Button>
      ) : null}
    </div>
  );
}

export function ReportSharingDialog({
  reportId,
  onShare,
}: {
  reportId: string;
  onShare: (payload: { shareScope: string; canExport: boolean }) => void;
}) {
  const [scope, setScope] = useState("ROLE");
  const [canExport, setCanExport] = useState(false);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs flex items-center gap-1.5"><Share2 className="size-3.5" /> Tenant-Scoped Report Sharing</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-2 text-xs">
        <select className="rounded border bg-background px-2 py-1" value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="PRIVATE">Private</option>
          <option value="ROLE">Authorized Roles</option>
          <option value="BRANCH">Current Branch</option>
          <option value="SCHOOL">School-Wide</option>
        </select>
        <label className="inline-flex items-center gap-1">
          <input type="checkbox" checked={canExport} onChange={(e) => setCanExport(e.target.checked)} />
          Allow Authorized Export
        </label>
        <Button size="sm" variant="outline" onClick={() => onShare({ shareScope: scope, canExport })}>
          Share ({reportId.slice(0, 6)})
        </Button>
      </CardContent>
    </Card>
  );
}

export function ReportScheduleDialog({
  onSchedule,
}: {
  onSchedule: (payload: { frequency: "DAILY" | "WEEKLY" | "MONTHLY"; format: "PDF" | "XLSX" | "CSV" }) => void;
}) {
  const [frequency, setFrequency] = useState<"DAILY" | "WEEKLY" | "MONTHLY">("WEEKLY");
  const [format, setFormat] = useState<"PDF" | "XLSX" | "CSV">("PDF");
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs flex items-center gap-1.5"><CalendarClock className="size-3.5" /> Schedule Automated Delivery</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-2 text-xs">
        <select className="rounded border bg-background px-2 py-1" value={frequency} onChange={(e) => setFrequency(e.target.value as typeof frequency)}>
          <option value="DAILY">Daily</option>
          <option value="WEEKLY">Weekly</option>
          <option value="MONTHLY">Monthly</option>
        </select>
        <select className="rounded border bg-background px-2 py-1" value={format} onChange={(e) => setFormat(e.target.value as typeof format)}>
          <option value="PDF">PDF</option>
          <option value="XLSX">XLSX</option>
          <option value="CSV">CSV</option>
        </select>
        <Button size="sm" onClick={() => onSchedule({ frequency, format })}>Create Schedule</Button>
      </CardContent>
    </Card>
  );
}

export function ExportCenter({
  exportsList,
}: {
  exportsList: Array<{ id: string; fileName: string; format: string; status: string; byteSize: number; rowCount: number; createdAt: string }>;
}) {
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">Permission-Checked Private Export Vault</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-xs">
        {exportsList.length === 0 ? (
          <p className="text-muted-foreground py-4 text-center">No exported report files yet.</p>
        ) : (
          exportsList.map((exp) => (
            <div key={exp.id} className="flex items-center justify-between gap-2 rounded border px-3 py-2">
              <div>
                <div className="font-medium">{exp.fileName}</div>
                <div className="text-[11px] text-muted-foreground">
                  {exp.format} · {exp.rowCount} rows · {(exp.byteSize / 1024).toFixed(1)} KB · {exp.status}
                </div>
              </div>
              <a
                href={`/api/v1/school/reports/exports/${exp.id}/download`}
                className="inline-flex items-center gap-1 rounded border px-2.5 py-1 hover:bg-muted font-medium"
              >
                <Download className="size-3.5" /> Download
              </a>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function ReportExecutionHistory({
  executions,
}: {
  executions: Array<{ id: string; status: string; freshnessMode: string; rowCount: number; durationMs: number; executedAt: string; report?: { name: string } }>;
}) {
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">Report Execution Ledger</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-xs">
        {executions.length === 0 ? (
          <p className="text-muted-foreground py-4 text-center">No report executions recorded yet.</p>
        ) : (
          executions.map((ex) => (
            <div key={ex.id} className="flex items-center justify-between rounded border px-3 py-2">
              <div>
                <div className="font-medium">{ex.report?.name ?? ex.id.slice(0, 8)}</div>
                <div className="text-[11px] text-muted-foreground">{new Date(ex.executedAt).toLocaleString()}</div>
              </div>
              <div className="flex items-center gap-2">
                <span>{ex.rowCount} rows · {ex.durationMs}ms</span>
                <Badge variant={ex.status === "COMPLETED" ? "default" : "destructive"}>{ex.status}</Badge>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
