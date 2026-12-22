"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, CheckSquare, Clock } from "lucide-react";
import { teacherWebApi, type TeacherScheduleResponse } from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherPageHeader,
  TeacherStatusIndicator,
  useTeacherT,
} from "../TeacherPrimitives";

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function TeacherScheduleView() {
  const { t } = useTeacherT();
  const [view, setView] = useState<"today" | "weekly">("today");
  const [dateIso, setDateIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<TeacherScheduleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await teacherWebApi.schedule(dateIso, signal);
      setData(payload);
    } catch (cause) {
      if (!signal?.aborted) {
        setError(cause instanceof Error ? cause.message : t("Unable to load data"));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [dateIso, t]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("My Timetable")}
        subtitle={t("Today's Classes")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={dateIso}
              onChange={(e) => setDateIso(e.target.value)}
              aria-label="Select timetable date"
              className="min-h-9 rounded-md border border-border bg-background px-2.5 text-xs text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            />
            <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => setView("today")}
                className={`min-h-8 rounded px-3 text-xs font-medium transition-colors ${
                  view === "today" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t("Today")}
              </button>
              <button
                type="button"
                onClick={() => setView("weekly")}
                className={`min-h-8 rounded px-3 text-xs font-medium transition-colors ${
                  view === "weekly" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t("Weekly")}
              </button>
            </div>
          </div>
        }
      />

      {loading && !data ? (
        <TeacherLoadingState rows={5} />
      ) : error && !data ? (
        <TeacherErrorState message={error} onRetry={() => void load()} />
      ) : data ? (
        view === "today" ? (
          <div className="space-y-4">
            {data.isHoliday ? (
              <TeacherEmptyState
                icon={<Calendar className="size-4.5" aria-hidden="true" />}
                title={data.holidayTitle ?? t("Holiday")}
                description="School holiday — no regular classes scheduled for this date."
              />
            ) : data.todayPeriods.length === 0 ? (
              <TeacherEmptyState
                icon={<Clock className="size-4.5" aria-hidden="true" />}
                title={t("No periods scheduled today")}
              />
            ) : (
              <div
                data-slot="surface"
                className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card"
              >
                {data.todayPeriods.map((period) => (
                  <div
                    key={period.id}
                    className={`flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between ${
                      period.isCurrent ? "bg-[var(--accent)]/40" : ""
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="tabular-nums inline-flex min-w-20 shrink-0 flex-col rounded-md border border-border bg-background px-2 py-1 text-center text-[11px] font-medium text-foreground">
                        <span>{period.startTime}</span>
                        <span className="text-muted-foreground">{period.endTime}</span>
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-foreground">
                            {period.subjectName}
                          </p>
                          <TeacherStatusIndicator
                            label={
                              period.kind === "SUBSTITUTE"
                                ? t("Substitute")
                                : period.kind === "CANCELLED"
                                  ? "Cancelled"
                                  : period.isCurrent
                                    ? "Current"
                                    : period.periodLabel
                            }
                            tone={
                              period.kind === "SUBSTITUTE"
                                ? "warning"
                                : period.kind === "CANCELLED"
                                  ? "error"
                                  : period.isCurrent
                                    ? "success"
                                    : "accent"
                            }
                          />
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {period.className}
                          {period.sectionName ? ` · ${period.sectionName}` : ""}
                          {period.roomCode ? ` · ${t("Room")} ${period.roomCode}` : ""}
                        </p>
                        {period.overrideReason ? (
                          <p className="text-xs text-[var(--warning)]">{period.overrideReason}</p>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Link
                        href="/portal/teacher/attendance"
                        className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        <CheckSquare className="size-3.5" aria-hidden="true" />
                        {t("Attendance")}
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {data.freePeriodsToday.length > 0 ? (
              <div className="space-y-2">
                <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {t("Free Period")}
                </h2>
                <div className="flex flex-wrap gap-2">
                  {data.freePeriodsToday.map((fp) => (
                    <span
                      key={fp.id}
                      className="tabular-nums rounded-md border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground"
                    >
                      {fp.label} ({fp.startTime}–{fp.endTime})
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {data.weekDays.map((day) => {
              const weekdayLabel = WEEKDAY_NAMES[day.weekday % 7] ?? "";
              return (
                <section
                  key={day.dateIso}
                  data-slot="surface"
                  className="overflow-hidden rounded-[10px] border border-border bg-card"
                >
                  <header className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-2.5">
                    <h2 className="text-sm font-semibold text-foreground">{weekdayLabel}</h2>
                    <span className="tabular-nums text-xs text-muted-foreground">{day.dateIso}</span>
                  </header>
                  <div className="divide-y divide-border p-1">
                    {day.isHoliday ? (
                      <p className="px-3 py-4 text-xs text-muted-foreground">
                        {day.holidayTitle ?? t("Holiday")}
                      </p>
                    ) : day.periods.length === 0 ? (
                      <p className="px-3 py-4 text-xs text-muted-foreground">
                        {t("No periods scheduled today")}
                      </p>
                    ) : (
                      day.periods.map((p) => (
                        <div key={p.id} className="space-y-0.5 px-3 py-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-xs font-semibold text-foreground">
                              {p.subjectName}
                            </p>
                            <span className="tabular-nums shrink-0 text-[11px] text-muted-foreground">
                              {p.startTime}–{p.endTime}
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {p.className}
                            {p.sectionName ? ` ${p.sectionName}` : ""}
                            {p.roomCode ? ` · ${p.roomCode}` : ""}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )
      ) : null}
    </div>
  );
}
