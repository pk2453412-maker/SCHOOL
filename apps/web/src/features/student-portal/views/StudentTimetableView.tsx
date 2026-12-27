"use client";

import { studentSchoolDate } from "@arclivo/portal-core";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, ClipboardList, MapPin, User } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import {
  formatMinutesToTime,
  formatReadableDate,
  formatShortDate,
  formatStudentTime,
} from "../student-portal-config";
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
import type { DashboardTimetableSlot } from "../StudentDashboardWidgets";

type ExtendedSlot = DashboardTimetableSlot & {
  subjectId?: string | null;
  teacherId?: string | null;
};

type ExamSlot = {
  id: string;
  examinationName: string;
  subjectName: string;
  startMinute: number;
  endMinute: number;
  roomName: string | null;
  roomCode: string | null;
};

type DayPayload = {
  date: string;
  weekday: number;
  isHoliday: boolean;
  holidayTitle: string | null;
  isWeekend: boolean;
  slots: ExtendedSlot[];
  examSchedules?: ExamSlot[];
};

type TimetablePayload = DayPayload & {
  timezone: string;
  currentTime: string;
  currentMinutesOfDay?: number;
  className: string | null;
  sectionName: string | null;
  weekDays: DayPayload[];
};

type ClassRelatedHomework = {
  id: string;
  title: string;
  dueAt?: string | null;
  subject?: { id?: string; name: string } | null;
};

type ClassRelatedMaterial = {
  id: string;
  title: string;
  subjectId?: string;
  subjectName?: string;
  streamUrl?: string | null;
  externalUrl?: string | null;
};

function shiftIso(dateIso: string, deltaDays: number): string {
  const d = new Date(`${dateIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function StudentTimetableView() {
  const { t, locale } = useStudentT();
  const [requestedDate, setDate] = useState("");
  const [mode, setMode] = useState<"day" | "week">("day");
  const [data, setData] = useState<TimetablePayload | null>(null);
  const date = requestedDate || data?.date || "";
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<ExtendedSlot | null>(null);
  const [relatedCache, setRelatedCache] = useState<{
    loaded: boolean;
    homework: ClassRelatedHomework[];
    materials: ClassRelatedMaterial[];
  }>({ loaded: false, homework: [], materials: [] });

  const load = useCallback(async (targetDate: string, signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await portalApi.get<{ timetable: TimetablePayload }>(
        `/api/v1/school/self-service/student/timetable${targetDate ? `?date=${encodeURIComponent(targetDate)}` : ""}`,
        { signal },
      );
      if (!signal?.aborted) setData(payload.timetable);
    } catch (cause) {
      if (signal?.aborted) return;
      setError(cause instanceof Error ? cause.message : "Could not load timetable.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(requestedDate, controller.signal);
    });
    return () => controller.abort();
  }, [requestedDate, load]);

  const openClassDetail = useCallback(
    (slot: ExtendedSlot) => {
      if (slot.isBreak) return;
      setSelectedSlot(slot);
      if (relatedCache.loaded) return;
      void Promise.allSettled([
        portalApi.get<{ assignments?: ClassRelatedHomework[] }>("/api/v1/school/self-service/student/homework"),
        portalApi.get<{ materials?: ClassRelatedMaterial[] }>("/api/v1/school/self-service/student/academics"),
      ]).then(([hwRes, acadRes]) => {
        setRelatedCache({
          loaded: true,
          homework: hwRes.status === "fulfilled" && Array.isArray(hwRes.value.assignments) ? hwRes.value.assignments : [],
          materials: acadRes.status === "fulfilled" && Array.isArray(acadRes.value.materials) ? acadRes.value.materials : [],
        });
      });
    },
    [relatedCache.loaded],
  );

  const visibleWeekDays = useMemo(() => {
    const days = data?.weekDays ?? [];
    const nonWeekendWithSlots = days.filter((d) => d.weekday !== 0 || d.slots.length > 0 || (d.examSchedules?.length ?? 0) > 0);
    return nonWeekendWithSlots.length > 0 ? nonWeekendWithSlots : days;
  }, [data?.weekDays]);

  const gridTimeRows = useMemo(() => {
    const map = new Map<string, { startMinute: number; endMinute: number; startTime: string; endTime: string; label: string; isBreak: boolean }>();
    for (const day of visibleWeekDays) {
      for (const slot of day.slots) {
        const key = `${slot.startMinute}-${slot.endMinute}`;
        if (!map.has(key)) {
          map.set(key, {
            startMinute: slot.startMinute,
            endMinute: slot.endMinute,
            startTime: slot.startTime,
            endTime: slot.endTime,
            label: slot.isBreak ? slot.subjectName : slot.periodLabel,
            isBreak: slot.isBreak,
          });
        }
      }
    }
    return [...map.values()].sort((a, b) => a.startMinute - b.startMinute);
  }, [visibleWeekDays]);

  const classLabel = data?.className
    ? `${data.className}${data.sectionName ? ` ${data.sectionName}` : ""}`
    : undefined;

  const selectedHomework = useMemo(() => {
    if (!selectedSlot) return [];
    return relatedCache.homework.filter((hw) => {
      if (selectedSlot.subjectId && hw.subject?.id) return hw.subject.id === selectedSlot.subjectId;
      return hw.subject?.name?.toLowerCase() === selectedSlot.subjectName.toLowerCase();
    });
  }, [selectedSlot, relatedCache.homework]);

  const selectedMaterials = useMemo(() => {
    if (!selectedSlot) return [];
    return relatedCache.materials.filter((m) => {
      if (selectedSlot.subjectId && m.subjectId) return m.subjectId === selectedSlot.subjectId;
      return m.subjectName?.toLowerCase() === selectedSlot.subjectName.toLowerCase();
    });
  }, [selectedSlot, relatedCache.materials]);

  return (
    <div className="space-y-5">
      <StudentPageHeader
        title={t("Timetable")}
        subtitle={
          classLabel
            ? `Published class schedule for ${classLabel}`
            : "Published schedule for your active enrollment."
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!date}
              onClick={() => setDate(shiftIso(date, mode === "week" ? -7 : -1))}
              aria-label="Previous"
              className="inline-flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <input
              type="date"
              aria-label="Select timetable date"
              value={date}
              onChange={(e) => {
                if (e.currentTarget.value) setDate(e.currentTarget.value);
              }}
              className="h-9 rounded-md border border-input bg-card px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            />
            <button
              type="button"
              disabled={!date}
              onClick={() => setDate(shiftIso(date, mode === "week" ? 7 : 1))}
              aria-label="Next"
              className="inline-flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => requestedDate ? setDate("") : void load("")}
              className="inline-flex h-9 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              Today
            </button>
          </div>
        }
      />

      <StudentTabs
        label="Timetable view mode"
        value={mode}
        onChange={setMode}
        items={[
          { value: "day", label: "Day view" },
          { value: "week", label: "Weekly schedule" },
        ]}
      />

      {loading ? (
        <div data-slot="surface" className="rounded-[10px] border border-border bg-card p-5">
          <StudentSkeleton rows={6} />
        </div>
      ) : error ? (
        <StudentErrorState message={error} onRetry={() => void load(requestedDate)} />
      ) : mode === "day" ? (
        <div className="space-y-4">
          {data?.examSchedules && data.examSchedules.length > 0 ? (
            <StudentSection title="Examinations scheduled today">
              <ul className="divide-y divide-border">
                {data.examSchedules.map((ex) => (
                  <li key={ex.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{ex.subjectName}</p>
                      <p className="text-xs text-muted-foreground">
                        {ex.examinationName}
                        {ex.roomName || ex.roomCode ? ` · ${ex.roomName ?? ex.roomCode}` : ""}
                      </p>
                    </div>
                    <span className="tabular-nums text-xs font-medium text-[var(--warning)]">
                      {formatMinutesToTime(ex.startMinute)} – {formatMinutesToTime(ex.endMinute)}
                    </span>
                  </li>
                ))}
              </ul>
            </StudentSection>
          ) : null}

          <StudentSection
            title={data ? formatReadableDate(data.date, locale) : date}
            meta={
              data?.isHoliday
                ? data.holidayTitle ?? "Holiday"
                : data?.isWeekend
                  ? "Weekend"
                  : `${(data?.slots ?? []).filter((s) => !s.isBreak).length} periods · Click any class for details`
            }
          >
            {data?.isHoliday ? (
              <StudentEmptyState
                title={data.holidayTitle ?? "School closed"}
                description="No regular classes are scheduled on this holiday."
              />
            ) : !data || data.slots.length === 0 ? (
              <StudentEmptyState
                title={t("No classes today")}
                description={
                  data?.isWeekend
                    ? "Weekend — no regular classes scheduled."
                    : "No published classes are scheduled for this date."
                }
              />
            ) : (
              <ol className="divide-y divide-border">
                {data.slots.map((slot) => {
                  const cancelled = slot.activeOverride?.overrideType === "CANCELLED";
                  if (slot.isBreak) {
                    return (
                      <li
                        key={slot.id}
                        className="flex items-center justify-between gap-3 py-2.5 text-xs text-muted-foreground"
                      >
                        <span className="tabular-nums w-32 shrink-0 font-medium">
                          {formatStudentTime(slot.startTime)} – {formatStudentTime(slot.endTime)}
                        </span>
                        <span className="flex-1 italic">{slot.subjectName}</span>
                      </li>
                    );
                  }
                  return (
                    <li key={slot.id} className="py-1 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() => openClassDetail(slot)}
                        className={`flex w-full flex-col gap-2 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:flex-row sm:items-center sm:justify-between ${
                          slot.isCurrentPeriod ? "bg-[var(--accent)]/60" : ""
                        }`}
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <div className="tabular-nums w-20 shrink-0 pt-0.5 text-xs">
                            <p className="font-semibold text-foreground">{formatStudentTime(slot.startTime)}</p>
                            <p className="text-muted-foreground">{formatStudentTime(slot.endTime)}</p>
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                aria-hidden="true"
                                className="size-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: slot.colorHex || "var(--primary)" }}
                              />
                              <p
                                className={`truncate text-sm font-semibold ${
                                  cancelled ? "text-muted-foreground line-through" : "text-foreground"
                                }`}
                              >
                                {slot.subjectName}
                              </p>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 pl-4 text-xs text-muted-foreground">
                              {slot.teacherName ? (
                                <span className="inline-flex items-center gap-1">
                                  <User className="size-3" aria-hidden="true" />
                                  {slot.teacherName}
                                </span>
                              ) : null}
                              {slot.roomName || slot.roomCode ? (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="size-3" aria-hidden="true" />
                                  {slot.roomName ?? slot.roomCode}
                                </span>
                              ) : null}
                              {slot.activeOverride?.reason ? (
                                <span className="text-[var(--warning)]">{slot.activeOverride.reason}</span>
                              ) : null}
                            </div>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 pl-23 sm:pl-0">
                          {cancelled ? (
                            <StatusIndicator label="Cancelled" tone="error" />
                          ) : slot.isCurrentPeriod ? (
                            <StatusIndicator label={t("Current period")} tone="success" />
                          ) : slot.activeOverride?.overrideType === "SUBSTITUTE" ? (
                            <StatusIndicator label="Substitute" tone="warning" />
                          ) : (
                            <span className="text-xs text-muted-foreground">{slot.periodLabel}</span>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </StudentSection>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Desktop Weekly Grid */}
          {gridTimeRows.length > 0 ? (
            <div
              data-slot="surface"
              className="hidden overflow-x-auto rounded-[10px] border border-border bg-card lg:block"
            >
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-[var(--student-surface-subtle)]">
                    <th className="w-28 px-3 py-2.5 font-semibold text-muted-foreground">Time</th>
                    {visibleWeekDays.map((day) => {
                      const active = day.date === data?.date;
                      return (
                        <th
                          key={day.date}
                          className={`border-l border-border px-3 py-2.5 font-semibold ${
                            active ? "bg-[var(--accent)]/60 text-[var(--accent-foreground)]" : "text-foreground"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setDate(day.date);
                              setMode("day");
                            }}
                            className="text-left hover:underline"
                          >
                            <span className="block">{WEEKDAY_SHORT[day.weekday]}</span>
                            <span className="font-normal text-muted-foreground">
                              {formatShortDate(day.date, locale)}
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
                        <tr key={`${row.startMinute}-${row.endMinute}`} className="bg-muted/35 text-muted-foreground">
                          <td className="tabular-nums px-3 py-2 font-medium">
                            {formatStudentTime(row.startTime)}
                          </td>
                          <td colSpan={visibleWeekDays.length} className="border-l border-border px-3 py-2 italic">
                            {row.label} ({formatStudentTime(row.startTime)} – {formatStudentTime(row.endTime)})
                          </td>
                        </tr>
                      );
                    }
                    return (
                      <tr key={`${row.startMinute}-${row.endMinute}`}>
                        <td className="tabular-nums px-3 py-2.5 align-top font-medium text-muted-foreground">
                          <div className="text-foreground">{formatStudentTime(row.startTime)}</div>
                          <div>{formatStudentTime(row.endTime)}</div>
                        </td>
                        {visibleWeekDays.map((day) => {
                          const cell = day.slots.find(
                            (s) => !s.isBreak && s.startMinute === row.startMinute && s.endMinute === row.endMinute,
                          );
                          return (
                            <td key={day.date} className="border-l border-border p-1.5 align-top">
                              {day.isHoliday ? (
                                <span className="block px-1.5 py-1 text-[11px] text-muted-foreground">Holiday</span>
                              ) : cell ? (
                                <button
                                  type="button"
                                  onClick={() => openClassDetail(cell)}
                                  className={`block w-full rounded-md border-l-2 bg-[var(--student-surface-subtle)] px-2 py-1.5 text-left transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                                    cell.activeOverride?.overrideType === "CANCELLED" ? "opacity-55" : ""
                                  }`}
                                  style={{ borderLeftColor: cell.colorHex || "var(--primary)" }}
                                >
                                  <p className="truncate font-semibold text-foreground">{cell.subjectName}</p>
                                  <p className="truncate text-[11px] text-muted-foreground">
                                    {[cell.teacherName, cell.roomCode ?? cell.roomName].filter(Boolean).join(" · ")}
                                  </p>
                                </button>
                              ) : (
                                <span className="block px-1.5 py-1 text-muted-foreground/40">—</span>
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
              const teaching = day.slots.filter((s) => !s.isBreak);
              const isSelected = day.date === data?.date;
              return (
                <section
                  key={day.date}
                  data-slot="surface"
                  className={`min-w-0 rounded-[10px] border bg-card ${
                    isSelected ? "border-primary/50" : "border-border"
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                    <p className="text-sm font-semibold text-foreground">
                      {WEEKDAY_SHORT[day.weekday]} · {formatShortDate(day.date, locale)}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setDate(day.date);
                        setMode("day");
                      }}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Open day
                    </button>
                  </div>
                  <div className="p-3.5">
                    {day.isHoliday ? (
                      <p className="text-xs text-muted-foreground">Holiday: {day.holidayTitle ?? "Closed"}</p>
                    ) : day.isWeekend ? (
                      <p className="text-xs text-muted-foreground">Weekend</p>
                    ) : teaching.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No classes scheduled</p>
                    ) : (
                      <ul className="divide-y divide-border">
                        {teaching.map((slot) => (
                          <li key={slot.id} className="py-1.5 first:pt-0 last:pb-0">
                            <button
                              type="button"
                              onClick={() => openClassDetail(slot)}
                              className="flex w-full items-center justify-between gap-2 text-left text-xs hover:text-primary"
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span
                                  aria-hidden="true"
                                  className="size-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: slot.colorHex || "var(--primary)" }}
                                />
                                <span className="truncate font-medium text-foreground">{slot.subjectName}</span>
                              </span>
                              <span className="tabular-nums shrink-0 text-muted-foreground">
                                {formatStudentTime(slot.startTime)}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>
              );
            })}
          </div>

          {gridTimeRows.length === 0 ? (
            <div data-slot="surface" className="rounded-[10px] border border-border bg-card p-5">
              <StudentEmptyState
                title="No weekly schedule published"
                description="Your class timetable will appear here once published by your school."
              />
            </div>
          ) : null}
        </div>
      )}

      {/* Class Detail Drawer */}
      <Sheet open={Boolean(selectedSlot)} onOpenChange={(open) => { if (!open) setSelectedSlot(null); }}>
        <SheetContent side="right" className="student-theme w-[min(24rem,92vw)] gap-0 p-0">
          {selectedSlot ? (
            <div className="flex h-full flex-col">
              <div className="border-b border-border px-5 py-4">
                <SheetTitle className="pr-6 text-lg font-semibold text-foreground">
                  {selectedSlot.subjectName}
                </SheetTitle>
                <p className="tabular-nums mt-0.5 text-xs text-muted-foreground">
                  {formatStudentTime(selectedSlot.startTime)} – {formatStudentTime(selectedSlot.endTime)} ·{" "}
                  {selectedSlot.periodLabel}
                </p>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto p-5 text-sm">
                <dl className="grid grid-cols-2 gap-3 border-b border-border pb-4 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Teacher</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {selectedSlot.teacherName ?? "Assigned faculty"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Classroom</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {selectedSlot.roomName ?? selectedSlot.roomCode ?? "TBA"}
                    </dd>
                  </div>
                </dl>

                {selectedSlot.activeOverride ? (
                  <div className="rounded-md border border-[var(--warning)]/30 bg-[var(--warning)]/10 p-3 text-xs">
                    <p className="font-semibold text-foreground">
                      Schedule update: {selectedSlot.activeOverride.overrideType}
                    </p>
                    <p className="mt-0.5 text-muted-foreground">{selectedSlot.activeOverride.reason}</p>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    <ClipboardList className="size-3.5" aria-hidden="true" />
                    Related homework
                  </h3>
                  {selectedHomework.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No published homework for this subject.</p>
                  ) : (
                    <ul className="divide-y divide-border rounded-md border border-border">
                      {selectedHomework.slice(0, 4).map((hw) => (
                        <li key={hw.id} className="px-3 py-2 text-xs">
                          <Link href="/portal/student/homework" className="font-medium text-foreground hover:text-primary">
                            {hw.title}
                          </Link>
                          {hw.dueAt ? (
                            <p className="text-muted-foreground">Due {formatShortDate(studentSchoolDate(hw.dueAt, data?.timezone), locale)}</p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    <BookOpen className="size-3.5" aria-hidden="true" />
                    Learning resources
                  </h3>
                  {selectedMaterials.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No published resources for this subject yet.</p>
                  ) : (
                    <ul className="divide-y divide-border rounded-md border border-border">
                      {selectedMaterials.slice(0, 4).map((mat) => (
                        <li key={mat.id} className="px-3 py-2 text-xs">
                          <a
                            href={mat.streamUrl ?? mat.externalUrl ?? "/portal/student/learning"}
                            target={mat.externalUrl && !mat.streamUrl ? "_blank" : undefined}
                            rel={mat.externalUrl && !mat.streamUrl ? "noopener noreferrer" : undefined}
                            className="font-medium text-foreground hover:text-primary"
                          >
                            {mat.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {selectedSlot.subjectId ? (
                  <Link
                    href={`/portal/student/subjects/${encodeURIComponent(selectedSlot.subjectId)}`}
                    onClick={() => setSelectedSlot(null)}
                    className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    Open subject workspace
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
