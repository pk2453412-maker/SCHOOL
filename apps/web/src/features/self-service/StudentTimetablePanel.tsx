"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import { portalApi } from "@arclivo/api-client";

type Slot = {
  id: string;
  start_time: string;
  end_time: string;
  subject_name: string;
  teacher_name: string;
  room_code: string | null;
  activeOverride: {
    override_type: string;
    new_start_time: string | null;
    new_end_time: string | null;
    substitute_teacher_name: string | null;
    reason: string;
  } | null;
};

type Schedule = {
  date: string;
  className: string | null;
  sectionName: string | null;
  slots: Slot[];
};

function getToday() {
  const today = new Date();
  const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
}

export function StudentTimetablePanel() {
  const [date, setDate] = useState(getToday);
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) setLoading(true);
    });
    void portalApi
      .get<{ timetable: Schedule }>(
        `/api/v1/school/self-service/student/timetable?date=${encodeURIComponent(date)}`,
        {
          signal: controller.signal,
        },
      )
      .then((payload) => {
        setSchedule(payload.timetable);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : "Timetable could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [date]);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle>My timetable</CardTitle>
        <label className="grid gap-1 text-xs">
          <span className="text-muted-foreground">Day</span>
          <input
            aria-label="Timetable date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="border-input bg-background min-h-9 rounded-md border px-2 text-sm"
          />
        </label>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p role="status" className="text-muted-foreground text-sm">
            Loading published timetable…
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        ) : null}
        {!loading && schedule && !schedule.slots.length ? (
          <p className="text-muted-foreground text-sm">
            {schedule.className
              ? "No published classes are scheduled for this day."
              : "No active class enrollment is available for this session."}
          </p>
        ) : null}
        <ol className="divide-border divide-y">
          {schedule?.slots.map((slot) => {
            const override = slot.activeOverride;
            const cancelled = override?.override_type === "CANCELLED";
            return (
              <li key={slot.id} className="flex flex-wrap justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium">
                    {slot.subject_name}
                    {cancelled ? " · Cancelled" : ""}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {override?.substitute_teacher_name ?? slot.teacher_name}
                    {slot.room_code ? ` · Room ${slot.room_code}` : ""}
                  </p>
                  {override && !cancelled ? (
                    <p className="text-muted-foreground text-xs">Updated: {override.reason}</p>
                  ) : null}
                </div>
                <time className="text-muted-foreground text-sm">
                  {cancelled
                    ? "Cancelled"
                    : `${override?.new_start_time ?? slot.start_time}–${override?.new_end_time ?? slot.end_time}`}
                </time>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
