"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import { portalApi } from "@arclivo/api-client";

type ChildAttendance = {
  studentId: string;
  studentName: string;
  admissionNumber: string;
  daysRecorded: number;
  percentage:
    | {
        status: "AVAILABLE";
        percentage: number;
        eligibleDays: number;
        unmarkedDays: number;
        isProvisional: boolean;
      }
    | { status: "UNAVAILABLE"; reason: string; eligibleDays: number; unmarkedDays: number };
  days: Array<{ date: string; status: string; isLate: boolean }>;
};

function localMonth() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 7);
}

export function ParentAttendancePanel() {
  const [month, setMonth] = useState(localMonth);
  const [children, setChildren] = useState<ChildAttendance[]>([]);
  const [availableChildren, setAvailableChildren] = useState<
    Array<{ studentId: string; studentName: string; admissionNumber: string }>
  >([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setLoading(true);
      setChildren([]);
    });
    const query = new URLSearchParams({ month });
    if (selectedStudentId) query.set("studentId", selectedStudentId);
    void portalApi
      .get<{
        children: ChildAttendance[];
        availableChildren: Array<{
          studentId: string;
          studentName: string;
          admissionNumber: string;
        }>;
      }>(`/api/v1/school/self-service/parent/attendance?${query.toString()}`, {
        signal: controller.signal,
      })
      .then((payload) => {
        setChildren(Array.isArray(payload.children) ? payload.children : []);
        setAvailableChildren(
          Array.isArray(payload.availableChildren) ? payload.availableChildren : [],
        );
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : "Attendance could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [month, selectedStudentId]);

  return (
    <section className="space-y-4" aria-label="Verified children's attendance">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="grid gap-1 text-sm">
          Child
          <select
            aria-label="Child"
            value={selectedStudentId}
            onChange={(event) => setSelectedStudentId(event.target.value)}
            className="border-input bg-background min-h-10 min-w-56 rounded-md border px-3"
          >
            <option value="">All children with attendance access</option>
            {availableChildren.map((child) => (
              <option key={child.studentId} value={child.studentId}>
                {child.studentName} — {child.admissionNumber}
              </option>
            ))}
          </select>
        </label>
        <label className="grid max-w-48 gap-1 text-sm">
          Month
          <input
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            className="border-input bg-background min-h-10 rounded-md border px-3"
          />
        </label>
      </div>
      {loading ? (
        <p role="status" className="text-muted-foreground text-sm">
          Loading authorized attendance…
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      ) : null}
      {!loading && !error && children.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No verified child relationships include attendance access.
        </p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {children.map((child) => (
          <Card key={child.studentId}>
            <CardHeader>
              <CardTitle className="text-base">{child.studentName}</CardTitle>
              <p className="text-muted-foreground text-xs">{child.admissionNumber}</p>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm">
                {child.percentage.status === "AVAILABLE"
                  ? `${child.percentage.percentage}% attendance${child.percentage.isProvisional ? " · provisional" : ""}`
                  : child.percentage.reason}
              </p>
              {child.percentage.status === "AVAILABLE" && child.percentage.unmarkedDays > 0 ? (
                <p className="text-muted-foreground text-xs">
                  {child.percentage.unmarkedDays} instructional day(s) are still unmarked.
                </p>
              ) : null}
              {child.days.length ? (
                <ol
                  className="divide-border divide-y"
                  aria-label={`${child.studentName} attendance by date`}
                >
                  {child.days.map((day) => (
                    <li key={day.date} className="flex justify-between gap-2 py-2 text-xs">
                      <time dateTime={day.date}>{day.date}</time>
                      <span>
                        {day.status.replaceAll("_", " ")}
                        {day.isLate ? " · Late" : ""}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-muted-foreground text-xs">
                  No attendance records for this month.
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
