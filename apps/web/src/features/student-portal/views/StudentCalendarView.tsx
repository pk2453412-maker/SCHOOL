"use client";

import { studentSchoolDate } from "@arclivo/portal-core";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { formatMinutesToTime, formatShortDate } from "../student-portal-config";
import {
  StatusIndicator,
  StudentEmptyState,
  StudentErrorState,
  StudentPageHeader,
  StudentSection,
  StudentSkeleton,
  StudentTabs,
  useStudentAccess,
  useStudentT,
} from "../StudentPrimitives";

interface CalendarItem {
  id: string;
  date: string;
  type: "EVENT" | "EXAM" | "HOMEWORK";
  title: string;
  meta: string;
}

function getCurrentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function shiftMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const d = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

function monthHeading(ym: string, locale: string): string {
  const d = new Date(`${ym}-15T12:00:00Z`);
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
}

const WEEKDAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function StudentCalendarView() {
  const { canViewHomework, canViewExams } = useStudentAccess();
  const { t, locale } = useStudentT();
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "EXAM" | "HOMEWORK" | "EVENT">("all");
  const [viewMode, setViewMode] = useState<"agenda" | "month">("agenda");
  const [yearMonth, setYearMonth] = useState(getCurrentMonth);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const [noticesRes, examsRes, hwRes] = await Promise.all([
        portalApi.get<{
          events?: Array<{ id: string; title: string; venue?: string | null; startAt: string; timezone?: string; category?: string }>;
        }>("/api/v1/school/self-service/student/notices", { signal }),
        canViewExams ? portalApi.get<{
          examinations?: Array<{
            id: string;
            name: string;
            schedule: Array<{ id: string; subjectName: string; examDate: string; startMinute: number }>;
          }>;
        }>("/api/v1/school/self-service/student/examinations", { signal }) : { examinations: [] },
        canViewHomework ? portalApi.get<{
          assignments?: Array<{ id: string; title: string; dueAt?: string | null; schoolTimezone?: string; subject?: { name: string } | null }>;
        }>("/api/v1/school/self-service/student/homework", { signal }) : { assignments: [] },
      ]);

      const merged: CalendarItem[] = [];
      for (const ev of noticesRes.events ?? []) {
        merged.push({
          id: `ev-${ev.id}`,
          date: studentSchoolDate(ev.startAt, ev.timezone),
          type: "EVENT",
          title: ev.title,
          meta: [ev.category?.replaceAll("_", " "), ev.venue].filter(Boolean).join(" · ") || "School event",
        });
      }
      for (const ex of examsRes.examinations ?? []) {
        for (const sc of ex.schedule ?? []) {
          merged.push({
            id: `ex-${sc.id}`,
            date: sc.examDate,
            type: "EXAM",
            title: `${sc.subjectName} exam`,
            meta: `${ex.name} · ${formatMinutesToTime(sc.startMinute)}`,
          });
        }
      }
      for (const hw of hwRes.assignments ?? []) {
        if (!hw.dueAt) continue;
        merged.push({
          id: `hw-${hw.id}`,
          date: studentSchoolDate(hw.dueAt, hw.schoolTimezone),
          type: "HOMEWORK",
          title: hw.title,
          meta: hw.subject?.name ? `${hw.subject.name} · Homework deadline` : "Homework deadline",
        });
      }

      merged.sort((a, b) => a.date.localeCompare(b.date));
      setItems(merged);
    } catch (cause) {
      if (signal?.aborted) return;
      setError(cause instanceof Error ? cause.message : "Could not load academic calendar.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [canViewHomework, canViewExams]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  const visible = useMemo(
    () => (filter === "all" ? items : items.filter((i) => i.type === filter)),
    [items, filter],
  );

  const byDate = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const item of visible) {
      const list = map.get(item.date) ?? [];
      list.push(item);
      map.set(item.date, list);
    }
    return map;
  }, [visible]);

  const monthCells = useMemo(() => {
    const [y, m] = yearMonth.split("-").map(Number);
    const firstDay = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, 1));
    const daysInMonth = new Date(Date.UTC(y ?? 2026, m ?? 1, 0)).getUTCDate();
    const blanks = firstDay.getUTCDay();
    const cells: Array<{ date: string; day: number } | null> = [];
    for (let i = 0; i < blanks; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${yearMonth}-${String(d).padStart(2, "0")}`;
      cells.push({ date: iso, day: d });
    }
    return cells;
  }, [yearMonth]);

  const groupedEntries = [...byDate.entries()];

  return (
    <div className="space-y-5">
      <StudentPageHeader
        title={t("Calendar")}
        subtitle="Academic events, examination dates, and homework deadlines."
        action={
          <div className="inline-flex rounded-md border border-border bg-card p-0.5">
            {(["agenda", "month"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                aria-pressed={viewMode === m}
                className={`min-h-8 rounded px-3 text-xs font-medium transition-colors ${
                  viewMode === m
                    ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {m === "agenda" ? "Agenda" : "Month"}
              </button>
            ))}
          </div>
        }
      />

      <StudentTabs
        label="Calendar category filter"
        value={filter}
        onChange={setFilter}
        items={[
          { value: "all", label: "All", count: items.length },
          { value: "EXAM", label: "Exams", count: items.filter((i) => i.type === "EXAM").length },
          { value: "HOMEWORK", label: "Deadlines", count: items.filter((i) => i.type === "HOMEWORK").length },
          { value: "EVENT", label: "Events", count: items.filter((i) => i.type === "EVENT").length },
        ]}
      />

      {loading ? (
        <div data-slot="surface" className="rounded-[10px] border border-border bg-card p-5">
          <StudentSkeleton rows={5} />
        </div>
      ) : error ? (
        <StudentErrorState message={error} onRetry={() => void load()} />
      ) : viewMode === "month" ? (
        <StudentSection
          title={monthHeading(yearMonth, locale)}
          action={
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setYearMonth((m) => shiftMonth(m, -1))}
                aria-label="Previous month"
                className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background hover:bg-muted"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setYearMonth((m) => shiftMonth(m, 1))}
                aria-label="Next month"
                className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background hover:bg-muted"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted-foreground">
              {WEEKDAY_HEADERS.map((d) => (
                <div key={d} className="py-1">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {monthCells.map((cell, idx) => {
                if (!cell) return <div key={`b-${idx}`} aria-hidden="true" />;
                const dayItems = byDate.get(cell.date) ?? [];
                const active = selectedDate === cell.date;
                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={() => setSelectedDate(cell.date)}
                    aria-label={`${cell.date}, ${dayItems.length} items`}
                    aria-pressed={active}
                    className={`flex min-h-14 flex-col items-center justify-start gap-1 rounded-md border p-1.5 text-xs transition hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                      active ? "border-primary bg-[var(--accent)]/40" : "border-border/70 bg-background"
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
                                  : di.type === "HOMEWORK"
                                    ? "var(--primary)"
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
                      <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{item.title}</p>
                          <p className="truncate text-muted-foreground">{item.meta}</p>
                        </div>
                        <StatusIndicator
                          label={item.type === "EXAM" ? "Exam" : item.type === "HOMEWORK" ? "Due" : "Event"}
                          tone={item.type === "EXAM" ? "warning" : item.type === "HOMEWORK" ? "accent" : "success"}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
        </StudentSection>
      ) : (
        <StudentSection title="Upcoming agenda">
          {groupedEntries.length === 0 ? (
            <StudentEmptyState
              title="No scheduled items"
              description="Events, exam schedules, and homework deadlines appear here as they are published."
            />
          ) : (
            <div className="space-y-5">
              {groupedEntries.map(([dateIso, dayItems]) => (
                <div key={dateIso} className="space-y-2">
                  <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    {formatShortDate(dateIso, locale)} · {dateIso}
                  </h3>
                  <ul className="divide-y divide-border rounded-md border border-border">
                    {dayItems.map((item) => (
                      <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                          <p className="truncate text-xs text-muted-foreground">{item.meta}</p>
                        </div>
                        <StatusIndicator
                          label={
                            item.type === "EXAM"
                              ? "Exam"
                              : item.type === "HOMEWORK"
                                ? "Due"
                                : "Event"
                          }
                          tone={
                            item.type === "EXAM"
                              ? "warning"
                              : item.type === "HOMEWORK"
                                ? "accent"
                                : "success"
                          }
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </StudentSection>
      )}
    </div>
  );
}
