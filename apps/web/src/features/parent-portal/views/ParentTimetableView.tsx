"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, List } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { useParentContext } from "../ParentContextProvider";
import {
  ParentEmptyState,
  ParentErrorState,
  ParentPageHeader,
  ParentSection,
  ParentSkeleton,
  ParentStatusIndicator,
  useParentT,
} from "../ParentPrimitives";

type SlotItem = {
  id: string;
  periodOrder: number;
  periodLabel: string;
  isBreak: boolean;
  startTime: string;
  endTime: string;
  subjectId: string | null;
  subjectName: string;
  subjectCode: string;
  teacherName: string | null;
  roomName: string | null;
  isCancelled: boolean;
  overrideReason: string | null;
  isCurrentPeriod: boolean;
};

type DayItem = {
  dateIso: string;
  weekday: number;
  isHoliday: boolean;
  holidayTitle: string | null;
  isWeekend: boolean;
  slots: SlotItem[];
};

type TimetablePayload = {
  dateIso: string;
  todayDate: string;
  className: string | null;
  sectionName: string | null;
  isHoliday: boolean;
  holidayTitle: string | null;
  isWeekend: boolean;
  slots: SlotItem[];
  weekDays: DayItem[];
};

function addDaysIso(iso: string, delta: number): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function formatDayShort(iso: string, locale: string): { weekday: string; day: string } {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  return {
    weekday: new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(d),
    day: new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(d),
  };
}

export function ParentTimetableView() {
  const { t, locale } = useParentT();
  const { activeChild } = useParentContext();
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [viewMode, setViewMode] = useState<"day" | "week">("day");
  const [data, setData] = useState<TimetablePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const retry = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    if (!activeChild || !activeChild.permissions.academics) {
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
      const params = new URLSearchParams({ studentId: activeChild.id });
      if (selectedDate) params.set("date", selectedDate);

      portalApi
        .get<TimetablePayload>(`/api/v1/school/self-service/parent/timetable?${params.toString()}`, { signal })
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
  }, [activeChild, selectedDate, reloadTick]);

  const effectiveDate = selectedDate || data?.dateIso || "";
  const weekDays = useMemo(() => data?.weekDays ?? [], [data?.weekDays]);

  const distinctTimes = useMemo(() => {
    const map = new Map<string, { startTime: string; endTime: string; isBreak: boolean; label: string }>();
    for (const day of weekDays) {
      for (const slot of day.slots) {
        const key = `${slot.startTime}-${slot.endTime}`;
        if (!map.has(key)) {
          map.set(key, {
            startTime: slot.startTime,
            endTime: slot.endTime,
            isBreak: slot.isBreak,
            label: slot.periodLabel,
          });
        }
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [weekDays]);

  if (!activeChild || !activeChild.permissions.academics) {
    return (
      <div className="space-y-5">
        <ParentPageHeader title={t("Timetable")} />
        <ParentSection title="Academic access unavailable">
          <ParentEmptyState
            title="Timetable access is not enabled for this child"
            description="Contact the school office if your guardian relationship should include academic access."
          />
        </ParentSection>
      </div>
    );
  }

  const classMeta = [activeChild.name, data?.className && data?.sectionName ? `Class ${data.className}–${data.sectionName}` : activeChild.className]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-5">
      <ParentPageHeader
        title={t("Timetable")}
        subtitle={`${classMeta}${activeChild.academicSessionName ? ` · ${activeChild.academicSessionName}` : ""}`}
        action={
          <div className="inline-flex rounded-md border border-border bg-card p-0.5" role="group" aria-label="Timetable view mode">
            <button
              type="button"
              onClick={() => setViewMode("day")}
              aria-pressed={viewMode === "day"}
              className={`inline-flex min-h-8 items-center gap-1 rounded px-2.5 text-xs font-medium ${
                viewMode === "day" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="size-3.5" aria-hidden="true" />
              {t("Today")}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("week")}
              aria-pressed={viewMode === "week"}
              className={`inline-flex min-h-8 items-center gap-1 rounded px-2.5 text-xs font-medium ${
                viewMode === "week" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <CalendarDays className="size-3.5" aria-hidden="true" />
              {t("Week")}
            </button>
          </div>
        }
      />

      {/* Week navigation + day picker */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedDate(addDaysIso(effectiveDate || new Date().toISOString().slice(0, 10), -7))}
            aria-label="Previous week"
            className="inline-flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate("")}
            className="inline-flex min-h-9 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            {t("Today")}
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(addDaysIso(effectiveDate || new Date().toISOString().slice(0, 10), 7))}
            aria-label="Next week"
            className="inline-flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>

        {weekDays.length > 0 ? (
          <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Select day">
            {weekDays.map((day) => {
              const label = formatDayShort(day.dateIso, locale);
              const isSelected = day.dateIso === data?.dateIso;
              const isToday = day.dateIso === data?.todayDate;
              return (
                <button
                  key={day.dateIso}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setSelectedDate(day.dateIso);
                    setViewMode("day");
                  }}
                  className={`flex min-w-14 shrink-0 flex-col items-center rounded-md border px-2.5 py-1.5 text-center transition-colors ${
                    isSelected
                      ? "border-primary/50 bg-accent text-accent-foreground"
                      : isToday
                        ? "border-primary/25 bg-card text-foreground"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span className="text-[10px] font-semibold uppercase">{label.weekday}</span>
                  <span className="tabular-nums text-xs font-medium">{label.day.split(" ")[0]}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {loading ? (
        <ParentSection title="Schedule">
          <ParentSkeleton rows={6} />
        </ParentSection>
      ) : error ? (
        <ParentSection title="Schedule">
          <ParentErrorState message="Could not load the timetable. Please try again." onRetry={retry} />
        </ParentSection>
      ) : viewMode === "week" ? (
        <ParentSection title="Weekly Timetable" meta="Read-only schedule published by the school">
          {distinctTimes.length === 0 ? (
            <ParentEmptyState
              title="No weekly timetable published"
              description="Scheduled periods will appear here once published by the school."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/40">
                    <th className="w-28 border-r border-border px-2.5 py-2 font-semibold text-muted-foreground">
                      Time
                    </th>
                    {weekDays.map((day) => {
                      const f = formatDayShort(day.dateIso, locale);
                      const isToday = day.dateIso === data?.todayDate;
                      return (
                        <th
                          key={day.dateIso}
                          className={`border-r border-border px-2.5 py-2 font-semibold last:border-r-0 ${
                            isToday ? "bg-accent/50 text-accent-foreground" : "text-muted-foreground"
                          }`}
                        >
                          <div>{f.weekday}</div>
                          <div className="tabular-nums font-normal">{f.day}</div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {distinctTimes.map(([key, meta]) => (
                    <tr key={key}>
                      <td className="tabular-nums border-r border-border bg-muted/20 px-2.5 py-2 align-top font-medium text-muted-foreground">
                        <div>{meta.startTime}</div>
                        <div className="text-[10px]">{meta.endTime}</div>
                      </td>
                      {weekDays.map((day) => {
                        const slot = day.slots.find((s) => `${s.startTime}-${s.endTime}` === key);
                        if (day.isHoliday) {
                          return (
                            <td key={day.dateIso} className="border-r border-border px-2 py-2 align-top text-muted-foreground last:border-r-0">
                              <span className="text-[11px]">{day.holidayTitle ?? "Holiday"}</span>
                            </td>
                          );
                        }
                        if (day.isWeekend) {
                          return (
                            <td key={day.dateIso} className="border-r border-border bg-muted/15 px-2 py-2 align-top text-muted-foreground last:border-r-0">
                              <span className="text-[11px]">—</span>
                            </td>
                          );
                        }
                        if (!slot) {
                          return <td key={day.dateIso} className="border-r border-border px-2 py-2 last:border-r-0" />;
                        }
                        return (
                          <td
                            key={day.dateIso}
                            className={`border-r border-border px-2.5 py-2 align-top last:border-r-0 ${
                              slot.isCurrentPeriod
                                ? "bg-accent/50"
                                : slot.isBreak
                                  ? "bg-muted/30"
                                  : ""
                            }`}
                          >
                            <p
                              className={`font-medium ${
                                slot.isCancelled
                                  ? "text-muted-foreground line-through"
                                  : slot.isBreak
                                    ? "text-muted-foreground"
                                    : "text-foreground"
                              }`}
                            >
                              {slot.subjectName}
                            </p>
                            {!slot.isBreak ? (
                              <p className="truncate text-[11px] text-muted-foreground">
                                {[slot.teacherName, slot.roomName].filter(Boolean).join(" · ")}
                              </p>
                            ) : null}
                            {slot.isCancelled ? (
                              <span className="mt-0.5 inline-block text-[10px] font-medium text-[var(--destructive)]">
                                Cancelled
                              </span>
                            ) : null}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ParentSection>
      ) : (
        <ParentSection
          title={
            data?.dateIso
              ? new Intl.DateTimeFormat(locale, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  timeZone: "UTC",
                }).format(new Date(`${data.dateIso}T12:00:00Z`))
              : "Daily Schedule"
          }
          meta={
            data?.isHoliday
              ? data.holidayTitle ?? "School holiday"
              : data?.isWeekend
                ? "Non-working day"
                : `${(data?.slots ?? []).filter((s) => !s.isBreak).length} periods`
          }
        >
          {data?.isHoliday ? (
            <ParentEmptyState
              title={data.holidayTitle ?? "School holiday"}
              description="No regular classes are scheduled on this date."
            />
          ) : data?.isWeekend ? (
            <ParentEmptyState
              title="Weekend"
              description="No regular classes are scheduled on this date."
            />
          ) : !data || data.slots.length === 0 ? (
            <ParentEmptyState
              title="No timetable published"
              description="No classes are scheduled for this day yet."
            />
          ) : (
            <ol className="divide-y divide-border">
              {data.slots.map((slot) => (
                <li
                  key={slot.id}
                  className={`flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0 ${
                    slot.isCurrentPeriod ? "-mx-2.5 rounded-md bg-accent/50 px-2.5" : ""
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="tabular-nums w-16 shrink-0 pt-0.5 text-xs">
                      <p className="font-semibold text-foreground">{slot.startTime}</p>
                      <p className="text-[11px] text-muted-foreground">{slot.endTime}</p>
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p
                        className={`truncate text-sm font-medium ${
                          slot.isCancelled
                            ? "text-muted-foreground line-through"
                            : slot.isBreak
                              ? "text-muted-foreground"
                              : "text-foreground"
                        }`}
                      >
                        {slot.subjectName}
                      </p>
                      {!slot.isBreak ? (
                        <p className="truncate text-xs text-muted-foreground">
                          {[slot.periodLabel, slot.teacherName, slot.roomName].filter(Boolean).join(" · ")}
                        </p>
                      ) : null}
                      {slot.overrideReason ? (
                        <p className="text-xs text-[var(--warning)]">{slot.overrideReason}</p>
                      ) : null}
                    </div>
                  </div>
                  <div className="shrink-0">
                    {slot.isCancelled ? (
                      <ParentStatusIndicator label="Cancelled" tone="error" />
                    ) : slot.isCurrentPeriod ? (
                      <ParentStatusIndicator label="In progress" tone="accent" />
                    ) : slot.overrideReason ? (
                      <ParentStatusIndicator label="Updated" tone="warning" />
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </ParentSection>
      )}
    </div>
  );
}
