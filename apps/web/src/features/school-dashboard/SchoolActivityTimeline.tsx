"use client";

import { Badge, Card, CardContent, EmptyState } from "@arclivo/ui";
import type { SafeActivityItem } from "@/server/school/school-erp.service";

export function SchoolActivityTimeline({
  items,
  total,
}: {
  items: SafeActivityItem[];
  total: number;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        title="No activity recorded yet"
        description="Authorized operational and governance events for your current scope will appear here."
      />
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">Showing {items.length} of {total} authorized events</p>
      <div className="divide-y divide-border rounded-lg border border-border bg-card">
        {items.map((item) => (
          <Card key={item.id} className="border-0 bg-transparent shadow-none">
            <CardContent className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="font-medium text-foreground">{item.summary}</p>
                <p className="text-muted-foreground">
                  Actor: {item.actorName}
                  {item.branchName ? ` · Branch: ${item.branchName}` : ""} · Entity: {item.entityType}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-[10px]">
                  {item.action}
                </Badge>
                <span className="tabular-nums text-muted-foreground">
                  {item.createdAt.slice(0, 16).replace("T", " ")}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
