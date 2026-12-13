"use client";

import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import type { MetricResult } from "@/server/dashboard/dashboard.service";
import { MetricUnavailableState } from "./MetricUnavailableState";

export function SupportOverview({ metric }: { metric: MetricResult }) {
  if (metric.status !== "AVAILABLE") {
    return (
      <MetricUnavailableState
        title="Open support tickets"
        reason={metric.reason}
        isPlanned={false}
        isError={metric.status === "ERROR"}
      />
    );
  }

  const items = (metric.items ?? []) as Array<{
    id: string;
    ticketNumber: string;
    subject: string;
    status: string;
    lastActivityAt: string;
  }>;

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <LifeBuoy className="size-4 text-primary" aria-hidden="true" />
          Open support tickets ({metric.value})
        </CardTitle>
        <Link href="/portal/support/tickets/new" className="text-xs font-medium text-primary hover:underline">
          New ticket
        </Link>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        {items.length === 0 ? (
          <p className="py-4 text-center text-muted-foreground">No active support tickets right now.</p>
        ) : (
          <div className="divide-y divide-border">
            {items.map((t) => (
              <Link
                key={t.id}
                href={`/portal/support/tickets/${t.id}`}
                className="flex items-center justify-between gap-2 py-2 hover:text-primary"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">
                    {t.ticketNumber} · {t.subject}
                  </p>
                </div>
                <Badge variant="outline" className="shrink-0 text-[10px]">
                  {t.status.replace(/_/g, " ")}
                </Badge>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
