"use client";

import { AlertTriangle, Users } from "lucide-react";
import { Card, CardContent, Progress } from "@arclivo/ui";
import type { StudentCapacitySnapshot } from "@arclivo/students";

export function StudentCapacityIndicator({ capacity }: { capacity: StudentCapacitySnapshot }) {
  const pct =
    capacity.limit && capacity.limit > 0
      ? Math.min(100, Math.round(((capacity.activeCount + capacity.reservedCount) / capacity.limit) * 100))
      : 0;

  return (
    <Card className="border-border bg-card">
      <CardContent className="flex flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Users className="size-4 text-primary" aria-hidden="true" />
            Subscription student capacity
          </span>
          <span className="text-xs font-semibold tabular-nums text-foreground">
            {capacity.limit !== null ? `${capacity.activeCount} / ${capacity.limit}` : `${capacity.activeCount} active`}
          </span>
        </div>
        {capacity.limit !== null ? (
          <>
            <Progress value={pct} />
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Counted statuses: {capacity.countedStatuses.join(", ")}</span>
              <span>{capacity.availableCount ?? 0} remaining</span>
            </div>
            {capacity.isAtLimit ? (
              <div className="flex items-center gap-1.5 rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                Active student limit reached. Existing students stay accessible; upgrade plan before adding more.
              </div>
            ) : null}
          </>
        ) : (
          <p className="text-[11px] text-muted-foreground">
            Counted statuses: {capacity.countedStatuses.join(", ")} (no fixed plan seat cap active).
          </p>
        )}
      </CardContent>
    </Card>
  );
}
