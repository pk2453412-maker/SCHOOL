"use client";

import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, Progress } from "@arclivo/ui";
import type { MetricResult } from "@/server/dashboard/dashboard.service";
import { MetricUnavailableState } from "./MetricUnavailableState";

export function SchoolSetupChecklist({ metric }: { metric: MetricResult }) {
  if (metric.status !== "AVAILABLE") {
    return (
      <MetricUnavailableState
        title="School setup progress"
        reason={metric.reason}
        isPlanned={false}
        isError={metric.status === "ERROR"}
      />
    );
  }

  const steps = (metric.items ?? []) as Array<{
    key: string;
    label: string;
    done: boolean;
    href: string;
    optional?: boolean;
  }>;

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <div>
          <CardTitle className="text-sm font-medium">School setup progress</CardTitle>
          <p className="text-xs text-muted-foreground">{metric.subtitle}</p>
        </div>
        <Link href="/portal/setup" className="text-xs font-medium text-primary hover:underline">
          Open full guide →
        </Link>
      </CardHeader>
      <CardContent className="space-y-3">
        <Progress value={metric.value} aria-label="Onboarding setup progress" />
        <div className="grid gap-1.5 sm:grid-cols-2">
          {steps.map((step) => (
            <Link
              key={step.key}
              href={step.href}
              className="flex items-center gap-2 rounded-md border border-border/70 px-2.5 py-1.5 text-xs transition hover:bg-muted"
            >
              {step.done ? (
                <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <Circle className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              )}
              <span className="truncate font-medium text-foreground">{step.label}</span>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
