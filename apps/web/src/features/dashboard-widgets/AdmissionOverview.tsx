"use client";

import Link from "next/link";
import { DonutChartWidget } from "@arclivo/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import type { MetricResult } from "@/server/dashboard/dashboard.service";
import { MetricUnavailableState } from "./MetricUnavailableState";

export function AdmissionOverview({ metric }: { metric: MetricResult }) {
  if (metric.status !== "AVAILABLE") {
    return (
      <MetricUnavailableState
        title="Application status breakdown"
        reason={metric.reason}
        isPlanned={false}
        isError={metric.status === "ERROR"}
      />
    );
  }

  const data = (metric.chartData ?? []).map((row) => ({
    name: String(row.name ?? "Stage"),
    value: Number(row.value ?? 0),
  }));

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <div>
          <CardTitle className="text-sm font-medium">Application status breakdown</CardTitle>
          <p className="text-xs text-muted-foreground">{metric.subtitle}</p>
        </div>
        <Link href="/portal/admissions" className="text-xs font-medium text-primary hover:underline">
          Review queue
        </Link>
      </CardHeader>
      <CardContent>
        <DonutChartWidget
          data={data}
          label="Admission application status breakdown"
          height={210}
        />
      </CardContent>
    </Card>
  );
}
