"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import {
  attendanceBreakdown,
  attendanceLegend,
  attendanceMonthLabel,
  attendancePercent,
  attendanceStatus,
  attendanceWeekdays,
  correctionStatuses,
  shiftAttendanceMonth,
  type StudentAttendanceResponse,
  type StudentCalendarDay,
  type StudentCorrectionStatus,
} from "@arclivo/portal-core";
import { formatShortDate } from "../student-portal-config";
import {
  StatusIndicator,
  StudentEmptyState,
  StudentErrorState,
  StudentPageHeader,
  StudentSection,
  StudentSkeleton,
  StudentTabs,
  useStudentT,
} from "../StudentPrimitives";

const endpoint = "/api/v1/school/self-service/student/attendance";
const tones = {
  success: "bg-accent text-accent-foreground",
  error: "bg-destructive/10 text-destructive",
  warning: "bg-[var(--warning)]/15 text-foreground",
  info: "bg-[var(--info)]/10 text-[var(--info)]",
  neutral: "bg-muted/70 text-muted-foreground",
};
const navClass =
  "grid size-10 place-items-center rounded-lg border border-border hover:bg-muted disabled:opacity-35";
type HistoryTab = "recent" | "corrections" | "leaves";

export function StudentAttendanceView() {
  const { t, locale } = useStudentT();
  const [sessions, setSessions] = useState<StudentAttendanceResponse["availableSessions"]>([]);
  const [session, setSession] = useState("");
  const [month, setMonth] = useState("");
  const [attempt, retry] = useState(0);
  const [error, setError] = useState(false);
  const [data, setData] = useState<StudentAttendanceResponse>();
  const [selected, setSelected] = useState("");
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState(false);
  const [tab, setTab] = useState<HistoryTab>("recent");
  useEffect(() => {
    const abort = new AbortController();
    const qs = new URLSearchParams();
    if (session) qs.set("academicSessionId", session);
    if (month) qs.set("yearMonth", month);
    void portalApi
      .get<StudentAttendanceResponse>(endpoint + (qs.size ? "?" + qs : ""), {
        signal: abort.signal,
      })
      .then((response) => {
        if (abort.signal.aborted) return;
        if (session && response.academicSessionId !== session) throw new Error("Session mismatch");
        setSessions(response.availableSessions);
        setData(response);
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      });
    return () => abort.abort();
  }, [session, month, attempt]);

  function changeView(nextSession: string, nextMonth: string) {
    setData(undefined);
    setError(false);
    setMonth(nextMonth);
    setSession(nextSession);
    setSelected("");
    setEditing(false);
    setNotice(false);
    if (nextSession !== session) setTab("recent");
    retry((n) => n + 1);
  }

  const days = data?.monthly.calendarDays ?? [];
  const active =
    days.find((day) => day.date === selected) ??
    days.find((day) => day.date === data?.todayDate) ??
    days.filter((day) => day.recordId).at(-1) ??
    days[0];
  const activeStatus = active && attendanceStatus(active.status, active.isLate);
  const overall = data?.overall;
  return (
    <div className="space-y-4">
      <StudentPageHeader
        title={t("Attendance")}
        action={
          sessions.length > 0 && (
            <label className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
              {t("Academic session")}
              <select
                className="border-input bg-card text-foreground min-h-10 max-w-full rounded-lg border px-3 text-sm font-medium"
                value={session || data?.academicSessionId || ""}
                onChange={(e) => changeView(e.currentTarget.value, "")}
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )
        }
      />
      {notice && (
        <div
          role="status"
          className="bg-accent text-accent-foreground flex items-center gap-2 rounded-lg p-3 text-sm"
        >
          <CheckCircle2 className="size-4" />
          {t("Attendance correction submitted for approval.")}
        </div>
      )}
      {error ? (
        <StudentErrorState
          message={t("Could not load attendance.")}
          onRetry={() => {
            setError(false);
            retry((n) => n + 1);
          }}
        />
      ) : !data || !overall ? (
        <StudentSkeleton rows={6} />
      ) : !data.academicSessionId ? (
        <StudentEmptyState
          title={t("No attendance recorded yet")}
          description={t("No academic session available.")}
        />
      ) : (
        <>
          {data.isArchivedSession && (
            <p className="bg-accent text-accent-foreground rounded-lg p-3 text-sm">
              {t("Archived Session (Read-only)")}
            </p>
          )}
          <section
            aria-label={t("Overall attendance")}
            className="bg-card flex flex-col overflow-hidden rounded-xl border md:flex-row"
          >
            <div className="flex items-center justify-between gap-2 bg-[#064d3b] px-5 py-4 text-white md:min-w-56 md:flex-col md:items-start md:gap-1">
              <div>
                <p className="text-sm font-medium text-[#b6edcf]">{t("Overall attendance")}</p>
                <p className="text-3xl font-semibold tracking-tight tabular-nums">
                  {attendancePercent(overall.percentage)}
                </p>
              </div>
              <div className="text-xs text-[#d2f3e2]">
                {overall.recordedDays}{" "}
                {t(overall.recordedDays === 1 ? "recorded day" : "recorded days")}
              </div>
            </div>
            <dl className="grid flex-1 grid-cols-3 gap-x-3 gap-y-4 px-4 py-4 xl:grid-cols-6 xl:items-center xl:px-6">
              {attendanceBreakdown(overall).map(([label, value]) => (
                <div key={label} className="flex flex-col justify-between gap-1">
                  <dt className="text-muted-foreground text-xs leading-4">{t(label)}</dt>
                  <dd className="text-xl font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(320px,1fr)]">
            <section
              data-slot="surface"
              className="min-w-0 space-y-4 p-3 sm:p-5"
              aria-label={t("Attendance Calendar")}
            >
              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  aria-label={t("Previous month")}
                  className={navClass}
                  disabled={data.yearMonth <= data.firstMonth}
                  onClick={() => changeView(session, shiftAttendanceMonth(data.yearMonth, -1))}
                >
                  <ChevronLeft className="size-4" />
                </button>
                <div className="text-center" aria-live="polite">
                  <h2 className="text-lg font-semibold">
                    {attendanceMonthLabel(data.yearMonth, locale)}
                  </h2>
                  <p className="text-muted-foreground text-xs">
                    {t("Monthly attendance")} ·{" "}
                    <strong className="text-primary">
                      {attendancePercent(data.monthly.percentage)}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={t("Next month")}
                  className={navClass}
                  disabled={data.yearMonth >= data.lastMonth}
                  onClick={() => changeView(session, shiftAttendanceMonth(data.yearMonth, 1))}
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {attendanceWeekdays(locale).map((day) => (
                  <div
                    key={day}
                    className="text-muted-foreground pb-1 text-center text-xs font-medium"
                  >
                    {day}
                  </div>
                ))}
                {Array.from({ length: days[0]?.weekday ?? 0 }, (_, i) => (
                  <div key={i} aria-hidden />
                ))}
                {days.map((day) => {
                  const info = attendanceStatus(day.status, day.isLate);
                  return (
                    <button
                      key={day.date}
                      type="button"
                      aria-pressed={day.date === active?.date}
                      aria-current={day.date === data.todayDate ? "date" : undefined}
                      aria-label={[day.date, t(info.label), day.holidayTitle]
                        .filter(Boolean)
                        .join(", ")}
                      onClick={() => setSelected(day.date)}
                      className={
                        "hover:ring-primary aria-pressed:ring-primary flex min-h-11 flex-col items-center justify-center rounded-lg text-xs hover:ring-1 focus-visible:outline-2 aria-pressed:ring-2 sm:min-h-13 " +
                        tones[info.tone]
                      }
                    >
                      <span className="font-semibold tabular-nums">
                        {Number(day.date.slice(-2))}
                      </span>
                      <span className="h-3 text-[10px] leading-3">{info.code}</span>
                    </button>
                  );
                })}
              </div>
              {active && activeStatus && (
                <div className="bg-background flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                  <div className="min-w-0 space-y-1 wrap-anywhere">
                    <div className="flex flex-wrap items-center gap-2 font-semibold">
                      <CalendarDays className="text-primary size-4" aria-hidden />
                      {formatShortDate(active.date, locale)}
                      {active.date === data.todayDate ? " · " + t("Today") : ""}
                      <span className={"rounded-md px-2 py-1 text-xs " + tones[activeStatus.tone]}>
                        {t(activeStatus.label)}
                      </span>
                    </div>
                    {active.holidayTitle && <p>{active.holidayTitle}</p>}
                    {active.isLate && active.lateMinutes > 0 && (
                      <p>
                        {active.lateMinutes} {t("minutes late")}
                      </p>
                    )}
                    {active.remarks && (
                      <p className="text-muted-foreground text-xs">{active.remarks}</p>
                    )}
                    {active.correctionPending && (
                      <p className="text-xs font-medium">{t("Correction pending")}</p>
                    )}
                  </div>
                  {active.canRequestCorrection &&
                    !active.correctionPending &&
                    !data.isArchivedSession && (
                      <Button onClick={() => setEditing(true)}>{t("Request Correction")}</Button>
                    )}
                </div>
              )}
              <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-2 text-xs">
                {attendanceLegend(days).map((i) => (
                  <li key={i.label} className="flex items-center gap-1.5">
                    <span
                      className={
                        "inline-grid size-6 place-items-center rounded-md text-[11px] font-semibold " +
                        tones[i.tone]
                      }
                    >
                      {i.code}
                    </span>
                    {t(i.label)}
                  </li>
                ))}
              </ul>
              <p className="text-muted-foreground border-t pt-3 text-xs leading-5">
                {data.policyName} · {t("Unmarked days do not count as absences.")}
              </p>
            </section>
            <section data-slot="surface" className="min-w-0 p-3 sm:p-4">
              <StudentTabs<HistoryTab>
                label={t("Attendance History")}
                value={tab}
                onChange={setTab}
                items={[
                  { value: "recent", label: t("Recent") },
                  { value: "corrections", label: t("Corrections") },
                  { value: "leaves", label: t("Leave") },
                ]}
              />
              <div className="pt-3">
                {tab === "recent" ? (
                  data.recent.length ? (
                    <ul className="divide-y">
                      {data.recent.slice(0, 10).map((row) => {
                        const info = attendanceStatus(row.status, row.isLate);
                        return (
                          <li
                            key={row.id}
                            className="flex items-center justify-between gap-2 py-3 text-sm"
                          >
                            <div className="min-w-0">
                              <time className="font-medium" dateTime={row.date}>
                                {formatShortDate(row.date, locale)}
                              </time>
                              {row.remarks && (
                                <p className="text-muted-foreground text-xs wrap-anywhere">
                                  {row.remarks}
                                </p>
                              )}
                            </div>
                            <span
                              className={
                                "shrink-0 rounded-md px-2 py-1 text-xs font-medium " +
                                tones[info.tone]
                              }
                            >
                              {t(info.label)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <StudentEmptyState
                      title={t("No attendance recorded yet")}
                      description={t("Your school has not marked attendance yet.")}
                    />
                  )
                ) : (
                  <RequestList data={data} kind={tab} />
                )}
              </div>
            </section>
          </div>
          {editing && active && data.academicSessionId && (
            <Correction
              day={active}
              session={data.academicSessionId}
              onCancel={() => setEditing(false)}
              onSuccess={() => {
                setNotice(true);
                setEditing(false);
                setTab("corrections");
                setData(undefined);
                retry((n) => n + 1);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

function RequestList({
  data,
  kind,
}: {
  data: StudentAttendanceResponse;
  kind: "leaves" | "corrections";
}) {
  const { t, locale } = useStudentT();
  const rows =
    kind === "leaves"
      ? data.leaves.map((l) => ({
          ...l,
          title: l.leaveTypeName,
          detail: [...new Set([l.startDate, l.endDate])]
            .map((d) => formatShortDate(d, locale))
            .join(" – "),
          reviewNotes: null,
        }))
      : data.corrections.map((c) => ({
          ...c,
          title: formatShortDate(c.attendanceDate, locale),
          detail:
            t(attendanceStatus(c.previousStatus).label) +
            " → " +
            t(attendanceStatus(c.requestedStatus).label),
        }));
  if (!rows.length)
    return <p className="text-muted-foreground py-6 text-center text-sm">{t("No requests yet")}</p>;
  return (
    <ul className="divide-y">
      {rows.map((r) => (
        <li key={r.id} className="space-y-1 py-3 text-sm wrap-anywhere">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong>{r.title}</strong>
            <StatusIndicator
              label={t(r.status)}
              tone={
                r.status === "APPROVED" ? "success" : r.status === "REJECTED" ? "error" : "neutral"
              }
            />
          </div>
          <p>{r.detail}</p>
          <p className="text-muted-foreground text-xs">{r.reason}</p>
          {r.reviewNotes && <p>{r.reviewNotes}</p>}
        </li>
      ))}
    </ul>
  );
}

function Correction({
  day,
  session,
  onCancel,
  onSuccess,
}: {
  day: StudentCalendarDay;
  session: string;
  onCancel: () => void;
  onSuccess: () => void;
}) {
  const { t } = useStudentT();
  const options = correctionStatuses.filter(
    (s) => s !== (day.isLate && day.status === "PRESENT" ? "LATE" : day.status),
  );
  const [status, setStatus] = useState<StudentCorrectionStatus>(options[0]!);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || reason.trim().length < 5) return;
    setBusy(true);
    setMessage("");
    try {
      await portalApi.post(endpoint + "/correction", {
        academicSessionId: session,
        attendanceDate: day.date,
        requestedStatus: status,
        reason: reason.trim(),
      });
      onSuccess();
    } catch (cause) {
      setMessage(
        cause instanceof Error ? cause.message : t("Could not submit correction request."),
      );
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onCancel();
      }}
    >
      <DialogContent className="student-theme max-w-md">
        <DialogHeader>
          <DialogTitle>{t("Request Attendance Correction")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4 text-sm">
          <p>
            {day.date} · {t(attendanceStatus(day.status, day.isLate).label)}
          </p>
          <label className="grid gap-1.5">
            {t("Requested status")}
            <select
              className="bg-card min-h-11 rounded-lg border px-3"
              disabled={busy}
              value={status}
              onChange={(e) => setStatus(e.currentTarget.value as StudentCorrectionStatus)}
            >
              {options.map((st) => (
                <option key={st} value={st}>
                  {t(attendanceStatus(st).label)}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5">
            {t("Reason (5–500 characters)")}
            <textarea
              disabled={busy}
              required
              minLength={5}
              maxLength={500}
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.currentTarget.value)}
              className="bg-card rounded-lg border p-3"
            />
          </label>
          {message && (
            <p role="alert" className="text-destructive">
              {message}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button disabled={busy} type="button" variant="outline" onClick={onCancel}>
              {t("Cancel")}
            </Button>
            <Button disabled={busy || reason.trim().length < 5} type="submit">
              {t("Submit Request")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
