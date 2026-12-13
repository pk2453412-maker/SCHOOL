"use client";

import Link from "next/link";
import { CreditCard } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import type { MetricResult } from "@/server/dashboard/dashboard.service";
import { MetricUnavailableState } from "./MetricUnavailableState";

export function SubscriptionOverview({ metric }: { metric: MetricResult }) {
  if (metric.status !== "AVAILABLE") {
    return (
      <MetricUnavailableState
        title="Subscription & renewal status"
        reason={metric.reason}
        isPlanned={false}
        isError={metric.status === "ERROR"}
      />
    );
  }

  const meta = (metric.meta ?? {}) as {
    planKey?: string;
    status?: string;
    billingCycle?: string;
    renewsAt?: string | null;
  };

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <CreditCard className="size-4 text-primary" aria-hidden="true" />
          Subscription & renewal status
        </CardTitle>
        <Badge variant={meta.status === "ACTIVE" ? "default" : meta.status === "SUSPENDED" ? "destructive" : "secondary"}>
          {meta.status ?? "UNKNOWN"}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        <p className="text-lg font-semibold text-foreground">{metric.displayValue}</p>
        <p className="text-muted-foreground">{metric.subtitle}</p>
        <div className="flex items-center justify-between border-t border-border pt-2">
          <span className="text-muted-foreground">
            {meta.renewsAt ? `Period ends ${meta.renewsAt.slice(0, 10)}` : "Platform SaaS plan"}
          </span>
          <Link href="/portal/billing" className="font-medium text-primary hover:underline">
            Billing & invoices →
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
