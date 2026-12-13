"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import { portalApi } from "@arclivo/api-client";

type Attendance = {
  month: string;
  daysRecorded: number;
  counts: Record<string, number>;
  days: Array<{
    id: string;
    date: string;
    status: string;
    checkInAt: string | null;
    checkOutAt: string | null;
    workedMinutes: number;
    lateMinutes: number;
    incompleteCheckout: boolean;
  }>;
};

export function EmployeeAttendancePanel() {
  const [attendance, setAttendance] = useState<Attendance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const month = new Date().toISOString().slice(0, 7);

  useEffect(() => {
    const controller = new AbortController();
    void portalApi
      .get<{ attendance: Attendance }>(
        `/api/v1/school/self-service/employee/attendance?month=${encodeURIComponent(month)}`,
        { signal: controller.signal },
      )
      .then((payload) => setAttendance(payload.attendance))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : "Attendance could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [month]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>My attendance · {month}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <p role="status" className="text-muted-foreground text-sm">
            Loading your attendance…
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        ) : null}
        {attendance ? (
          <>
            <p className="text-sm">{attendance.daysRecorded} recorded days</p>
            <ul className="flex flex-wrap gap-2 text-xs" aria-label="Attendance totals">
              {Object.entries(attendance.counts).map(([status, count]) => (
                <li key={status} className="border-border rounded-md border px-2 py-1">
                  {status.replaceAll("_", " ")}: {count}
                </li>
              ))}
            </ul>
            {attendance.days.length ? (
              <ol className="divide-border divide-y" aria-label="Attendance by date">
                {attendance.days.map((day) => (
                  <li key={day.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                    <time dateTime={day.date}>{day.date}</time>
                    <span>
                      {day.status.replaceAll("_", " ")}
                      {day.incompleteCheckout ? " · Incomplete checkout" : ""}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-muted-foreground text-sm">
                No attendance has been recorded for this month.
              </p>
            )}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
