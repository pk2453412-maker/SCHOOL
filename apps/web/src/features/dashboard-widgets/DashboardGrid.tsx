"use client";

import { EmptyState } from "@arclivo/ui";
import type { RenderedDashboardWidget } from "@/server/dashboard/dashboard.service";
import { DashboardWidget } from "./DashboardWidget";

export function DashboardGrid({
  widgets,
  dateLabel,
}: {
  widgets: RenderedDashboardWidget[];
  dateLabel: string;
}) {
  const visibleWidgets = widgets.filter((w) => w.visible);
  if (visibleWidgets.length === 0) {
    return (
      <EmptyState
        title="No dashboard widgets enabled"
        description="Use Customize Dashboard to enable permitted overview cards or reset to your role default layout."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {visibleWidgets.map((widget) => (
        <DashboardWidget key={widget.widgetKey} widget={widget} dateLabel={dateLabel} />
      ))}
    </div>
  );
}
