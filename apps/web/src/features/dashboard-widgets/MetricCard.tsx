"use client";

import { Badge, Card, CardContent } from "@arclivo/ui";
import type { MetricResult } from "@/server/dashboard/dashboard.service";
import { MetricUnavailableState } from "./MetricUnavailableState";

export function ErpMetricCard({
  title,
  description,
  isPlanned,
  supportsDateFilter,
  dateLabel,
  metric,
}: {
  title: string;
  description: string;
  isPlanned: boolean;
  supportsDateFilter: boolean;
  dateLabel?: string;
  metric: MetricResult;
}) {
  if (metric.status !== "AVAILABLE") {
    return (
      <MetricUnavailableState
        title={title}
        reason={metric.reason}
        isPlanned={isPlanned}
        isError={metric.status === "ERROR"}
        definition={metric.definition ?? description}
      />
    );
  }

  return (
    <Card className="h-full p-5" title={metric.definition}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{title}</p>
        {supportsDateFilter && metric.dateFilterApplied && dateLabel && (
          <Badge variant="outline" className="shrink-0 px-1.5 py-0 text-[10px]">
            {dateLabel}
          </Badge>
        )}
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
        {metric.displayValue ?? metric.value}
      </p>
      {metric.subtitle && (
        <p className="mt-1.5 text-xs text-muted-foreground">{metric.subtitle}</p>
      )}
      <CardContent className="sr-only">
        {metric.definition}
      </CardContent>
    </Card>
  );
}
