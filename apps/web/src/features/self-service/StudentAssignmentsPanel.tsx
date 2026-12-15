"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import { Button } from "@arclivo/ui/components/button";
import { portalApi } from "@arclivo/api-client";

type Assignment = {
  id: string;
  title: string;
  dueAt?: string | null;
  instructions: string;
  submissionMode: string;
  allowResubmission: boolean;
  subject?: { name: string } | null;
  submissions?: Array<{
    id: string;
    status: string;
    grade?: {
      obtainedMarks: unknown;
      maxMarksSnapshot: unknown;
      letterGrade: string | null;
    } | null;
    feedbacks: Array<{ id: string; feedbackText: string; createdAt: string }>;
  }>;
};

export function StudentAssignmentsPanel() {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    const payload = await portalApi.get<{ assignments: Assignment[] }>(
      "/api/v1/school/self-service/student/homework",
      { signal },
    );
    setAssignments(Array.isArray(payload.assignments) ? payload.assignments : []);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : "Assignments could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>, assignment: Assignment) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmittingId(assignment.id);
    setError(null);
    setNotice(null);
    try {
      await portalApi.post(
        `/api/v1/school/lms/assignments/${encodeURIComponent(assignment.id)}/submit`,
        {
          submissionIdempotencyKey: crypto.randomUUID(),
          action: "SUBMIT",
          responseText: String(form.get("responseText") ?? ""),
          attachmentAssetIds: [],
        },
      );
      setNotice("Your work was submitted and confirmed by the school server.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Assignment could not be submitted.");
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Published homework & assignments</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p role="status" className="text-muted-foreground text-sm">
            Loading assignments…
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        ) : null}
        {!loading && !error && assignments.length === 0 ? (
          <p className="text-muted-foreground text-sm">No published assignments are available.</p>
        ) : null}
        <ul className="divide-border divide-y">
          {assignments.map((assignment) => (
            <li key={assignment.id} className="space-y-1 py-3">
              <p className="text-sm font-medium">{assignment.title}</p>
              <p className="text-muted-foreground text-xs">
                {assignment.subject?.name ?? "Subject"} ·{" "}
                {assignment.dueAt
                  ? `Due ${new Date(assignment.dueAt).toLocaleDateString()}`
                  : "No due date"}
              </p>
              <p className="text-xs">
                Submission: {assignment.submissions?.[0]?.status ?? "Not submitted"}
              </p>
              {assignment.submissions?.[0]?.grade ? (
                <p className="text-xs font-medium">
                  Published score: {String(assignment.submissions[0].grade.obtainedMarks)} /{" "}
                  {String(assignment.submissions[0].grade.maxMarksSnapshot)}
                  {assignment.submissions[0].grade.letterGrade
                    ? ` · ${assignment.submissions[0].grade.letterGrade}`
                    : ""}
                </p>
              ) : null}
              {assignment.submissions?.[0]?.feedbacks.map((feedback) => (
                <p key={feedback.id} className="text-muted-foreground text-xs">
                  {feedback.feedbackText}
                </p>
              ))}
              <details className="text-xs">
                <summary className="min-h-8 cursor-pointer py-2 font-medium">
                  Assignment instructions
                </summary>
                <p className="whitespace-pre-wrap">{assignment.instructions}</p>
              </details>
              {assignment.submissionMode === "TEXT" ? (
                <form
                  className="space-y-2 pt-2"
                  onSubmit={(event) => void submit(event, assignment)}
                >
                  <label className="grid gap-1 text-xs">
                    Your response
                    <textarea
                      name="responseText"
                      className="border-input bg-background min-h-24 rounded-md border px-3 py-2 text-sm"
                      maxLength={30000}
                      minLength={1}
                      required
                    />
                  </label>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={submittingId === assignment.id || loading}
                  >
                    {submittingId === assignment.id
                      ? "Submitting…"
                      : assignment.allowResubmission && assignment.submissions?.length
                        ? "Resubmit work"
                        : "Submit work"}
                  </Button>
                </form>
              ) : (
                <p className="text-muted-foreground pt-2 text-xs">
                  This assignment requires{" "}
                  {assignment.submissionMode.toLowerCase().replaceAll("_", " ")} submission. Uploads
                  are not available in this portal view.
                </p>
              )}
            </li>
          ))}
        </ul>
        {error && !loading ? (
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
  );
}
