"use client";

import { Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";

export function StudentTimeline({
  statusHistory,
  enrollmentHistory,
  auditLogs,
}: {
  statusHistory: Array<{ id: string; from_status: string | null; to_status: string; effective_date: string; reason: string; created_at: string }>;
  enrollmentHistory: Array<{ id: string; action: string; from_class: string | null; to_class: string | null; to_section: string | null; note: string | null; created_at: string }>;
  auditLogs: Array<{ id: string; action: string; entity_type: string; created_at: string }>;
}) {
  const events = [
    ...statusHistory.map((h) => ({
      id: `st-${h.id}`,
      title: `Lifecycle -> ${h.to_status}`,
      detail: `${h.reason} (effective ${String(h.effective_date).slice(0, 10)})`,
      at: String(h.created_at),
    })),
    ...enrollmentHistory.map((e) => ({
      id: `enr-${e.id}`,
      title: `Enrollment: ${e.action}`,
      detail: `${e.to_class ?? ""}${e.to_section ? ` (${e.to_section})` : ""} — ${e.note ?? ""}`,
      at: String(e.created_at),
    })),
    ...auditLogs.map((a) => ({
      id: `aud-${a.id}`,
      title: a.action.replace(/_/g, " "),
      detail: a.entity_type,
      at: String(a.created_at),
    })),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Student Lifecycle & Activity History</CardTitle>
      </CardHeader>
      <CardContent>
        {events.length === 0 ? (
          <p className="text-xs text-muted-foreground">No historical events recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {events.map((ev) => (
              <div key={ev.id} className="flex items-start gap-2.5 border-b border-border pb-2.5 last:border-0 text-xs">
                <Clock className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <div className="flex-1">
                  <p className="font-medium text-foreground">{ev.title}</p>
                  <p className="text-muted-foreground">{ev.detail}</p>
                </div>
                <span className="shrink-0 tabular-nums text-[11px] text-muted-foreground">{ev.at.slice(0, 10)}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
