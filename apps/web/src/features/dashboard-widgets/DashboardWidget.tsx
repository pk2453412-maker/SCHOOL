"use client";

import type { RenderedDashboardWidget } from "@/server/dashboard/dashboard.service";
import { DashboardWidgetRenderer } from "./DashboardWidgetRegistry";

const SIZE_CLASSES: Record<RenderedDashboardWidget["size"], string> = {
  sm: "col-span-1",
  md: "col-span-1 sm:col-span-2 xl:col-span-2",
  lg: "col-span-1 sm:col-span-2 xl:col-span-3",
  full: "col-span-1 sm:col-span-2 xl:col-span-4",
};

export function DashboardWidget({
  widget,
  dateLabel,
}: {
  widget: RenderedDashboardWidget;
  dateLabel: string;
}) {
  if (!widget.visible) return null;
  return (
    <div className={SIZE_CLASSES[widget.size] ?? SIZE_CLASSES.md} data-widget-key={widget.widgetKey}>
      <DashboardWidgetRenderer widget={widget} dateLabel={dateLabel} />
    </div>
  );
}
