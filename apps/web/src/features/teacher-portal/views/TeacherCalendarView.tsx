"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import {
  teacherWebApi,
  type TeacherCalendarItem,
  type TeacherCalendarResponse,
} from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherPageHeader,
  TeacherSectionCard,
  TeacherStatusIndicator,
  TeacherTabs,
  useTeacherT,
} from "../TeacherPrimitives";

const WEEKDAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function shiftMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const d = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

function monthHeading(ym: string, locale: string): string {
  const dt = new Date(`${ym}-15T12:00:00Z`);
  if (Number.isNaN(dt.getTime())) return ym;
  return new Intl.DateTimeFormat(locale, {
    month: "long",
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

export function TeacherCalendarView({
  initialData,
}: {
  initialData: TeacherCalendarResponse;
}) {
  const { t, locale } = useTeacherT();
  const [data, setData] = useState<TeacherCalendarResponse>(initialData);
  const [yearMonth, setYearMonth] = useState<string>(initialData.monthIso);
  const [viewMode, setViewMode] = useState<"agenda" | "month">("agenda");
  const [filter, setFilter] = useState<"all" | "HOLIDAY" | "EXAM" | "EVENT">("all");
  const [selectedDate, setSelectedDate] = useState<string | null>(initialData.todayDate);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMonth = useCallback(
    async (targetMonth: string, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await teacherWebApi.calendar(targetMonth, signal);
        if (!signal?.aborted) setData(res);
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
    if (yearMonth === data.monthIso) return;
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void loadMonth(yearMonth, controller.signal);
    });
    return () => controller.abort();
  }, [yearMonth, data.monthIso, loadMonth]);

  const counts = useMemo(
    () => ({
      all: data.items.length,
      HOLIDAY: data.items.filter((i) => i.type === "HOLIDAY" || i.type === "WORKING_OVERRIDE").length,
      EXAM: data.items.filter((i) => i.type === "EXAM").length,
      EVENT: data.items.filter((i) => i.type === "EVENT").length,
    }),
    [data.items],
  );

  const visibleItems = useMemo(
    () =>
      filter === "all"
        ? data.items
        : filter === "HOLIDAY"
          ? data.items.filter((i) => i.type === "HOLIDAY" || i.type === "WORKING_OVERRIDE")
          : data.items.filter((i) => i.type === filter),
    [data.items, filter],
  );

  const byDate = useMemo(() => {
    const map = new Map<string, TeacherCalendarItem[]>();
    for (const item of visibleItems) {
      const existing = map.get(item.date) ?? [];
      existing.push(item);
      map.set(item.date, existing);
    }
    return map;
  }, [visibleItems]);

  const monthCells = useMemo(() => {
    const [yr, mo] = yearMonth.split("-").map(Number);
    const first = new Date(Date.UTC(yr!, mo! - 1, 1));
    const daysInMonth = new Date(Date.UTC(yr!, mo!, 0)).getUTCDate();
    const leadingBlanks = first.getUTCDay();
    const cells: Array<{ date: string; day: number } | null> = [];
    for (let i = 0; i < leadingBlanks; i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({
        date: `${yearMonth}-${String(day).padStart(2, "0")}`,
        day,
      });
    }
    return cells;
  }, [yearMonth]);

  return (
    <div className="space-y-5">
      <TeacherPageHeader
        title={t("Academic Calendar")}
        subtitle={[data.schoolName, data.branchName, data.academicSessionName]
          .filter(Boolean)
          .join(" · ")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setYearMonth((m) => shiftMonth(m, -1))}
              aria-label="Previous month"
              className="inline-flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <span className="min-w-32 text-center text-sm font-medium text-foreground">
              {monthHeading(yearMonth, locale)}
            </span>
            <button
              type="button"
              onClick={() => setYearMonth((m) => shiftMonth(m, 1))}
              aria-label="Next month"
              className="inline-flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                const todayMonth = data.todayDate.slice(0, 7);
                setYearMonth(todayMonth);
                setSelectedDate(data.todayDate);
              }}
              className="inline-flex h-9 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              {t("Today")}
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <TeacherTabs
          label="Calendar category"
          value={filter}
          onChange={setFilter}
          items={[
            { value: "all", label: t("All"), count: counts.all },
            { value: "HOLIDAY", label: t("Holidays"), count: counts.HOLIDAY },
            { value: "EXAM", label: t("Exams"), count: counts.EXAM },
            { value: "EVENT", label: t("Events"), count: counts.EVENT },
          ]}
        />
        <div className="inline-flex rounded-md border border-border bg-card p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("agenda")}
            className={`min-h-8 rounded px-3 text-xs font-medium transition-colors ${
              viewMode === "agenda"
                ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t("Agenda")}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("month")}
            className={`min-h-8 rounded px-3 text-xs font-medium transition-colors ${
              viewMode === "month"
                ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t("Month")}
          </button>
        </div>
      </div>

      {error ? (
        <TeacherErrorState message={error} onRetry={() => void loadMonth(yearMonth)} />
      ) : loading ? (
        <div
          data-slot="surface"
          className="rounded-[10px] border border-border bg-card p-5 text-sm text-muted-foreground"
        >
          {t("Loading...")}
        </div>
      ) : viewMode === "month" ? (
        <TeacherSectionCard title={monthHeading(yearMonth, locale)}>
          <div className="space-y-4">
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted-foreground">
              {WEEKDAY_HEADERS.map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {monthCells.map((cell, idx) => {
                if (!cell) return <div key={`b-${idx}`} aria-hidden="true" />;
                const dayItems = byDate.get(cell.date) ?? [];
                const active = selectedDate === cell.date;
                const isToday = cell.date === data.todayDate;
                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={() => setSelectedDate(cell.date)}
                    aria-label={`${cell.date}, ${dayItems.length} items`}
                    aria-pressed={active}
                    className={`flex min-h-14 flex-col items-center justify-start gap-1 rounded-md border p-1.5 text-xs transition hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                      active
                        ? "border-primary bg-[var(--accent)]/40"
                        : isToday
                          ? "border-primary/40 bg-background"
                          : "border-border/70 bg-background"
                    }`}
                  >
                    <span className="tabular-nums font-medium text-foreground">{cell.day}</span>
                    {dayItems.length > 0 ? (
                      <span className="flex flex-wrap justify-center gap-1" aria-hidden="true">
                        {dayItems.slice(0, 3).map((di) => (
                          <span
                            key={di.id}
                            className="size-1.5 rounded-full"
                            style={{
                              backgroundColor:
                                di.type === "EXAM"
                                  ? "var(--warning)"
                                  : di.type === "HOLIDAY"
                                    ? "var(--destructive)"
                                    : "var(--success)",
                            }}
                          />
                        ))}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {selectedDate ? (
              <div className="space-y-2 border-t border-border pt-3">
                <h3 className="text-xs font-semibold text-foreground">
                  {formatShortDate(selectedDate, locale)} ({selectedDate})
                </h3>
                {(byDate.get(selectedDate) ?? []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">No scheduled items on this date.</p>
                ) : (
                  <ul className="divide-y divide-border rounded-md border border-border">
                    {(byDate.get(selectedDate) ?? []).map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{item.title}</p>
                          <p className="truncate text-muted-foreground">{item.meta}</p>
                        </div>
                        <TeacherStatusIndicator
                          label={
                            item.type === "EXAM"
                              ? t("Exam")
                              : item.type === "WORKING_OVERRIDE"
                                ? t("Special Working Day")
                                : item.type === "HOLIDAY"
                                  ? t("Holiday")
                                  : t("Event")
                          }
                          tone={
                            item.type === "EXAM"
                              ? "warning"
                              : item.type === "WORKING_OVERRIDE"
                                ? "accent"
                                : item.type === "HOLIDAY"
                                  ? "error"
                                  : "success"
                          }
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
        </TeacherSectionCard>
      ) : visibleItems.length === 0 ? (
        <TeacherEmptyState
          icon={<CalendarIcon className="size-5" aria-hidden="true" />}
          title="No calendar milestones in this month"
          description="School holidays, events, and scheduled examinations appear here."
        />
      ) : (
        <TeacherSectionCard title={`${monthHeading(yearMonth, locale)} · ${t("Agenda")}`}>
          <ul className="divide-y divide-border">
            {visibleItems.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="tabular-nums w-20 shrink-0 text-xs font-semibold text-foreground">
                    {formatShortDate(item.date, locale)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{item.meta}</p>
                  </div>
                </div>
                <TeacherStatusIndicator
                  label={
                    item.type === "EXAM"
                      ? t("Exam")
                      : item.type === "WORKING_OVERRIDE"
                        ? t("Special Working Day")
                        : item.type === "HOLIDAY"
                          ? t("Holiday")
                          : t("Event")
                  }
                  tone={
                    item.type === "EXAM"
                      ? "warning"
                      : item.type === "WORKING_OVERRIDE"
                        ? "accent"
                        : item.type === "HOLIDAY"
                          ? "error"
                          : "success"
                  }
                />
              </li>
            ))}
          </ul>
        </TeacherSectionCard>
      )}
    </div>
  );
}
