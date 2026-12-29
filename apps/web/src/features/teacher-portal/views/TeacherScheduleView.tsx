"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
} from "lucide-react";
import {
  buildTeacherClassDetailHref,
  shiftIsoCalendarDate,
  studentCampusPath,
} from "@arclivo/portal-core";
import {
  teacherWebApi,
  type TeacherSchedulePeriod,
  type TeacherScheduleResponse,
} from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherPageHeader,
  TeacherSectionCard,
  TeacherStatusIndicator,
  TeacherTabs,
  useTeacherT,
} from "../TeacherPrimitives";

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function formatReadableDate(iso: string, locale: string): string {
  const dt = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

function formatShortDate(iso: string, locale: string): string {
  const dt = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(dt);
}

export function TeacherScheduleView() {
  const { t, locale } = useTeacherT();
  const [mode, setMode] = useState<"today" | "day" | "week">("today");
  const [requestedDate, setRequestedDate] = useState<string>("");
  const [data, setData] = useState<TeacherScheduleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (dateOverride?: string, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const payload = await teacherWebApi.schedule(dateOverride || undefined, signal);
        if (!signal?.aborted) setData(payload);
      } catch (cause) {
        if (!signal?.aborted) {
          setError(cause instanceof Error ? cause.message : t("Unable to load data"));
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void load(requestedDate, controller.signal);
    });
    return () => controller.abort();
  }, [load, requestedDate]);

  // Auto-refresh around active minute transitions when viewing Today
  useEffect(() => {
    if (!data || data.dateIso !== data.todayDate) return;
    const timer = window.setInterval(() => {
      void load(requestedDate);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [data, load, requestedDate]);

  const activeDate = data?.dateIso ?? requestedDate;

  const visibleWeekDays = useMemo(() => {
    const days = data?.weekDays ?? [];
    const workingDays = days.filter(
      (d) =>
        !d.isWeekend ||
        d.isWorkingOverride ||
        d.periods.length > 0 ||
        (d.examSchedules?.length ?? 0) > 0,
    );
    return workingDays.length > 0 ? workingDays : days;
  }, [data?.weekDays]);

  const gridTimeRows = useMemo(() => {
    const map = new Map<
      string,
      {
        startMinute: number;
        endMinute: number;
        startTime: string;
        endTime: string;
        label: string;
        isBreak: boolean;
      }
    >();
    for (const day of visibleWeekDays) {
      for (const p of day.periods) {
        const key = `${p.startMinute}-${p.endMinute}`;
        if (!map.has(key)) {
          map.set(key, {
            startMinute: p.startMinute,
            endMinute: p.endMinute,
            startTime: p.startTime,
            endTime: p.endTime,
            label: p.periodLabel,
            isBreak: false,
          });
        }
      }
      for (const b of day.breakSlots ?? []) {
        const key = `${b.startMinute}-${b.endMinute}`;
        if (!map.has(key)) {
          map.set(key, {
            startMinute: b.startMinute,
            endMinute: b.endMinute,
            startTime: b.startTime,
            endTime: b.endTime,
            label: b.label,
            isBreak: true,
          });
        }
      }
    }
    return [...map.values()].sort((a, b) => a.startMinute - b.startMinute);
  }, [visibleWeekDays]);

  const combinedDayTimeline = useMemo(() => {
    if (!data) return [];
    const periodRows = data.todayPeriods.map((p) => ({
      rowType: "PERIOD" as const,
      startMinute: p.startMinute,
      endMinute: p.endMinute,
      period: p,
    }));
    const breakRows = (data.breakSlotsToday ?? []).map((b) => ({
      rowType: "BREAK" as const,
      startMinute: b.startMinute,
      endMinute: b.endMinute,
      brk: b,
    }));
    return [...periodRows, ...breakRows].sort(
      (a, b) => a.startMinute - b.startMinute || (a.rowType === "PERIOD" ? -1 : 1),
    );
  }, [data]);

  const activeTeachingPeriods = useMemo(
    () =>
      (data?.todayPeriods ?? []).filter(
        (p) => p.kind !== "CANCELLED" && p.kind !== "REASSIGNED",
      ),
    [data?.todayPeriods],
  );
  const subCount = activeTeachingPeriods.filter((p) => p.isSubstitute).length;

  function selectDate(nextIso: string) {
    setRequestedDate(nextIso);
    if (mode === "today" && data && nextIso !== data.todayDate) {
      setMode("day");
    }
  }

  function renderPeriodStatus(p: TeacherSchedulePeriod) {
    if (p.kind === "CANCELLED") return <TeacherStatusIndicator label={t("Cancelled")} tone="error" />;
    if (p.kind === "REASSIGNED") return <TeacherStatusIndicator label={t("Reassigned")} tone="neutral" />;
    if (p.id === data?.currentPeriodId || p.isCurrent) {
      return <TeacherStatusIndicator label={t("Current")} tone="success" />;
    }
    if (p.id === data?.nextPeriodId) {
      return <TeacherStatusIndicator label={t("Next Class")} tone="accent" />;
    }
    if (p.isSubstitute) {
      return <TeacherStatusIndicator label={t("Substitute")} tone="warning" />;
    }
    if (p.kind === "RESCHEDULED" || p.isRescheduled) {
      return <TeacherStatusIndicator label={t("Rescheduled")} tone="warning" />;
    }
    return <TeacherStatusIndicator label={t("Scheduled")} tone="neutral" />;
  }

  const focusHero = data?.currentPeriod ?? data?.nextPeriod ?? null;
  const heroHeading = !data
    ? ""
    : data.scheduleState === "CURRENT" && data.currentPeriod
      ? data.currentPeriod.subjectName
      : data.scheduleState === "NEXT" && data.nextPeriod
        ? data.nextPeriod.subjectName
        : data.scheduleState === "HOLIDAY"
          ? data.holidayTitle ?? t("Holiday")
          : data.scheduleState === "COMPLETE"
            ? t("Classes finished for today")
            : data.scheduleState === "NO_ASSIGNMENT"
              ? t("No teaching assignment")
              : t("No classes today");

  const heroEyebrow = !data
    ? "TODAY'S SCHEDULE"
    : data.scheduleState === "CURRENT"
      ? t("Current Class")
      : data.scheduleState === "NEXT"
        ? data.dateIso === data.todayDate
          ? t("Next Class")
          : formatReadableDate(data.dateIso, locale)
        : data.scheduleState === "HOLIDAY"
          ? t("Holiday")
          : data.scheduleState === "COMPLETE"
            ? t("Completed")
            : t("Today");

  return (
    <div className="space-y-5">
      <TeacherPageHeader
        title={t("My Timetable")}
        subtitle={[data?.academicSessionName, data?.branchName].filter(Boolean).join(" · ") || undefined}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!activeDate}
              onClick={() => activeDate && selectDate(shiftIsoCalendarDate(activeDate, mode === "week" ? -7 : -1))}
              aria-label="Previous"
              className="inline-flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-45"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <input
              type="date"
              aria-label="Select timetable date"
              value={activeDate}
              onChange={(e) => {
                if (e.currentTarget.value) selectDate(e.currentTarget.value);
              }}
              className="h-9 rounded-md border border-input bg-card px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            />
            <button
              type="button"
              disabled={!activeDate}
              onClick={() => activeDate && selectDate(shiftIsoCalendarDate(activeDate, mode === "week" ? 7 : 1))}
              aria-label="Next"
              className="inline-flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-45"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("today");
                if (requestedDate) setRequestedDate("");
                else void load("");
              }}
              className="inline-flex h-9 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {t("Today")}
            </button>
          </div>
        }
      />

      <TeacherTabs
        label="Timetable view mode"
        value={mode}
        onChange={(nextMode) => {
          if (nextMode === "today" && requestedDate && data && requestedDate !== data.todayDate) {
            setRequestedDate("");
          }
          setMode(nextMode);
        }}
        items={[
          { value: "today", label: t("Today") },
          { value: "day", label: t("Day View") },
          { value: "week", label: t("Weekly Schedule") },
        ]}
      />

      {loading && !data ? (
        <TeacherLoadingState rows={5} />
      ) : error && !data ? (
        <TeacherErrorState
          message={error}
          onRetry={() => {
            if (error.toLowerCase().includes("valid calendar date")) {
              setRequestedDate("");
              void load("");
            } else {
              void load(requestedDate);
            }
          }}
        />
      ) : data ? (
        <>
          {/* Focus Hero synchronized with Phase 1 Dashboard */}
          <section className="student-focus" aria-label={heroEyebrow}>
            <svg viewBox="0 0 480 190" aria-hidden="true" className="student-campus">
              <path
                d={studentCampusPath}
                stroke="#ceefd8"
                strokeWidth="1.35"
                fill="none"
                strokeLinejoin="round"
              />
            </svg>
            <div className="relative flex w-[75%] flex-col items-start gap-2 sm:w-[65%]">
              <p className="flex items-center gap-2 text-[11px] font-bold tracking-widest uppercase sm:text-xs">
                <span className="size-2 shrink-0 rounded-full bg-emerald-200" />
                {heroEyebrow}
              </p>
              <h2 className="text-[22px] leading-tight font-bold tracking-tight wrap-anywhere sm:text-[28px]">
                {heroHeading}
              </h2>
              {focusHero ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-emerald-50 tabular-nums sm:text-[15px]">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />
                    {focusHero.startTime} – {focusHero.endTime}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                    {[focusHero.className, focusHero.sectionName, focusHero.roomCode]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
              ) : (
                <p className="text-xs text-emerald-100 sm:text-sm">
                  {formatReadableDate(data.dateIso, locale)}
                </p>
              )}
              {data.currentPeriod && data.nextPeriod ? (
                <p className="text-xs text-emerald-100 sm:text-sm">
                  {t("Next Class")} · {data.nextPeriod.subjectName} · {data.nextPeriod.startTime}
                </p>
              ) : null}
            </div>
          </section>

          {/* Horizontal Summary Strip */}
          <section
            data-slot="surface"
            aria-label="Daily schedule summary"
            className="flex divide-x divide-border rounded-[10px] border border-border bg-card py-2.5"
          >
            <div className="flex min-w-0 flex-1 flex-col items-center justify-center px-2 py-1 text-center">
              <span className="text-xs text-muted-foreground">{t("Teaching Periods")}</span>
              <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
                {String(activeTeachingPeriods.length).padStart(2, "0")}
              </strong>
            </div>
            <div className="flex min-w-0 flex-1 flex-col items-center justify-center px-2 py-1 text-center">
              <span className="text-xs text-muted-foreground">{t("Free Periods")}</span>
              <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
                {String(data.freePeriodsToday.length).padStart(2, "0")}
              </strong>
            </div>
            <div className="flex min-w-0 flex-1 flex-col items-center justify-center px-2 py-1 text-center">
              <span className="text-xs text-muted-foreground">{t("Substitutions")}</span>
              <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
                {String(subCount).padStart(2, "0")}
              </strong>
            </div>
          </section>

          {data.isWorkingOverride ? (
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded-[10px] border border-primary/25 bg-[var(--accent)]/60 px-4 py-2.5 text-xs font-medium text-[var(--accent-foreground)]"
            >
              <span>
                {t("Working Day Override")}
                {data.workingOverrideTitle ? `: ${data.workingOverrideTitle}` : ""}
              </span>
            </div>
          ) : null}

          {mode === "week" ? (
            <div className="space-y-4">
              {gridTimeRows.length > 0 ? (
                <div
                  data-slot="surface"
                  className="hidden overflow-x-auto rounded-[10px] border border-border bg-card lg:block"
                >
                  <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border bg-[var(--teacher-surface-subtle)]">
                        <th className="w-28 px-3 py-2.5 font-semibold text-muted-foreground">
                          {t("Time")}
                        </th>
                        {visibleWeekDays.map((day) => {
                          const active = day.dateIso === data.dateIso;
                          return (
                            <th
                              key={day.dateIso}
                              className={`border-l border-border px-3 py-2.5 font-semibold ${
                                active
                                  ? "bg-[var(--accent)]/60 text-[var(--accent-foreground)]"
                                  : "text-foreground"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setRequestedDate(day.dateIso);
                                  setMode("day");
                                }}
                                className="text-left hover:underline"
                              >
                                <span className="block">{WEEKDAY_SHORT[day.weekday]}</span>
                                <span className="font-normal text-muted-foreground">
                                  {formatShortDate(day.dateIso, locale)}
                                </span>
                              </button>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {gridTimeRows.map((row) => {
                        if (row.isBreak) {
                          return (
                            <tr
                              key={`${row.startMinute}-${row.endMinute}`}
                              className="bg-muted/35 text-muted-foreground"
                            >
                              <td className="tabular-nums px-3 py-2 font-medium">
                                {row.startTime}
                              </td>
                              <td
                                colSpan={visibleWeekDays.length}
                                className="border-l border-border px-3 py-2 italic"
                              >
                                {row.label} ({row.startTime} – {row.endTime})
                              </td>
                            </tr>
                          );
                        }
                        return (
                          <tr key={`${row.startMinute}-${row.endMinute}`}>
                            <td className="tabular-nums px-3 py-2.5 align-top font-medium text-muted-foreground">
                              <div className="text-foreground">{row.startTime}</div>
                              <div>{row.endTime}</div>
                            </td>
                            {visibleWeekDays.map((day) => {
                              const cell = day.periods.find(
                                (p) =>
                                  p.startMinute === row.startMinute &&
                                  p.endMinute === row.endMinute,
                              );
                              return (
                                <td key={day.dateIso} className="border-l border-border p-1.5 align-top">
                                  {day.isHoliday ? (
                                    <span className="block px-1.5 py-1 text-[11px] text-muted-foreground">
                                      {t("Holiday")}
                                    </span>
                                  ) : cell ? (
                                    <Link
                                      href={buildTeacherClassDetailHref(
                                        cell.academicClassId,
                                        cell.sectionId,
                                      )}
                                      className={`block rounded-md border-l-2 border-primary bg-[var(--teacher-surface-subtle)] px-2 py-1.5 text-left transition-colors hover:bg-muted ${
                                        cell.kind === "CANCELLED" || cell.kind === "REASSIGNED"
                                          ? "opacity-55"
                                          : ""
                                      }`}
                                    >
                                      <p className="truncate font-semibold text-foreground">
                                        {cell.subjectName}
                                      </p>
                                      <p className="truncate text-[11px] text-muted-foreground">
                                        {[cell.className, cell.sectionName, cell.roomCode]
                                          .filter(Boolean)
                                          .join(" · ")}
                                      </p>
                                      {cell.isSubstitute ? (
                                        <span className="text-[10px] font-medium text-[var(--warning)]">
                                          {t("Substitute")}
                                        </span>
                                      ) : null}
                                    </Link>
                                  ) : (
                                    <span className="block px-1.5 py-1 text-[11px] text-muted-foreground/60">
                                      {t("Free")}
                                    </span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {/* Mobile & Tablet Day Agenda Cards */}
              <div className="grid gap-3 md:grid-cols-2 lg:hidden">
                {visibleWeekDays.map((day) => {
                  const isSelected = day.dateIso === data.dateIso;
                  return (
                    <section
                      key={day.dateIso}
                      data-slot="surface"
                      className={`min-w-0 rounded-[10px] border bg-card ${
                        isSelected ? "border-primary/50" : "border-border"
                      }`}
                    >
                      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                        <p className="text-sm font-semibold text-foreground">
                          {WEEKDAY_SHORT[day.weekday]} · {formatShortDate(day.dateIso, locale)}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setRequestedDate(day.dateIso);
                            setMode("day");
                          }}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          {t("Open day")}
                        </button>
                      </div>
                      <div className="p-3.5">
                        {day.isHoliday ? (
                          <p className="text-xs text-muted-foreground">
                            {t("Holiday")}: {day.holidayTitle ?? "Closed"}
                          </p>
                        ) : day.periods.length === 0 ? (
                          <p className="text-xs text-muted-foreground">{t("No classes scheduled")}</p>
                        ) : (
                          <ul className="divide-y divide-border">
                            {day.periods.map((p) => (
                              <li key={p.id} className="py-1.5 first:pt-0 last:pb-0">
                                <Link
                                  href={buildTeacherClassDetailHref(p.academicClassId, p.sectionId)}
                                  className="flex items-center justify-between gap-2 text-xs hover:text-primary"
                                >
                                  <span className="min-w-0">
                                    <span className="block truncate font-medium text-foreground">
                                      {p.subjectName} · {p.className} {p.sectionName ?? ""}
                                    </span>
                                  </span>
                                  <span className="tabular-nums shrink-0 text-muted-foreground">
                                    {p.startTime}
                                  </span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {data.examSchedulesToday && data.examSchedulesToday.length > 0 ? (
                <TeacherSectionCard title="Examinations scheduled on this day">
                  <ul className="divide-y divide-border">
                    {data.examSchedulesToday.map((ex) => (
                      <li
                        key={ex.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground">
                            {ex.subjectName} · {[ex.className, ex.sectionName].filter(Boolean).join(" ")}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {ex.examinationName}
                            {ex.roomCode ? ` · ${t("Room")} ${ex.roomCode}` : ""}
                          </p>
                        </div>
                        <span className="tabular-nums text-xs font-medium text-[var(--warning)]">
                          {ex.startTime} – {ex.endTime}
                        </span>
                      </li>
                    ))}
                  </ul>
                </TeacherSectionCard>
              ) : null}

              <TeacherSectionCard
                title={formatReadableDate(data.dateIso, locale)}
                meta={
                  data.isHoliday
                    ? data.holidayTitle ?? t("Holiday")
                    : data.isWeekend && !data.isWorkingOverride
                      ? t("Weekend")
                      : `${activeTeachingPeriods.length} ${t("Teaching Periods")}`
                }
              >
                {data.isHoliday ? (
                  <TeacherEmptyState
                    icon={<Calendar className="size-5" aria-hidden="true" />}
                    title={data.holidayTitle ?? t("Holiday")}
                    description={t("Holiday — regular classes suspended.")}
                  />
                ) : combinedDayTimeline.length === 0 ? (
                  <TeacherEmptyState
                    icon={<Calendar className="size-5" aria-hidden="true" />}
                    title={t("No periods scheduled today")}
                    description={
                      !data.hasTeachingAssignment
                        ? t("No teaching classes are currently assigned to your account in this session.")
                        : data.isWeekend && !data.isWorkingOverride
                          ? "Weekend — no classes scheduled."
                          : "No published periods are scheduled for your assignment on this date."
                    }
                  />
                ) : (
                  <ol className="divide-y divide-border">
                    {combinedDayTimeline.map((row) => {
                      if (row.rowType === "BREAK") {
                        return (
                          <li
                            key={`brk-${row.brk.id}`}
                            className="flex items-center justify-between gap-3 py-2.5 text-xs text-muted-foreground"
                          >
                            <span className="tabular-nums w-28 shrink-0 font-medium">
                              {row.brk.startTime} – {row.brk.endTime}
                            </span>
                            <span className="flex-1 italic">{row.brk.label}</span>
                          </li>
                        );
                      }
                      const p = row.period;
                      const struck = p.kind === "CANCELLED" || p.kind === "REASSIGNED";
                      return (
                        <li
                          key={p.id}
                          className={`flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between ${
                            p.id === data.currentPeriodId
                              ? "rounded-md bg-[var(--accent)]/50 px-2.5"
                              : ""
                          }`}
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <div className="tabular-nums w-20 shrink-0 pt-0.5 text-xs">
                              <p className="font-semibold text-foreground">{p.startTime}</p>
                              <p className="text-muted-foreground">{p.endTime}</p>
                            </div>
                            <div className="min-w-0 space-y-0.5">
                              <p
                                className={`truncate text-sm font-semibold ${
                                  struck ? "text-muted-foreground line-through" : "text-foreground"
                                }`}
                              >
                                {p.subjectName} ·{" "}
                                {[p.className, p.sectionName].filter(Boolean).join(" ")}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                {p.periodLabel}
                                {p.roomCode ? ` · ${t("Room")} ${p.roomCode}` : ""}
                                {p.kind === "REASSIGNED" && p.substituteTeacherName
                                  ? ` · Reassigned to ${p.substituteTeacherName}`
                                  : ""}
                                {p.isSubstitute && p.originalTeacherName
                                  ? ` · Covering for ${p.originalTeacherName}`
                                  : ""}
                                {p.overrideReason ? ` · ${p.overrideReason}` : ""}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {renderPeriodStatus(p)}
                            {!struck ? (
                              <Link
                                href={buildTeacherClassDetailHref(p.academicClassId, p.sectionId)}
                                className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                              >
                                {t("Open Class")}
                                <ArrowRight className="size-3" aria-hidden="true" />
                              </Link>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </TeacherSectionCard>

              {data.freePeriodsToday.length > 0 && !data.isHoliday ? (
                <TeacherSectionCard title={t("Free Periods")}>
                  <div className="flex flex-wrap gap-2">
                    {data.freePeriodsToday.map((fp) => (
                      <span
                        key={fp.id}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-[var(--teacher-surface-subtle)] px-2.5 py-1.5 text-xs text-muted-foreground tabular-nums"
                      >
                        <strong className="font-medium text-foreground">{fp.label}</strong>
                        <span>
                          {fp.startTime} – {fp.endTime}
                        </span>
                      </span>
                    ))}
                  </div>
                </TeacherSectionCard>
              ) : null}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
