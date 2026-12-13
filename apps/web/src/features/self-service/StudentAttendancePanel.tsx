"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import { portalApi } from "@arclivo/api-client";

type AttendanceData = {
  recordedDays: number;
  unmarkedDays: number;
  counts: Record<string, number>;
  recent: Array<{ id: string; date: string; status: string; isLate: boolean }>;
};

export function StudentAttendancePanel() {
  const [data, setData] = useState<AttendanceData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    void portalApi
      .get<AttendanceData>("/api/v1/school/self-service/student/attendance", {
        signal: controller.signal,
      })
      .then(setData)
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : "Attendance could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Attendance</CardTitle>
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
        {data ? (
          <>
            <p className="text-sm">
              {data.recordedDays} recorded days · {data.unmarkedDays} unmarked days
            </p>
            <ul className="flex flex-wrap gap-2 text-xs" aria-label="Attendance status totals">
              {Object.entries(data.counts).map(([status, count]) => (
                <li key={status} className="border-border rounded-md border px-2 py-1">
                  {status.replaceAll("_", " ")}: {count}
                </li>
              ))}
            </ul>
            {data.recent.length ? (
              <ol className="divide-border divide-y" aria-label="Recent attendance">
                {data.recent.slice(0, 10).map((item) => (
                  <li key={item.id} className="flex justify-between gap-3 py-2 text-sm">
                    <time dateTime={item.date}>{item.date}</time>
                    <span>
                      {item.status.replaceAll("_", " ")}
                      {item.isLate ? " · Late" : ""}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-muted-foreground text-sm">
                No attendance has been recorded for this academic session.
              </p>
            )}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
