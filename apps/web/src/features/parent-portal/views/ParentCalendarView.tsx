"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, List } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { useParentContext } from "../ParentContextProvider";
import { formatParentDate } from "../parent-portal-config";
import {
  ParentEmptyState,
  ParentErrorState,
  ParentPageHeader,
  ParentSection,
  ParentSkeleton,
  ParentStatusIndicator,
  useParentT,
} from "../ParentPrimitives";

type CalendarItem = {
  id: string;
  kind: "HOLIDAY" | "EVENT" | "EXAMINATION" | "PTM";
  title: string;
  startDate: string;
  endDate: string;
  subtitle: string | null;
};

type CalendarPayload = {
  month: string;
  todayDate: string;
  items: CalendarItem[];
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

function monthLabel(monthIso: string, locale: string): string {
  const [y, m] = monthIso.split("-").map(Number);
  const d = new Date(Date.UTC(y || 2026, (m || 1) - 1, 1));
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

function kindTone(kind: CalendarItem["kind"]): "success" | "warning" | "accent" | "neutral" {
  if (kind === "HOLIDAY") return "success";
  if (kind === "EXAMINATION") return "warning";
  if (kind === "PTM") return "accent";
  return "neutral";
}

function kindLabel(kind: CalendarItem["kind"]): string {
  if (kind === "HOLIDAY") return "Holiday";
  if (kind === "EXAMINATION") return "Examination";
  if (kind === "PTM") return "PTM";
  return "Event";
}

export function ParentCalendarView() {
  const { t, locale } = useParentT();
  const { activeChild } = useParentContext();
  const [month, setMonth] = useState(currentMonthIso);
  const [view, setView] = useState<"agenda" | "month">("agenda");
  const [filter, setFilter] = useState<"ALL" | CalendarItem["kind"]>("ALL");
  const [data, setData] = useState<CalendarPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const retry = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setLoading(true);
      setError(false);
      const params = new URLSearchParams({ month });
      if (activeChild?.id) params.set("studentId", activeChild.id);

      portalApi
        .get<CalendarPayload>(`/api/v1/school/self-service/parent/calendar?${params.toString()}`, {
          signal,
        })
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
  }, [activeChild?.id, month, reloadTick]);

  const filteredItems = useMemo(() => {
    const list = data?.items ?? [];
    if (filter === "ALL") return list;
    return list.filter((item) => item.kind === filter);
  }, [data?.items, filter]);

  const monthGridCells = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const first = new Date(Date.UTC(y || 2026, (m || 1) - 1, 1));
    const startWeekday = first.getUTCDay();
    const daysInMonth = new Date(Date.UTC(y || 2026, m || 1, 0)).getUTCDate();
    const cells: Array<{ iso: string | null; day: number | null; items: CalendarItem[] }> = [];

    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ iso: null, day: null, items: [] });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${month}-${String(d).padStart(2, "0")}`;
      const dayItems = filteredItems.filter((item) => iso >= item.startDate && iso <= item.endDate);
      cells.push({ iso, day: d, items: dayItems });
    }
    return cells;
  }, [filteredItems, month]);

  const filters: Array<{ key: "ALL" | CalendarItem["kind"]; label: string }> = [
    { key: "ALL", label: "All" },
    { key: "EXAMINATION", label: "Exams" },
    { key: "PTM", label: "Meetings" },
    { key: "HOLIDAY", label: "Holidays" },
    { key: "EVENT", label: "Events" },
  ];

  return (
    <div className="space-y-5">
      <ParentPageHeader
        title={t("Calendar")}
        subtitle={
          activeChild
            ? `School events, holidays, examinations, and meetings for ${activeChild.name}.`
            : "School calendar events and important dates."
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-border bg-card p-0.5" role="group" aria-label="Calendar view">
              <button
                type="button"
                onClick={() => setView("agenda")}
                aria-pressed={view === "agenda"}
                className={`inline-flex min-h-8 items-center gap-1 rounded px-2.5 text-xs font-medium ${
                  view === "agenda" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <List className="size-3.5" aria-hidden="true" />
                Agenda
              </button>
              <button
                type="button"
                onClick={() => setView("month")}
                aria-pressed={view === "month"}
                className={`inline-flex min-h-8 items-center gap-1 rounded px-2.5 text-xs font-medium ${
                  view === "month" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <CalendarDays className="size-3.5" aria-hidden="true" />
                Month
              </button>
            </div>
          </div>
        }
      />

      {/* Month stepper + category filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMonth((m) => shiftMonth(m, -1))}
            aria-label="Previous month"
            className="inline-flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <span className="min-w-36 text-center text-sm font-semibold text-foreground">
            {monthLabel(month, locale)}
          </span>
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
            Today
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter calendar by category">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
              className={`inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors ${
                filter === f.key
                  ? "border-primary/40 bg-accent text-accent-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <ParentSection title={monthLabel(month, locale)} meta={`${filteredItems.length} scheduled items`}>
        {loading ? (
          <ParentSkeleton rows={5} />
        ) : error ? (
          <ParentErrorState message="Could not load calendar events for this month." onRetry={retry} />
        ) : view === "month" ? (
          <div className="overflow-x-auto">
            <div className="grid min-w-[640px] grid-cols-7 border-t border-l border-border">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((dayName) => (
                <div
                  key={dayName}
                  className="border-r border-b border-border bg-muted/40 px-2 py-1.5 text-center text-[11px] font-semibold text-muted-foreground"
                >
                  {dayName}
                </div>
              ))}
              {monthGridCells.map((cell, idx) => {
                const isToday = Boolean(cell.iso && cell.iso === data?.todayDate);
                return (
                  <div
                    key={cell.iso ?? `pad-${idx}`}
                    className={`min-h-24 border-r border-b border-border p-1.5 ${
                      cell.day === null ? "bg-muted/20" : isToday ? "bg-accent/30" : "bg-card"
                    }`}
                  >
                    {cell.day !== null ? (
                      <div className="space-y-1">
                        <span
                          className={`tabular-nums inline-flex size-6 items-center justify-center rounded-full text-xs font-medium ${
                            isToday ? "bg-primary text-primary-foreground" : "text-foreground"
                          }`}
                        >
                          {cell.day}
                        </span>
                        <div className="space-y-0.5">
                          {cell.items.slice(0, 2).map((item) => (
                            <p
                              key={item.id}
                              title={item.title}
                              className="truncate rounded bg-muted px-1 py-0.5 text-[10px] font-medium text-foreground"
                            >
                              {item.title}
                            </p>
                          ))}
                          {cell.items.length > 2 ? (
                            <p className="px-1 text-[10px] text-muted-foreground">
                              +{cell.items.length - 2} more
                            </p>
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : filteredItems.length === 0 ? (
          <ParentEmptyState
            title="No events scheduled"
            description="There are no holidays, examinations, or meetings matching this filter."
          />
        ) : (
          <ul className="divide-y divide-border">
            {filteredItems.map((item) => {
              const rangeLabel =
                item.startDate === item.endDate
                  ? formatParentDate(item.startDate, locale)
                  : `${formatParentDate(item.startDate, locale)} – ${formatParentDate(item.endDate, locale)}`;
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="tabular-nums w-24 shrink-0 pt-0.5 text-xs font-medium text-muted-foreground">
                      {rangeLabel}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                      {item.subtitle ? (
                        <p className="truncate text-xs text-muted-foreground">{item.subtitle}</p>
                      ) : null}
                    </div>
                  </div>
                  <ParentStatusIndicator label={kindLabel(item.kind)} tone={kindTone(item.kind)} />
                </li>
              );
            })}
          </ul>
        )}
      </ParentSection>
    </div>
  );
}
