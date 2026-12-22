"use client";

import { useCallback, useEffect, useState } from "react";
import { TeacherClassroomsPanel } from "@/features/self-service/TeacherClassroomsPanel";
import { teacherWebApi, type TeacherAttendanceHistoryResponse } from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherPageHeader,
  TeacherStatusIndicator,
  useTeacherT,
} from "../TeacherPrimitives";

export function TeacherAttendanceView() {
  const { t } = useTeacherT();
  const [tab, setTab] = useState<"mark" | "history">("mark");
  const [history, setHistory] = useState<TeacherAttendanceHistoryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await teacherWebApi.attendanceHistory(signal);
      setHistory(payload);
    } catch (cause) {
      if (!signal?.aborted) {
        setError(cause instanceof Error ? cause.message : t("Unable to load data"));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (tab !== "history") return;
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void loadHistory(controller.signal);
    });
    return () => controller.abort();
  }, [tab, loadHistory]);

  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("Student Attendance")}
        subtitle={t("Track daily attendance sessions and correction requests")}
        action={
          <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => setTab("mark")}
              className={`min-h-8 rounded px-3 text-xs font-medium transition-colors ${
                tab === "mark" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("Mark Attendance")}
            </button>
            <button
              type="button"
              onClick={() => setTab("history")}
              className={`min-h-8 rounded px-3 text-xs font-medium transition-colors ${
                tab === "history" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("History")}
            </button>
          </div>
        }
      />

      {tab === "mark" ? (
        <TeacherClassroomsPanel />
      ) : loading && !history ? (
        <TeacherLoadingState rows={4} />
      ) : error && !history ? (
        <TeacherErrorState message={error} onRetry={() => void loadHistory()} />
      ) : history ? (
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-foreground">Recent Sessions</h2>
            {history.sessions.length === 0 ? (
              <TeacherEmptyState title="No attendance sessions recorded yet" />
            ) : (
              <div
                data-slot="surface"
                className="overflow-x-auto rounded-[10px] border border-border bg-card"
              >
                <table className="w-full min-w-[540px] text-left text-sm">
                  <thead className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Class</th>
                      <th className="px-4 py-2.5">Marked</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {history.sessions.map((s) => (
                      <tr key={s.id} className="hover:bg-muted/30">
                        <td className="tabular-nums px-4 py-2.5 text-xs text-foreground">
                          {s.attendanceDate}
                        </td>
                        <td className="px-4 py-2.5 text-sm font-medium text-foreground">
                          {s.className}
                          {s.sectionName ? ` · ${s.sectionName}` : ""}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 text-xs text-muted-foreground">
                          {s.markedCount}/{s.totalEligible}
                        </td>
                        <td className="px-4 py-2.5">
                          <TeacherStatusIndicator
                            label={s.submissionState.replace(/_/g, " ")}
                            tone={s.submissionState === "FINALIZED" || s.submissionState === "SUBMITTED" ? "success" : "warning"}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {history.corrections.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-foreground">Correction Requests</h2>
              <div
                data-slot="surface"
                className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card"
              >
                {history.corrections.map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium text-foreground">
                        {c.attendanceDate} · {c.previousStatus} → {c.requestedStatus}
                      </p>
                      <p className="text-xs text-muted-foreground">{c.reason}</p>
                    </div>
                    <TeacherStatusIndicator
                      label={c.status}
                      tone={c.status === "APPROVED" ? "success" : c.status === "REJECTED" ? "error" : "warning"}
                    />
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
