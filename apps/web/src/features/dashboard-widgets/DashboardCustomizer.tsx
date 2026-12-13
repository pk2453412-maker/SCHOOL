"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, RotateCcw, SlidersHorizontal, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  NativeSelect,
} from "@arclivo/ui";
import type { WidgetSize } from "./widget-registry";
import type { DashboardPayload } from "@/server/dashboard/dashboard.service";

interface DraftWidget {
  widgetKey: string;
  title: string;
  size: WidgetSize;
  supportedSizes: readonly WidgetSize[];
  visible: boolean;
  implementationStatus: "AVAILABLE" | "PLANNED";
}

export function DashboardCustomizer({
  payload,
  canCustomize,
  onSave,
}: {
  payload: DashboardPayload;
  canCustomize: boolean;
  onSave: (input: {
    presetKey: string;
    resetToDefault?: boolean;
    widgets?: Array<{ widgetKey: string; size: WidgetSize; order: number; visible: boolean }>;
  }) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [presetKey, setPresetKey] = useState<string>(payload.presetKey);
  const [draftWidgets, setDraftWidgets] = useState<DraftWidget[]>(() =>
    payload.widgets.map((w) => ({
      widgetKey: w.widgetKey,
      title: w.title,
      size: w.size,
      supportedSizes: w.supportedSizes,
      visible: w.visible,
      implementationStatus: w.implementationStatus,
    })),
  );

  const syncFromPayload = () => {
    setPresetKey(payload.presetKey);
    setDraftWidgets(
      payload.widgets.map((w) => ({
        widgetKey: w.widgetKey,
        title: w.title,
        size: w.size,
        supportedSizes: w.supportedSizes,
        visible: w.visible,
        implementationStatus: w.implementationStatus,
      })),
    );
  };

  if (!canCustomize) return null;

  const activeKeys = new Set(draftWidgets.map((w) => w.widgetKey));
  const addableWidgets = payload.availableCatalog.filter(
    (c) => !activeKeys.has(c.key) && c.implementationStatus === "AVAILABLE",
  );

  const moveWidget = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= draftWidgets.length) return;
    const copy = [...draftWidgets];
    const [removed] = copy.splice(index, 1);
    if (!removed) return;
    copy.splice(target, 0, removed);
    setDraftWidgets(copy);
  };

  const handleSave = async () => {
    setBusy(true);
    try {
      await onSave({
        presetKey,
        widgets: draftWidgets.map((w, idx) => ({
          widgetKey: w.widgetKey,
          size: w.size,
          order: idx + 1,
          visible: w.visible,
        })),
      });
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setBusy(true);
    try {
      await onSave({ presetKey: "AUTO", resetToDefault: true });
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) syncFromPayload();
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
          <SlidersHorizontal className="size-3.5" aria-hidden="true" />
          Customize dashboard
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Customize role dashboard</DialogTitle>
          <DialogDescription>
            Choose a permitted dashboard preset or reorder and resize your authorized widgets.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label htmlFor="dashboard-preset-select" className="font-medium text-foreground">
              Permitted dashboard preset
            </label>
            <NativeSelect
              id="dashboard-preset-select"
              value={presetKey}
              onChange={(e) => setPresetKey(e.currentTarget.value)}
            >
              {payload.availablePresets.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="space-y-2">
            <p className="font-medium text-foreground">Active widgets ({draftWidgets.length})</p>
            <div className="divide-y divide-border rounded-md border border-border">
              {draftWidgets.map((w, idx) => (
                <div key={w.widgetKey} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span className="truncate font-medium text-foreground">{w.title}</span>
                    {w.implementationStatus === "PLANNED" && (
                      <Badge variant="outline" className="text-[10px]">Planned</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <NativeSelect
                      aria-label={`Size for ${w.title}`}
                      value={w.size}
                      onChange={(e) => {
                        const nextSize = e.currentTarget.value as WidgetSize;
                        setDraftWidgets((prev) =>
                          prev.map((item) =>
                            item.widgetKey === w.widgetKey ? { ...item, size: nextSize } : item,
                          ),
                        );
                      }}
                      className="h-7 w-20 text-xs"
                    >
                      {w.supportedSizes.map((s) => (
                        <option key={s} value={s}>{s.toUpperCase()}</option>
                      ))}
                    </NativeSelect>
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Move ${w.title} up`}
                      onClick={() => moveWidget(idx, -1)}
                      className="rounded border border-border p-1 hover:bg-muted disabled:opacity-40"
                    >
                      <ArrowUp className="size-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draftWidgets.length - 1}
                      aria-label={`Move ${w.title} down`}
                      onClick={() => moveWidget(idx, 1)}
                      className="rounded border border-border p-1 hover:bg-muted disabled:opacity-40"
                    >
                      <ArrowDown className="size-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${w.title}`}
                      onClick={() =>
                        setDraftWidgets((prev) => prev.filter((item) => item.widgetKey !== w.widgetKey))
                      }
                      className="rounded border border-border p-1 text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {addableWidgets.length > 0 && (
            <div className="space-y-2">
              <p className="font-medium text-foreground">Add authorized widgets</p>
              <div className="flex flex-wrap gap-1.5">
                {addableWidgets.map((catalog) => (
                  <Button
                    key={catalog.key}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 text-xs"
                    onClick={() =>
                      setDraftWidgets((prev) => [
                        ...prev,
                        {
                          widgetKey: catalog.key,
                          title: catalog.title,
                          size: catalog.defaultSize,
                          supportedSizes: catalog.supportedSizes,
                          visible: true,
                          implementationStatus: catalog.implementationStatus,
                        },
                      ])
                    }
                  >
                    <Plus className="size-3" aria-hidden="true" />
                    {catalog.title}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-wrap justify-between gap-2 pt-2">
          <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={handleReset}>
            <RotateCcw className="mr-1.5 size-3.5" aria-hidden="true" />
            Restore role default
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="button" size="sm" disabled={busy} onClick={handleSave}>
              {busy ? "Saving..." : "Save layout"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
