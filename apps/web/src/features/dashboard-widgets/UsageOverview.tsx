"use client";

import Link from "next/link";
import { HardDrive } from "lucide-react";
import { BarChartWidget, Card, CardContent, CardHeader, CardTitle, Progress } from "@arclivo/ui";
import type { MetricResult } from "@/server/dashboard/dashboard.service";
import { MetricUnavailableState } from "./MetricUnavailableState";

export function UsageOverview({ metric }: { metric: MetricResult }) {
  if (metric.status !== "AVAILABLE") {
    return (
      <MetricUnavailableState
        title="VPS storage usage"
        reason={metric.reason}
        isPlanned={false}
        isError={metric.status === "ERROR"}
      />
    );
  }

  const pct = Number((metric.meta as { percentUsed?: number } | undefined)?.percentUsed ?? metric.value ?? 0);
  const chartData = (metric.chartData ?? []).map((row) => ({
    name: String(row.name ?? "Category"),
    mb: Number(row.mb ?? 0),
  }));

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <HardDrive className="size-4 text-primary" aria-hidden="true" />
          VPS storage usage
        </CardTitle>
        <span className="text-xs font-semibold tabular-nums">{metric.displayValue}</span>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div className="space-y-1">
          <Progress value={pct} aria-label="Storage quota consumed percentage" />
          <div className="flex justify-between text-muted-foreground">
            <span>{metric.subtitle}</span>
            <Link href="/portal/billing" className="font-medium text-primary hover:underline">
              Quota details
            </Link>
          </div>
        </div>
        {chartData.length > 0 && (
          <BarChartWidget
            data={chartData}
            xKey="name"
            series={[{ key: "mb", label: "MB used" }]}
            height={145}
            label="Storage usage by asset category in megabytes"
          />
        )}
      </CardContent>
    </Card>
  );
}
