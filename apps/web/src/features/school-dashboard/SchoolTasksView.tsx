"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState } from "@arclivo/ui";
import type { PendingActionItem } from "@/server/school/school-erp.service";

export function SchoolTasksView({
  items,
  plannedWorkflows,
}: {
  items: PendingActionItem[];
  plannedWorkflows: Array<{ key: string; label: string; phase: string }>;
}) {
  return (
    <div className="space-y-6">
      {items.length === 0 ? (
        <EmptyState
          title="No pending administrative actions"
          description="You have no outstanding authorized admission reviews, CMS/publication approvals, support replies, or billing actions."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((task) => (
            <Card key={task.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={task.priority === "HIGH" ? "destructive" : "secondary"}>
                      {task.category.replace(/_/g, " ")}
                    </Badge>
                    {task.createdAt && (
                      <span className="text-xs text-muted-foreground">
                        {task.createdAt.slice(0, 10)}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-foreground">{task.title}</p>
                  <p className="text-xs text-muted-foreground">{task.description}</p>
                </div>
                <Link href={task.actionHref}>
                  <Button type="button" size="sm" variant="outline" className="gap-1.5">
                    {task.actionLabel}
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card className="border-dashed">
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Registered future operational action sources (Phase 18–23)
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {plannedWorkflows.map((wf) => (
            <Badge key={wf.key} variant="outline" className="text-xs text-muted-foreground">
              {wf.label} ({wf.phase})
            </Badge>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
