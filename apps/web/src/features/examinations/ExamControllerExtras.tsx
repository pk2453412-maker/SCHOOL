"use client";

import { useCallback, useEffect, useState } from "react";
import { createIdempotencyKey } from "@arclivo/api-client";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";

interface ControllerRecord {
  id: string;
  kind: string;
  title: string;
  status: string;
  priority: string;
  confidential: boolean;
  version: number;
  payload: Record<string, unknown>;
}

interface ControllerWorkspace {
  activeExamId: string | null;
  overview: {
    registeredStudents: number;
    eligibleStudents: number;
    examinationRooms: number;
    assignedInvigilators: number;
    pendingMarksSubmissions: number;
    unverifiedMarksSubmissions: number;
    paperCounts: { submitted: number; approved: number; returned: number };
  };
  seatingCapacity: { totalAvailableSeats: number; shortage: number; sufficient: boolean };
  publicationReadiness: { ready: boolean; blockingReasons: string[] };
  alerts: Array<{ id: string; severity: string; title: string; detail: string }>;
  records: ControllerRecord[];
}

export function ExamControllerExtras() {
  const [data, setData] = useState<ControllerWorkspace | null>(null);
  const [kindFilter, setKindFilter] = useState<string>("QUESTION_PAPER");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/school/examinations/controller", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { data?: ControllerWorkspace };
      if (json.data) setData(json.data);
    } catch {
      // Ignore transient network failure
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/school/examinations/controller", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<{ data?: ControllerWorkspace }>) : null))
      .then((json) => {
        if (active && json?.data) setData(json.data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  async function submitRecord() {
    if (!title.trim()) return;
    setBusy(true);
    setStatusMessage("");
    try {
      const res = await fetch("/api/v1/school/examinations/controller", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operation: "CREATE_RECORD",
          record: {
            examinationId: data?.activeExamId ?? null,
            kind: kindFilter,
            title: title.trim(),
            description: description.trim() || "Logged via Examination Controller Workspace",
            priority: kindFilter === "EXAM_INCIDENT" ? "HIGH" : "NORMAL",
            confidential: kindFilter === "QUESTION_PAPER" || kindFilter === "EXAM_INCIDENT",
            data: {},
            idempotencyKey: createIdempotencyKey("webexam"),
          },
        }),
      });
      if (res.ok) {
        setTitle("");
        setDescription("");
        setStatusMessage("Controller record saved.");
        await refresh();
      } else {
        setStatusMessage("Unable to save record.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function transitionRecord(record: ControllerRecord, action: "APPROVE" | "RETURN" | "RESOLVE") {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/school/examinations/controller", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operation: "TRANSITION_RECORD",
          transition: {
            id: record.id,
            expectedVersion: record.version,
            action,
            remarks: `${action} completed in Controller Portal`,
            idempotencyKey: createIdempotencyKey("webtr"),
          },
        }),
      });
      if (res.ok) {
        setStatusMessage(`Updated ${record.title} (${action}).`);
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  const visibleRecords = (data?.records ?? []).filter((r) => !kindFilter || r.kind === kindFilter);

  return (
    <Card className="border-border pb-[env(safe-area-inset-bottom)]">
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base">Controller Workspace — Papers, Incidents &amp; Answer Bundles</CardTitle>
          <p className="text-xs text-muted-foreground">
            Synchronized across Web, Android APK &amp; iPhone PWA · Safe capacity gap &amp; confidential controls
          </p>
        </div>
        {data ? (
          <Badge variant={data.publicationReadiness.ready ? "default" : "secondary"}>
            {data.publicationReadiness.ready ? "Ready for Result Release" : "Release Verification Pending"}
          </Badge>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        {data?.alerts.length ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {data.alerts.map((al) => (
              <div key={al.id} className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
                <div className="font-semibold text-foreground">{al.title}</div>
                <div className="text-muted-foreground">{al.detail}</div>
              </div>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {[
            ["QUESTION_PAPER", "Question Papers"],
            ["BLUEPRINT", "Blueprints"],
            ["ANSWER_SHEET_BUNDLE", "Answer Bundles"],
            ["EXAM_INCIDENT", "Exam Incidents"],
            ["EXAM_NOTICE", "Notices"],
          ].map(([k, label]) => (
            <Button
              key={k}
              size="sm"
              className="min-h-[44px] px-3"
              variant={kindFilter === k ? "default" : "outline"}
              onClick={() => setKindFilter(k)}
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <input
            aria-label="Controller entry title"
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
            placeholder="Title (e.g. Set A Paper / Bundle 1)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            aria-label="Controller entry description"
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
            placeholder="Notes / Instructions"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <Button className="min-h-[44px]" disabled={busy} onClick={() => void submitRecord()}>
            Save Controller Entry
          </Button>
        </div>

        {statusMessage ? <p className="text-xs text-emerald-600 dark:text-emerald-400">{statusMessage}</p> : null}

        <div className="space-y-2">
          {visibleRecords.length === 0 ? (
            <p className="text-xs text-muted-foreground">No records for selected category.</p>
          ) : (
            visibleRecords.map((rec) => (
              <div key={rec.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3">
                <div>
                  <div className="text-sm font-medium text-foreground">{rec.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {rec.kind.replace(/_/g, " ")} · Status: {rec.status}
                  </div>
                </div>
                <div className="flex gap-2">
                  {["SUBMITTED", "UNDER_REVIEW"].includes(rec.status) ? (
                    <>
                      <Button size="sm" className="min-h-[44px] px-3" variant="outline" onClick={() => void transitionRecord(rec, rec.kind === "EXAM_INCIDENT" ? "RESOLVE" : "APPROVE")}>
                        {rec.kind === "EXAM_INCIDENT" ? "Resolve" : "Approve"}
                      </Button>
                      <Button size="sm" className="min-h-[44px] px-3" variant="outline" onClick={() => void transitionRecord(rec, "RETURN")}>
                        Return
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
