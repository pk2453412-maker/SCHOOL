"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@arclivo/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import { portalApi } from "@arclivo/api-client";

type Child = { id: string; name: string; admissionNumber: string };
type LeaveType = { id: string; name: string; allowHalfDay: boolean };
type Application = {
  id: string;
  student: { id: string; name: string } | null;
  leaveType: string;
  startDate: string;
  endDate: string;
  calculatedDays: number;
  status: string;
  reason: string;
};

type LeaveOverview = { children: Child[]; leaveTypes: LeaveType[]; applications: Application[] };

export function ParentLeavePanel() {
  const [overview, setOverview] = useState<LeaveOverview>({
    children: [],
    leaveTypes: [],
    applications: [],
  });
  const [studentId, setStudentId] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    const result = await portalApi.get<LeaveOverview>("/api/v1/school/self-service/parent/leave", {
      signal,
    });
    setOverview(result);
    setStudentId((current) => current || result.children[0]?.id || "");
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
    const form = new FormData(formElement);
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await portalApi.post("/api/v1/school/self-service/parent/leave", {
        studentId,
        leaveTypeId: form.get("leaveTypeId"),
        startDate: form.get("startDate"),
        endDate: form.get("endDate"),
        unitDuration: form.get("unitDuration") ?? "FULL_DAY",
        generalReason: form.get("generalReason"),
        handoverNotes: form.get("handoverNotes"),
      });
      setNotice("The request was submitted for school approval.");
      formElement.reset();
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "The leave request could not be submitted.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Apply for student leave</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p role="status" className="text-muted-foreground text-sm">
              Loading verified children and leave types…
            </p>
          ) : null}
          {!loading && overview.children.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No verified child relationship currently allows attendance access.
            </p>
          ) : null}
          {overview.children.length > 0 && overview.leaveTypes.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              The school has no active student leave types configured.
            </p>
          ) : null}
          {overview.children.length > 0 && overview.leaveTypes.length > 0 ? (
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => void submit(event)}>
              <label className="grid gap-1 text-sm">
                Child
                <select
                  value={studentId}
                  onChange={(event) => setStudentId(event.target.value)}
                  className="border-input bg-background min-h-10 rounded-md border px-3"
                  required
                >
                  {overview.children.map((child) => (
                    <option key={child.id} value={child.id}>
                      {child.name} · {child.admissionNumber}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                Leave type
                <select
                  name="leaveTypeId"
                  className="border-input bg-background min-h-10 rounded-md border px-3"
                  required
                >
                  {overview.leaveTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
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
              {overview.leaveTypes.some((type) => type.allowHalfDay) ? (
                <label className="grid gap-1 text-sm">
                  Duration
                  <select
                    name="unitDuration"
                    className="border-input bg-background min-h-10 rounded-md border px-3"
                  >
                    <option value="FULL_DAY">Full day</option>
                    <option value="FIRST_HALF">First half</option>
                    <option value="SECOND_HALF">Second half</option>
                  </select>
                </label>
              ) : null}
              <label className="grid gap-1 text-sm sm:col-span-2">
                Reason
                <textarea
                  name="generalReason"
                  minLength={2}
                  maxLength={500}
                  required
                  className="border-input bg-background min-h-20 rounded-md border px-3 py-2"
                />
              </label>
              <label className="grid gap-1 text-sm sm:col-span-2">
                Notes for the school (optional)
                <textarea
                  name="handoverNotes"
                  maxLength={400}
                  className="border-input bg-background min-h-16 rounded-md border px-3 py-2"
                />
              </label>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={submitting || loading || !studentId}>
                  {submitting ? "Submitting…" : "Submit for approval"}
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
          <CardTitle>Submitted requests</CardTitle>
        </CardHeader>
        <CardContent>
          {!loading && overview.applications.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No leave requests were submitted from this account.
            </p>
          ) : null}
          <ul className="divide-border divide-y">
            {overview.applications.map((application) => (
              <li key={application.id} className="space-y-1 py-3 text-sm">
                <p className="font-medium">
                  {application.student?.name ?? "Child"} · {application.leaveType} ·{" "}
                  {application.status.replaceAll("_", " ")}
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
