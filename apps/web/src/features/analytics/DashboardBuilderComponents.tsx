"use client";

import React, { useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import { BI_WIDGET_CATALOG } from "@arclivo/dashboards/widgets";
import { ROLE_DASHBOARD_PRESETS } from "@arclivo/dashboards/presets";
import type { DashboardBreakpoint } from "@arclivo/dashboards/layouts";
import { ArrowDown, ArrowUp, GripVertical, LayoutGrid, Plus, Save, Send } from "lucide-react";
import { ChartRenderer } from "./ChartRenderer";

export interface DashboardWidgetItem {
  id: string;
  widgetKey: string;
  title: string;
  visualizationType: string;
  datasetKey?: string | null;
  metricKey?: string | null;
  colSpan?: number;
  rows?: Array<Record<string, unknown>>;
}

export function DashboardWidget({
  widget,
  editMode,
  onMoveUp,
  onMoveDown,
  onResize,
}: {
  widget: DashboardWidgetItem;
  editMode?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onResize?: (delta: number) => void;
}) {
  const rows = widget.rows ?? [{ label: widget.title, value: 0 }];
  return (
    <div className={`col-span-12 ${widget.colSpan && widget.colSpan <= 4 ? "md:col-span-4" : widget.colSpan && widget.colSpan <= 6 ? "md:col-span-6" : "md:col-span-6"}`}>
      {editMode ? (
        <div className="mb-1 flex items-center justify-between rounded-t border border-b-0 bg-muted/40 px-2.5 py-1 text-[11px]">
          <span className="inline-flex items-center gap-1 font-medium"><GripVertical className="size-3" /> {widget.widgetKey}</span>
          <div className="flex items-center gap-1">
            {onMoveUp ? <button type="button" onClick={onMoveUp} aria-label="Move widget earlier" className="p-0.5 hover:text-primary"><ArrowUp className="size-3" /></button> : null}
            {onMoveDown ? <button type="button" onClick={onMoveDown} aria-label="Move widget later" className="p-0.5 hover:text-primary"><ArrowDown className="size-3" /></button> : null}
            {onResize ? <button type="button" onClick={() => onResize(widget.colSpan === 4 ? 2 : -2)} className="px-1 rounded border">{widget.colSpan ?? 6}/12</button> : null}
          </div>
        </div>
      ) : null}
      <ChartRenderer
        visualizationType={widget.visualizationType}
        title={widget.title}
        rows={rows}
        xKey="label"
        measures={["value"]}
      />
    </div>
  );
}

export function DashboardGrid({
  widgets,
  editMode,
  onReorder,
  onResizeWidget,
}: {
  widgets: DashboardWidgetItem[];
  editMode?: boolean;
  onReorder?: (next: DashboardWidgetItem[]) => void;
  onResizeWidget?: (widgetId: string, colSpan: number) => void;
}) {
  const move = (idx: number, dir: -1 | 1) => {
    if (!onReorder) return;
    const target = idx + dir;
    if (target < 0 || target >= widgets.length) return;
    const copy = [...widgets];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item!);
    onReorder(copy);
  };

  return (
    <div className="grid grid-cols-12 gap-4">
      {widgets.map((w, idx) => (
        <DashboardWidget
          key={w.id}
          widget={w}
          editMode={editMode}
          onMoveUp={idx > 0 ? () => move(idx, -1) : undefined}
          onMoveDown={idx < widgets.length - 1 ? () => move(idx, 1) : undefined}
          onResize={onResizeWidget ? (d) => onResizeWidget(w.id, Math.max(4, Math.min(12, (w.colSpan ?? 6) + d))) : undefined}
        />
      ))}
    </div>
  );
}

export function DashboardBuilder({
  initialName = "Executive Custom Dashboard",
  initialWidgets = [],
  onSaveDraft,
  onPublish,
}: {
  initialName?: string;
  initialWidgets?: DashboardWidgetItem[];
  onSaveDraft?: (name: string, widgets: DashboardWidgetItem[]) => Promise<void>;
  onPublish?: () => Promise<void>;
}) {
  const [name, setName] = useState(initialName);
  const [breakpoint, setBreakpoint] = useState<DashboardBreakpoint>("DESKTOP");
  const [widgets, setWidgets] = useState<DashboardWidgetItem[]>(
    initialWidgets.length > 0
      ? initialWidgets
      : BI_WIDGET_CATALOG.slice(0, 4).map((c, idx) => ({
          id: `w-${idx}`,
          widgetKey: c.widgetTypeKey,
          title: c.title,
          visualizationType: c.defaultVisualization,
          colSpan: c.defaultGrid.w,
        })),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3">
        <div className="flex items-center gap-2">
          <LayoutGrid className="size-4 text-primary" />
          <input
            className="rounded border bg-background px-2.5 py-1 text-sm font-semibold"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Badge variant="outline">{breakpoint}</Badge>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["DESKTOP", "TABLET", "MOBILE"] as DashboardBreakpoint[]).map((bp) => (
            <Button key={bp} size="sm" variant={breakpoint === bp ? "default" : "outline"} onClick={() => setBreakpoint(bp)}>
              {bp}
            </Button>
          ))}
          {onSaveDraft ? (
            <Button size="sm" variant="outline" onClick={() => onSaveDraft(name, widgets)}>
              <Save className="mr-1 size-3.5" /> Save Layout
            </Button>
          ) : null}
          {onPublish ? (
            <Button size="sm" onClick={onPublish}>
              <Send className="mr-1 size-3.5" /> Publish
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-3">
          <CardHeader className="pb-2"><CardTitle className="text-xs">Widget Library ({BI_WIDGET_CATALOG.length})</CardTitle></CardHeader>
          <CardContent className="space-y-1.5 text-xs max-h-96 overflow-y-auto">
            {BI_WIDGET_CATALOG.map((cat) => (
              <div key={cat.widgetTypeKey} className="flex items-center justify-between rounded border px-2 py-1.5">
                <span className="truncate">{cat.title}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setWidgets([
                      ...widgets,
                      {
                        id: `w-${Date.now()}-${widgets.length}`,
                        widgetKey: cat.widgetTypeKey,
                        title: cat.title,
                        visualizationType: cat.defaultVisualization,
                        colSpan: cat.defaultGrid.w,
                      },
                    ])
                  }
                >
                  <Plus className="size-3.5" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
        <div className="lg:col-span-9">
          <DashboardGrid
            widgets={widgets}
            editMode
            onReorder={setWidgets}
            onResizeWidget={(id, span) => setWidgets(widgets.map((w) => (w.id === id ? { ...w, colSpan: span } : w)))}
          />
        </div>
      </div>
    </div>
  );
}

export function AnalyticsDashboard({
  title,
  widgets,
  presets = ROLE_DASHBOARD_PRESETS,
  onInstallPreset,
}: {
  title: string;
  widgets: DashboardWidgetItem[];
  presets?: typeof ROLE_DASHBOARD_PRESETS;
  onInstallPreset?: (roleKey: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">{title}</h3>
        {onInstallPreset ? (
          <select
            aria-label="Install role preset"
            className="rounded border bg-background px-2.5 py-1 text-xs"
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) onInstallPreset(e.target.value);
            }}
          >
            <option value="" disabled>Install Role Dashboard Preset ({presets.length})...</option>
            {presets.map((p) => (
              <option key={p.presetKey} value={p.roleKey}>{p.roleKey}: {p.name}</option>
            ))}
          </select>
        ) : null}
      </div>
      <DashboardGrid widgets={widgets} />
    </div>
  );
}
