"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { useParentContext } from "../ParentContextProvider";
import { formatParentDate } from "../parent-portal-config";
import {
  ParentEmptyState,
  ParentErrorState,
  ParentMetric,
  ParentPageHeader,
  ParentSection,
  ParentSkeleton,
  ParentStatusIndicator,
  useParentT,
} from "../ParentPrimitives";

type AttendanceDay = {
  date: string;
  status: string;
  isLate: boolean;
  lateMinutes: number | null;
  remarks: string | null;
};

type Holiday = {
  title: string;
  startDate: string;
  endDate: string;
  isWorkingOverride: boolean;
};

type AttendanceDetailPayload = {
  studentId: string;
  studentName: string;
  month: string;
  todayDate: string;
  todayStatus: string;
  todayRemarks: string | null;
  todayIsLate: boolean;
  overallPercentage: number | null;
  monthSummary: {
    present: number;
    absent: number;
    leave: number;
    late: number;
    unmarked: number;
    percentage: number | null;
  };
  days: AttendanceDay[];
  holidays: Holiday[];
};

function currentMonthIso(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function shiftMonth(monthIso: string, delta: number): string {
  const [y, m] = monthIso.split("-").map(Number);
  const d = new Date(Date.UTC(y || 2026, (m || 1) - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function statusMeta(status: string): { label: string; tone: "success" | "error" | "warning" | "neutral"; cellClass: string } {
  switch (status) {
    case "PRESENT":
      return { label: "Present", tone: "success", cellClass: "bg-[var(--success)]/12 text-[var(--success)] border-[var(--success)]/30" };
    case "ABSENT":
      return { label: "Absent", tone: "error", cellClass: "bg-[var(--destructive)]/12 text-[var(--destructive)] border-[var(--destructive)]/30" };
    case "LATE":
      return { label: "Late", tone: "warning", cellClass: "bg-[var(--warning)]/12 text-[var(--warning)] border-[var(--warning)]/30" };
    case "HALF_DAY":
      return { label: "Half day", tone: "warning", cellClass: "bg-[var(--warning)]/12 text-[var(--warning)] border-[var(--warning)]/30" };
    case "APPROVED_LEAVE":
      return { label: "Approved leave", tone: "warning", cellClass: "bg-accent text-accent-foreground border-primary/25" };
    default:
      return { label: "Not marked", tone: "neutral", cellClass: "bg-card text-muted-foreground border-border" };
  }
}

export function ParentAttendanceView() {
  const { t, locale } = useParentT();
  const { activeChild } = useParentContext();
  const [month, setMonth] = useState(currentMonthIso);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [data, setData] = useState<AttendanceDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const retry = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    if (!activeChild || !activeChild.permissions.attendance) {
      void Promise.resolve().then(() => {
        if (signal.aborted) return;
        setData(null);
        setLoading(false);
        setError(false);
      });
      return () => controller.abort();
    }

    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setLoading(true);
      setError(false);
      setSelectedDate(null);

      const params = new URLSearchParams({ studentId: activeChild.id, month });
      portalApi
        .get<AttendanceDetailPayload>(`/api/v1/school/self-service/parent/attendance/detail?${params.toString()}`, { signal })
        .then((payload) => {
          if (!signal.aborted) {
            setData(payload);
            setLoading(false);
          }
        })
        .catch(() => {
          if (!signal.aborted) {
            setData(null);
            setError(true);
            setLoading(false);
          }
        });
    });

    return () => controller.abort();
  }, [activeChild, month, reloadTick]);

  const calendarCells = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const first = new Date(Date.UTC(y || 2026, (m || 1) - 1, 1));
    const startPad = first.getUTCDay();
    const daysCount = new Date(Date.UTC(y || 2026, m || 1, 0)).getUTCDate();
    const dayMap = new Map((data?.days ?? []).map((d) => [d.date, d]));
    const holidays = data?.holidays ?? [];

    const cells: Array<{
      iso: string | null;
      day: number | null;
      record: AttendanceDay | null;
      holiday: Holiday | null;
    }> = [];

    for (let i = 0; i < startPad; i += 1) {
      cells.push({ iso: null, day: null, record: null, holiday: null });
    }
    for (let d = 1; d <= daysCount; d += 1) {
      const iso = `${month}-${String(d).padStart(2, "0")}`;
      const record = dayMap.get(iso) ?? null;
      const holiday = holidays.find((h) => !h.isWorkingOverride && iso >= h.startDate && iso <= h.endDate) ?? null;
      cells.push({ iso, day: d, record, holiday });
    }
    return cells;
  }, [data?.days, data?.holidays, month]);

  const inspectedCell = useMemo(
    () => (selectedDate ? calendarCells.find((c) => c.iso === selectedDate) ?? null : null),
    [calendarCells, selectedDate],
  );

  const monthTitle = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    return new Intl.DateTimeFormat(locale, {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(y || 2026, (m || 1) - 1, 1)));
  }, [locale, month]);
  const todayStatus = data ? statusMeta(data.todayStatus) : null;

  if (!activeChild || !activeChild.permissions.attendance) {
    return (
      <div className="space-y-5">
        <ParentPageHeader title={t("Attendance")} />
        <ParentSection title="Attendance access unavailable">
          <ParentEmptyState
            title="Attendance access is not enabled for this child"
            description="Ask the school office to verify attendance permissions on your guardian relationship."
          />
        </ParentSection>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ParentPageHeader
        title={t("Attendance")}
        subtitle={`${activeChild.name}${activeChild.academicSessionName ? ` · ${activeChild.academicSessionName}` : ""}`}
        action={
          <Link
            href="/portal/parent/leave"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            <CalendarPlus className="size-3.5 text-primary" aria-hidden="true" />
            Request leave
          </Link>
        }
      />

      {/* Summary metrics */}
      <section aria-label="Attendance summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <ParentMetric
          label="Session Attendance"
          value={
            data?.overallPercentage !== null && data?.overallPercentage !== undefined
              ? `${data.overallPercentage.toFixed(1)}%`
              : loading || error
                ? null
                : "Not recorded"
          }
          meta="Authoritative school calculation"
          tone={
            data?.overallPercentage !== null && data?.overallPercentage !== undefined
              ? data.overallPercentage < 75
                ? "warning"
                : "success"
              : "default"
          }
          loading={loading}
          error={error}
          onRetry={retry}
        />
        <ParentMetric
          label={monthTitle}
          value={
            data?.monthSummary.percentage !== null && data?.monthSummary.percentage !== undefined
              ? `${data.monthSummary.percentage.toFixed(1)}%`
              : loading || error
                ? null
                : "Not recorded"
          }
          meta={data ? `${data.monthSummary.present} present · ${data.monthSummary.absent} absent` : "Monthly summary"}
          loading={loading}
          error={error}
          onRetry={retry}
        />
        <ParentMetric
          label="Today's Status"
          value={todayStatus?.label ?? null}
          meta={data?.todayDate ? formatParentDate(data.todayDate, locale) : undefined}
          tone={todayStatus?.tone === "neutral" ? "default" : todayStatus?.tone ?? "default"}
          loading={loading}
          error={error}
          onRetry={retry}
        />
        <ParentMetric
          label="Leave & Late"
          value={data ? `${data.monthSummary.leave} / ${data.monthSummary.late}` : null}
          meta="Approved leave / Late arrivals"
          loading={loading}
          error={error}
          onRetry={retry}
        />
      </section>

      {/* Month stepper + calendar */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setMonth((m) => shiftMonth(m, -1))}
          aria-label="Previous month"
          className="inline-flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <span className="min-w-36 text-center text-sm font-semibold text-foreground">{monthTitle}</span>
        <button
          type="button"
          onClick={() => setMonth((m) => shiftMonth(m, 1))}
          aria-label="Next month"
          className="inline-flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted"
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setMonth(currentMonthIso())}
          className="ml-1 inline-flex min-h-9 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
        >
          Current month
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <ParentSection title="Monthly Calendar" meta="Holidays and unmarked days are not counted as absences">
            {loading ? (
              <ParentSkeleton rows={5} />
            ) : error ? (
              <ParentErrorState message="Could not load attendance calendar." onRetry={retry} />
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-muted-foreground">
                  {["S", "M", "T", "W", "T", "F", "S"].map((w, i) => (
                    <div key={`${w}-${i}`}>{w}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {calendarCells.map((cell, idx) => {
                    if (!cell.iso || cell.day === null) {
                      return <div key={`pad-${idx}`} className="h-10" />;
                    }
                    const style = cell.record
                      ? statusMeta(cell.record.status).cellClass
                      : cell.holiday
                        ? "bg-muted/60 text-muted-foreground border-border border-dashed"
                        : "bg-card text-muted-foreground border-border";
                    const selected = selectedDate === cell.iso;
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        onClick={() => setSelectedDate(cell.iso)}
                        aria-label={`${formatParentDate(cell.iso, locale)}: ${
                          cell.record
                            ? statusMeta(cell.record.status).label
                            : cell.holiday
                              ? cell.holiday.title
                              : "Not marked"
                        }`}
                        className={`tabular-nums flex h-10 flex-col items-center justify-center rounded-md border text-xs font-medium transition-shadow ${style} ${
                          selected ? "ring-2 ring-primary ring-offset-1" : "hover:border-primary/40"
                        }`}
                      >
                        {cell.day}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-border pt-3 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[var(--success)]" /> {t("Present")}</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[var(--destructive)]" /> {t("Absent")}</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[var(--warning)]" /> {t("Late")} / Half day</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-primary/60" /> {t("Approved leave")}</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-dashed border-border bg-muted" /> Holiday</span>
                </div>
              </div>
            )}
          </ParentSection>
        </div>

        <div className="min-w-0 space-y-5 lg:col-span-5">
          {inspectedCell ? (
            <ParentSection title={formatParentDate(inspectedCell.iso!, locale)}>
              {inspectedCell.holiday ? (
                <ParentEmptyState title={inspectedCell.holiday.title} description="School holiday" />
              ) : inspectedCell.record ? (
                <div className="space-y-2 text-sm">
                  <ParentStatusIndicator
                    label={statusMeta(inspectedCell.record.status).label}
                    tone={statusMeta(inspectedCell.record.status).tone}
                  />
                  {inspectedCell.record.isLate && inspectedCell.record.lateMinutes ? (
                    <p className="text-xs text-muted-foreground">
                      Arrived {inspectedCell.record.lateMinutes} minutes late.
                    </p>
                  ) : null}
                  {inspectedCell.record.remarks ? (
                    <p className="text-xs text-foreground">{inspectedCell.record.remarks}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground">No additional remarks recorded.</p>
                  )}
                </div>
              ) : (
                <ParentEmptyState
                  title={t("Not marked")}
                  description="No attendance record was posted for this date."
                />
              )}
            </ParentSection>
          ) : null}

          <ParentSection title="Recorded History" meta={`${(data?.days ?? []).length} entries in ${monthTitle}`}>
            {loading ? (
              <ParentSkeleton rows={4} />
            ) : error ? (
              <ParentErrorState message="Could not load attendance history." onRetry={retry} />
            ) : !data || data.days.length === 0 ? (
              <ParentEmptyState
                title="No attendance records for this month"
                description="Records appear here once marked by the class teacher."
              />
            ) : (
              <ul className="max-h-80 divide-y divide-border overflow-y-auto pr-1">
                {[...data.days]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((day) => {
                    const meta = statusMeta(day.status);
                    return (
                      <li key={day.date} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                        <div className="min-w-0">
                          <p className="tabular-nums text-xs font-medium text-foreground">
                            {formatParentDate(day.date, locale)}
                          </p>
                          {day.remarks ? (
                            <p className="truncate text-[11px] text-muted-foreground">{day.remarks}</p>
                          ) : null}
                        </div>
                        <ParentStatusIndicator label={meta.label} tone={meta.tone} />
                      </li>
                    );
                  })}
              </ul>
            )}
          </ParentSection>
        </div>
      </div>
    </div>
  );
}
