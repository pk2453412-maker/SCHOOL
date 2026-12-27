"use client";
import { parentMonthCells, studentSchoolDate } from "@arclivo/portal-core";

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
  const { activeChild, parentContext } = useParentContext();
  const today = studentSchoolDate(new Date(), parentContext?.schoolTimezone);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState<string | null>(null);
  const [view, setView] = useState<"agenda" | "month">("agenda");
  const [filter, setFilter] = useState<"ALL" | CalendarItem["kind"]>("ALL");
  const [data, setData] = useState<CalendarPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const retry = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    if (!activeChild?.id) return;
    const controller = new AbortController();
    const { signal } = controller;

    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setLoading(true);
      setError(false);
      const params = new URLSearchParams({ month });
      params.set("studentId", activeChild.id);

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

  const monthGridCells = parentMonthCells(month, filteredItems);
  const agenda = day
    ? (monthGridCells.find((cell) => cell.iso === day)?.items ?? [])
    : filteredItems;
  if (!activeChild) return <ParentEmptyState title={t("No child selected")} />;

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
            <div
              className="border-border bg-card inline-flex rounded-md border p-0.5"
              role="group"
              aria-label="Calendar view"
            >
              <button
                type="button"
                onClick={() => setView("agenda")}
                aria-pressed={view === "agenda"}
                className={`inline-flex min-h-8 items-center gap-1 rounded px-2.5 text-xs font-medium ${
                  view === "agenda"
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:text-foreground"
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
                  view === "month"
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:text-foreground"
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
            onClick={() => {
              setDay(null);
              setMonth(shiftMonth(month, -1));
            }}
            aria-label="Previous month"
            className="border-border bg-card text-foreground hover:bg-muted inline-flex size-9 items-center justify-center rounded-md border"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <span className="text-foreground min-w-36 text-center text-sm font-semibold">
            {monthLabel(month, locale)}
          </span>
          <button
            type="button"
            onClick={() => {
              setDay(null);
              setMonth(shiftMonth(month, 1));
            }}
            aria-label="Next month"
            className="border-border bg-card text-foreground hover:bg-muted inline-flex size-9 items-center justify-center rounded-md border"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setMonth(today.slice(0, 7));
              setDay(today);
            }}
            className="border-border bg-card text-foreground hover:bg-muted ml-1 inline-flex min-h-9 items-center rounded-md border px-3 text-xs font-medium"
          >
            Today
          </button>
        </div>

        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Filter calendar by category"
        >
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

      {day && view === "agenda" && (
        <button
          type="button"
          className="bg-accent text-accent-foreground rounded-md px-3 py-2 text-sm font-medium"
          onClick={() => setDay(null)}
        >
          {day} · {t("Show full month")} ×
        </button>
      )}
      <ParentSection
        title={monthLabel(month, locale)}
        meta={`${view === "agenda" ? agenda.length : filteredItems.length} scheduled items`}
      >
        {loading ? (
          <ParentSkeleton rows={5} />
        ) : error ? (
          <ParentErrorState
            message="Could not load calendar events for this month."
            onRetry={retry}
          />
        ) : view === "month" ? (
          <div>
            <div className="border-border grid grid-cols-7 border-t border-l">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((dayName) => (
                <div
                  key={dayName}
                  className="border-border bg-muted/40 text-muted-foreground border-r border-b px-2 py-1.5 text-center text-[11px] font-semibold"
                >
                  {dayName}
                </div>
              ))}
              {monthGridCells.map((cell, idx) => {
                const isToday = Boolean(cell.iso && cell.iso === data?.todayDate);
                return (
                  <button
                    type="button"
                    disabled={!cell.iso}
                    aria-label={
                      cell.iso
                        ? cell.iso + " · " + cell.items.length + " " + t("events")
                        : undefined
                    }
                    aria-pressed={Boolean(day && day === cell.iso)}
                    onClick={() => {
                      setDay(cell.iso);
                      setView("agenda");
                    }}
                    key={cell.iso ?? `pad-${idx}`}
                    className={`border-border aria-pressed:ring-primary min-h-12 min-w-0 border-r border-b p-1 aria-pressed:ring-2 aria-pressed:ring-inset sm:min-h-24 sm:p-1.5 ${
                      cell.day === null ? "bg-muted/20" : isToday ? "bg-accent/30" : "bg-card"
                    }`}
                  >
                    {cell.day !== null ? (
                      <div className="space-y-1">
                        <span
                          className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-medium tabular-nums ${
                            isToday ? "bg-primary text-primary-foreground" : "text-foreground"
                          }`}
                        >
                          {cell.day}
                        </span>
                        {cell.items.length > 0 && (
                          <span className="bg-primary mx-auto block size-1.5 rounded-full sm:hidden" />
                        )}
                        <div className="hidden space-y-0.5 sm:block">
                          {cell.items.slice(0, 2).map((item) => (
                            <p
                              key={item.id}
                              title={item.title}
                              className="bg-muted text-foreground truncate rounded px-1 py-0.5 text-[10px] font-medium"
                            >
                              {item.title}
                            </p>
                          ))}
                          {cell.items.length > 2 ? (
                            <p className="text-muted-foreground px-1 text-[10px]">
                              +{cell.items.length - 2} more
                            </p>
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : agenda.length === 0 ? (
          <ParentEmptyState
            title="No events scheduled"
            description="There are no holidays, examinations, or meetings matching this filter."
          />
        ) : (
          <ul className="divide-border divide-y">
            {agenda.map((item) => {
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
                    <span className="text-muted-foreground w-24 shrink-0 pt-0.5 text-xs font-medium tabular-nums">
                      {rangeLabel}
                    </span>
                    <div className="min-w-0">
                      <p className="text-foreground truncate text-sm font-medium">{item.title}</p>
                      {item.subtitle ? (
                        <p className="text-muted-foreground truncate text-xs">{item.subtitle}</p>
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
