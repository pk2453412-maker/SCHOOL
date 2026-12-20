"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import { formatShortDate } from "../student-portal-config";
import {
  StatusIndicator,
  StudentEmptyState,
  StudentErrorState,
  StudentMetric,
  StudentPageHeader,
  StudentSection,
  StudentSkeleton,
  useStudentT,
} from "../StudentPrimitives";

interface AttendanceCalendarDay {
  date: string;
  weekday: number;
  status: string;
  isLate: boolean;
  lateMinutes: number;
  remarks?: string | null;
  holidayTitle: string | null;
  canRequestCorrection?: boolean;
}

interface SessionOption {
  id: string;
  name: string;
  isCurrent: boolean;
  isArchived: boolean;
}

interface AttendanceWorkspacePayload {
  academicSessionId: string | null;
  isArchivedSession?: boolean;
  yearMonth: string;
  todayDate: string;
  todayStatus: string;
  policyName: string;
  overall: {
    percentage: number | null;
    recordedDays: number;
    presentDays: number;
    absentDays: number;
    leaveDays: number;
    lateDays: number;
    halfDays: number;
    unmarkedDays: number;
  };
  monthly: {
    percentage: number | null;
    calendarDays: AttendanceCalendarDay[];
  };
  recent: Array<{ id: string; date: string; status: string; isLate: boolean; remarks?: string | null }>;
  corrections?: Array<{
    id: string;
    attendanceDate: string;
    previousStatus: string;
    requestedStatus: string;
    reason: string;
    status: string;
    reviewNotes: string | null;
  }>;
}

function getCurrentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function shiftMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const d = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

function formatMonthTitle(yearMonth: string, locale: string): string {
  const d = new Date(`${yearMonth}-15T12:00:00Z`);
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
}

const DAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function dayStatusCode(status: string, isLate: boolean): { code: string; className: string; label: string } {
  if (isLate && status === "PRESENT") {
    return { code: "L", className: "bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/30", label: "Late" };
  }
  switch (status) {
    case "PRESENT":
      return { code: "P", className: "bg-[var(--success)]/12 text-[var(--success)] border-[var(--success)]/30", label: "Present" };
    case "ABSENT":
      return { code: "A", className: "bg-[var(--destructive)]/12 text-[var(--destructive)] border-[var(--destructive)]/30", label: "Absent" };
    case "EXCUSED_LEAVE":
      return { code: "LV", className: "bg-[var(--accent)] text-[var(--accent-foreground)] border-primary/25", label: "Approved leave" };
    case "LATE":
      return { code: "L", className: "bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/30", label: "Late" };
    case "HALF_DAY":
      return { code: "H", className: "bg-[var(--warning)]/12 text-[var(--warning)] border-[var(--warning)]/25", label: "Half day" };
    case "HOLIDAY":
      return { code: "HL", className: "bg-muted text-muted-foreground border-border", label: "Holiday" };
    case "WEEKEND":
      return { code: "—", className: "bg-transparent text-muted-foreground/60 border-transparent", label: "Weekend" };
    default:
      return { code: "·", className: "bg-background text-muted-foreground border-border/60", label: "Not marked" };
  }
}

export function StudentAttendanceView() {
  const { t, locale } = useStudentT();
  const [yearMonth, setYearMonth] = useState(getCurrentMonth);
  const [sessionId, setSessionId] = useState<string>("");
  const [sessions, setSessions] = useState<SessionOption[]>([]);
  const [data, setData] = useState<AttendanceWorkspacePayload | null>(null);
  const [selectedDay, setSelectedDay] = useState<AttendanceCalendarDay | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [corrOpen, setCorrOpen] = useState(false);
  const [corrStatus, setCorrStatus] = useState<"PRESENT" | "LATE" | "HALF_DAY" | "EXCUSED_LEAVE">("PRESENT");
  const [corrReason, setCorrReason] = useState("");
  const [corrBusy, setCorrBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() =>
      portalApi
        .get<{ profile?: { availableSessions?: SessionOption[] } }>(
          "/api/v1/school/self-service/student/profile",
          { signal: controller.signal },
        )
        .then((res) => {
          if (!controller.signal.aborted && Array.isArray(res.profile?.availableSessions)) {
            setSessions(res.profile.availableSessions);
          }
        })
        .catch(() => undefined),
    );
    return () => controller.abort();
  }, []);

  const load = useCallback(async (ym: string, sid: string, signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ yearMonth: ym });
      if (sid) qs.set("academicSessionId", sid);
      const payload = await portalApi.get<AttendanceWorkspacePayload>(
        `/api/v1/school/self-service/student/attendance?${qs.toString()}`,
        { signal },
      );
      setData(payload);
      setSelectedDay(null);
    } catch (cause) {
      if (signal?.aborted) return;
      setError(cause instanceof Error ? cause.message : "Could not load attendance.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(yearMonth, sessionId, controller.signal);
    });
    return () => controller.abort();
  }, [yearMonth, sessionId, load]);

  const handleSubmitCorrection = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedDay || corrReason.trim().length < 5) return;
    setCorrBusy(true);
    setError(null);
    setNotice(null);
    try {
      await portalApi.post("/api/v1/school/self-service/student/attendance/correction", {
        attendanceDate: selectedDay.date,
        requestedStatus: corrStatus,
        reason: corrReason.trim(),
      });
      setCorrOpen(false);
      setCorrReason("");
      setNotice(`Attendance correction request submitted for ${selectedDay.date}.`);
      await load(yearMonth, sessionId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not submit correction request.");
    } finally {
      setCorrBusy(false);
    }
  };

  const calendarDays = data?.monthly.calendarDays ?? [];
  const leadingBlanks = calendarDays[0]?.weekday ?? 0;
  const totalDist = data
    ? data.overall.presentDays + data.overall.absentDays + data.overall.leaveDays + data.overall.halfDays
    : 0;

  return (
    <div className="space-y-5">
      <StudentPageHeader
        title={t("Attendance")}
        subtitle="Track daily attendance records, monthly calendar, trends, and approved leave."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {sessions.length > 1 ? (
              <select
                aria-label="Select academic session"
                value={sessionId}
                onChange={(e) => setSessionId(e.currentTarget.value)}
                className="h-9 rounded-md border border-input bg-card px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <option value="">Current session</option>
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.isArchived ? " (Read-only)" : ""}
                  </option>
                ))}
              </select>
            ) : null}
            <button
              type="button"
              onClick={() => setYearMonth((m) => shiftMonth(m, -1))}
              aria-label="Previous month"
              className="inline-flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <span className="min-w-32 text-center text-sm font-medium text-foreground">
              {formatMonthTitle(yearMonth, locale)}
            </span>
            <button
              type="button"
              onClick={() => setYearMonth((m) => shiftMonth(m, 1))}
              aria-label="Next month"
              className="inline-flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        }
      />

      {notice ? (
        <div role="status" className="flex items-center gap-2 rounded-md border border-[var(--success)]/30 bg-[var(--success)]/10 px-3.5 py-2.5 text-sm text-foreground">
          <CheckCircle2 className="size-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      {data?.isArchivedSession ? (
        <div className="rounded-md border border-border bg-[var(--warning)]/10 px-3.5 py-2 text-xs font-medium text-foreground">
          Viewing historical academic session attendance (read-only).
        </div>
      ) : null}

      <section aria-label="Attendance summary metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StudentMetric
          label="Overall percentage"
          value={
            data?.overall.percentage == null ? "—" : `${data.overall.percentage.toFixed(1)}%`
          }
          meta={`${data?.overall.recordedDays ?? 0} recorded days`}
          tone={
            data?.overall.percentage == null
              ? "default"
              : data.overall.percentage >= 85
                ? "success"
                : data.overall.percentage >= 75
                  ? "warning"
                  : "error"
          }
          loading={loading}
          error={Boolean(error)}
          onRetry={() => void load(yearMonth, sessionId)}
        />
        <StudentMetric
          label={t("Present days")}
          value={data?.overall.presentDays ?? null}
          meta="Session total"
          tone="success"
          loading={loading}
          error={Boolean(error)}
        />
        <StudentMetric
          label={t("Absent days")}
          value={data?.overall.absentDays ?? null}
          meta={`${data?.overall.unmarkedDays ?? 0} unmarked (excluded)`}
          tone={data && data.overall.absentDays > 0 ? "error" : "default"}
          loading={loading}
          error={Boolean(error)}
        />
        <StudentMetric
          label={t("Approved leave")}
          value={data?.overall.leaveDays ?? null}
          meta={`${data?.overall.lateDays ?? 0} late arrivals`}
          loading={loading}
          error={Boolean(error)}
        />
      </section>

      {!loading && !error && totalDist > 0 ? (
        <StudentSection
          title="Session distribution"
          meta={`Based on ${totalDist} marked days (${data?.overall.unmarkedDays ?? 0} unmarked days are never counted as absent)`}
        >
          <div className="space-y-2.5">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div
                style={{ width: `${(data!.overall.presentDays / totalDist) * 100}%`, backgroundColor: "var(--success)" }}
              />
              <div
                style={{ width: `${(data!.overall.leaveDays / totalDist) * 100}%`, backgroundColor: "var(--primary)" }}
              />
              <div
                style={{ width: `${(data!.overall.halfDays / totalDist) * 100}%`, backgroundColor: "var(--warning)" }}
              />
              <div
                style={{ width: `${(data!.overall.absentDays / totalDist) * 100}%`, backgroundColor: "var(--destructive)" }}
              />
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
              <span>Present: <strong className="tabular-nums text-foreground">{data!.overall.presentDays}</strong></span>
              <span>Approved leave: <strong className="tabular-nums text-foreground">{data!.overall.leaveDays}</strong></span>
              <span>Half day: <strong className="tabular-nums text-foreground">{data!.overall.halfDays}</strong></span>
              <span>Absent: <strong className="tabular-nums text-foreground">{data!.overall.absentDays}</strong></span>
            </div>
          </div>
        </StudentSection>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <StudentSection
            title={formatMonthTitle(yearMonth, locale)}
            meta={
              data?.monthly.percentage != null
                ? `Monthly rate: ${data.monthly.percentage.toFixed(1)}% · Click a date for details`
                : "Monthly calendar"
            }
          >
            {loading ? (
              <StudentSkeleton rows={5} />
            ) : error ? (
              <StudentErrorState message={error} onRetry={() => void load(yearMonth, sessionId)} />
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted-foreground">
                  {DAY_HEADERS.map((d) => (
                    <div key={d} className="py-1">
                      {d}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: leadingBlanks }).map((_, i) => (
                    <div key={`blank-${i}`} aria-hidden="true" />
                  ))}
                  {calendarDays.map((day) => {
                    const info = dayStatusCode(day.status, day.isLate);
                    const dayNum = Number(day.date.slice(8, 10));
                    const isSelected = selectedDay?.date === day.date;
                    return (
                      <button
                        key={day.date}
                        type="button"
                        onClick={() => setSelectedDay(day)}
                        title={`${day.date}: ${day.holidayTitle ?? info.label}`}
                        aria-label={`${day.date}, ${day.holidayTitle ?? info.label}`}
                        aria-pressed={isSelected}
                        className={`flex min-h-12 flex-col items-center justify-center rounded-md border text-xs transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${info.className} ${
                          isSelected ? "ring-2 ring-primary" : ""
                        }`}
                      >
                        <span className="tabular-nums text-[11px] font-medium text-foreground">
                          {dayNum}
                        </span>
                        <span className="text-[10px] font-semibold">{info.code}</span>
                      </button>
                    );
                  })}
                </div>
                {selectedDay ? (
                  <div className="rounded-md border border-border bg-[var(--student-surface-subtle)] p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {formatShortDate(selectedDay.date, locale)} ({selectedDay.date})
                      </span>
                      <StatusIndicator
                        label={selectedDay.holidayTitle ?? dayStatusCode(selectedDay.status, selectedDay.isLate).label}
                        tone={
                          selectedDay.status === "PRESENT"
                            ? selectedDay.isLate ? "warning" : "success"
                            : selectedDay.status === "ABSENT"
                              ? "error"
                              : selectedDay.status === "EXCUSED_LEAVE"
                                ? "accent"
                                : "neutral"
                        }
                      />
                    </div>
                    {selectedDay.isLate && selectedDay.lateMinutes > 0 ? (
                      <p className="mt-1 text-muted-foreground">Late by {selectedDay.lateMinutes} minutes</p>
                    ) : null}
                    {selectedDay.remarks ? (
                      <p className="mt-1 text-muted-foreground">{selectedDay.remarks}</p>
                    ) : null}
                    {selectedDay.canRequestCorrection && !data?.isArchivedSession ? (
                      <div className="mt-2.5">
                        <Button size="sm" variant="outline" onClick={() => setCorrOpen(true)}>
                          Request correction
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
                <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border pt-3 text-[11px] text-muted-foreground">
                  <span><strong className="text-[var(--success)]">P</strong> Present</span>
                  <span><strong className="text-[var(--destructive)]">A</strong> Absent</span>
                  <span><strong className="text-[var(--warning)]">L</strong> Late</span>
                  <span><strong className="text-primary">LV</strong> Leave</span>
                  <span><strong>HL</strong> Holiday</span>
                  <span><strong>·</strong> Not marked</span>
                </div>
              </div>
            )}
          </StudentSection>
        </div>

        <div className="min-w-0 lg:col-span-5">
          <StudentSection title="Recent history">
            {loading ? (
              <StudentSkeleton rows={5} />
            ) : error ? (
              <StudentErrorState message={error} onRetry={() => void load(yearMonth, sessionId)} />
            ) : !data?.recent.length ? (
              <StudentEmptyState
                title="No attendance history yet"
                description="Daily records will appear here once marked."
              />
            ) : (
              <ol className="divide-y divide-border">
                {data.recent.slice(0, 12).map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm">
                    <div className="min-w-0">
                      <time dateTime={row.date} className="tabular-nums font-medium text-foreground">
                        {formatShortDate(row.date, locale)}
                      </time>
                      {row.remarks ? (
                        <p className="truncate text-xs text-muted-foreground">{row.remarks}</p>
                      ) : null}
                    </div>
                    <StatusIndicator
                      label={row.status.replaceAll("_", " ").toLowerCase() + (row.isLate ? " · late" : "")}
                      tone={
                        row.status === "PRESENT"
                          ? row.isLate
                            ? "warning"
                            : "success"
                          : row.status === "ABSENT"
                            ? "error"
                            : row.status === "EXCUSED_LEAVE"
                              ? "accent"
                              : "neutral"
                      }
                    />
                  </li>
                ))}
              </ol>
            )}
          </StudentSection>
        </div>
      </div>

      {data?.corrections && data.corrections.length > 0 ? (
        <StudentSection title="Attendance correction requests">
          <ul className="divide-y divide-border">
            {data.corrections.map((c) => (
              <li key={c.id} className="space-y-1 py-3 first:pt-0 last:pb-0 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">
                    {formatShortDate(c.attendanceDate, locale)} · {c.previousStatus.replaceAll("_", " ")} → {c.requestedStatus.replaceAll("_", " ")}
                  </span>
                  <StatusIndicator
                    label={c.status.replaceAll("_", " ").toLowerCase()}
                    tone={c.status === "APPROVED" ? "success" : c.status === "REJECTED" ? "error" : "warning"}
                  />
                </div>
                <p className="text-muted-foreground">{c.reason}</p>
                {c.reviewNotes ? <p className="text-foreground/90">School note: {c.reviewNotes}</p> : null}
              </li>
            ))}
          </ul>
        </StudentSection>
      ) : null}

      <Dialog open={corrOpen} onOpenChange={setCorrOpen}>
        <DialogContent className="student-theme max-w-md">
          <DialogHeader>
            <DialogTitle>Request Attendance Correction</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => void handleSubmitCorrection(e)} className="space-y-4 text-sm">
            <p className="text-xs text-muted-foreground">
              Date: <strong className="text-foreground">{selectedDay?.date}</strong> · Current:{" "}
              <strong className="text-foreground">{selectedDay?.status.replaceAll("_", " ")}</strong>
            </p>
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-foreground">Requested status</span>
              <select
                value={corrStatus}
                onChange={(e) => setCorrStatus(e.currentTarget.value as typeof corrStatus)}
                className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground"
              >
                <option value="PRESENT">Present</option>
                <option value="LATE">Late</option>
                <option value="HALF_DAY">Half day</option>
                <option value="EXCUSED_LEAVE">Excused leave</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-foreground">Reason (min 5 characters)</span>
              <textarea
                required
                minLength={5}
                maxLength={500}
                rows={3}
                value={corrReason}
                onChange={(e) => setCorrReason(e.currentTarget.value)}
                placeholder="Explain why this attendance record should be reviewed..."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setCorrOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={corrBusy}>
                {corrBusy ? "Submitting…" : "Submit request"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
