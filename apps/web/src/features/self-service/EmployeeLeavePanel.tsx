"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@arclivo/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import { portalApi } from "@arclivo/api-client";

type LeaveType = { id: string; name: string; allowHalfDay: boolean };
type Application = {
  id: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  calculatedDays: number;
  status: string;
  reason: string;
};

export function EmployeeLeavePanel() {
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    const payload = await portalApi.get<{ leaveTypes: LeaveType[]; applications: Application[] }>(
      "/api/v1/school/self-service/employee/leave",
      { signal },
    );
    setLeaveTypes(Array.isArray(payload.leaveTypes) ? payload.leaveTypes : []);
    setApplications(Array.isArray(payload.applications) ? payload.applications : []);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error ? cause.message : "Leave information could not be loaded.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    const form = new FormData(formElement);
    try {
      await portalApi.post<{ application: { id: string } }>(
        "/api/v1/school/self-service/employee/leave",
        {
          leaveTypeId: form.get("leaveTypeId"),
          startDate: form.get("startDate"),
          endDate: form.get("endDate"),
          unitDuration: form.get("unitDuration"),
          generalReason: form.get("generalReason"),
          handoverNotes: form.get("handoverNotes"),
        },
      );
      setNotice("Your leave request was submitted for approval.");
      formElement.reset();
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Leave request could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Apply for leave</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p role="status" className="text-muted-foreground text-sm">
              Loading leave options…
            </p>
          ) : null}
          {!loading && leaveTypes.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No active employee leave types are configured.
            </p>
          ) : null}
          {leaveTypes.length ? (
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
              <label className="grid gap-1 text-sm">
                Leave type
                <select
                  name="leaveTypeId"
                  className="border-input bg-background min-h-10 rounded-md border px-3"
                  required
                >
                  {leaveTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                Duration
                <select
                  name="unitDuration"
                  className="border-input bg-background min-h-10 rounded-md border px-3"
                >
                  <option value="FULL_DAY">Full day</option>
                  {leaveTypes.some((type) => type.allowHalfDay) ? (
                    <>
                      <option value="FIRST_HALF">First half</option>
                      <option value="SECOND_HALF">Second half</option>
                    </>
                  ) : null}
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                From
                <input
                  name="startDate"
                  type="date"
                  className="border-input bg-background min-h-10 rounded-md border px-3"
                  required
                />
              </label>
              <label className="grid gap-1 text-sm">
                To
                <input
                  name="endDate"
                  type="date"
                  className="border-input bg-background min-h-10 rounded-md border px-3"
                  required
                />
              </label>
              <label className="grid gap-1 text-sm sm:col-span-2">
                Reason
                <textarea
                  name="generalReason"
                  className="border-input bg-background min-h-20 rounded-md border px-3 py-2"
                  minLength={2}
                  maxLength={500}
                  required
                />
              </label>
              <label className="grid gap-1 text-sm sm:col-span-2">
                Handover notes (optional)
                <textarea
                  name="handoverNotes"
                  className="border-input bg-background min-h-16 rounded-md border px-3 py-2"
                  maxLength={400}
                />
              </label>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Submitting…" : "Submit leave request"}
                </Button>
              </div>
            </form>
          ) : null}
          {error ? (
            <p role="alert" className="text-destructive mt-3 text-sm">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="text-primary mt-3 text-sm">
              {notice}
            </p>
          ) : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>My requests</CardTitle>
        </CardHeader>
        <CardContent>
          {!loading && applications.length === 0 ? (
            <p className="text-muted-foreground text-sm">You have no leave requests yet.</p>
          ) : null}
          <ul className="divide-border divide-y">
            {applications.map((application) => (
              <li key={application.id} className="space-y-1 py-3 text-sm">
                <p className="font-medium">
                  {application.leaveType} · {application.status.replaceAll("_", " ")}
                </p>
                <p className="text-muted-foreground">
                  {application.startDate} to {application.endDate} · {application.calculatedDays}{" "}
                  day(s)
                </p>
                <p>{application.reason}</p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
