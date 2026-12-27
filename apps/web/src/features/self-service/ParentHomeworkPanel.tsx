"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import { portalApi } from "@arclivo/api-client";

type Assignment = {
  id: string;
  title: string;
  dueAt: string;
  subject: { name: string } | null;
  academicClass: { name: string } | null;
  submissions: Array<{
    status: string;
    submittedAt: string | null;
    student?: { preferredDisplayName: string };
    grade: { obtainedMarks: unknown; maxMarksSnapshot: unknown; letterGrade: string | null } | null;
    feedbacks: Array<{ id: string; feedbackText: string }>;
  }>;
};

type GuardianChildOption = { id: string; name: string; admissionNumber: string };

export function ParentHomeworkPanel({ students: children }: { students: GuardianChildOption[] }) {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [choice, setSelectedStudentId] = useState("");
  const selectedStudentId = children.length === 1 ? children[0]!.id : choice;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setLoading(true);
      setAssignments([]);
      setError(null);
    });
    const query = new URLSearchParams();
    if (selectedStudentId) query.set("studentId", selectedStudentId);
    const queryString = query.toString();
    void portalApi
      .get<{ assignments: Assignment[] }>(
        `/api/v1/school/self-service/parent/homework${queryString ? `?${queryString}` : ""}`,
        { signal: controller.signal },
      )
      .then((payload) => {
        if (controller.signal.aborted) return;
        setAssignments(Array.isArray(payload.assignments) ? payload.assignments : []);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : "Homework could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [selectedStudentId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Children’s homework</CardTitle>
      </CardHeader>
      <CardContent>
        {children.length > 1 ? (
          <label className="mb-4 grid max-w-sm gap-1 text-sm">
            Child
            <select
              aria-label="Homework child"
              value={selectedStudentId}
              onChange={(event) => setSelectedStudentId(event.target.value)}
              className="border-input bg-background min-h-10 rounded-md border px-3"
            >
              <option value="">All children with academic access</option>
              {children.map((child) => (
                <option key={child.id} value={child.id}>
                  {child.name} — {child.admissionNumber}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {loading ? (
          <p role="status" className="text-muted-foreground text-sm">
            Loading assigned homework…
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        ) : null}
        {!loading && !error && assignments.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No homework is available for your verified children.
          </p>
        ) : null}
        <ul className="divide-border divide-y">
          {assignments.map((assignment) => (
            <li key={assignment.id} className="space-y-2 py-3">
              <p className="text-sm font-medium">{assignment.title}</p>
              <p className="text-muted-foreground text-xs">
                {assignment.subject?.name ?? "Subject"} ·{" "}
                {assignment.academicClass?.name ?? "Class"} · Due{" "}
                {new Date(assignment.dueAt).toLocaleDateString()}
              </p>
              {assignment.submissions.length ? (
                assignment.submissions.map((submission) => (
                  <div
                    key={`${assignment.id}-${submission.student?.preferredDisplayName ?? "child"}`}
                    className="border-border space-y-1 rounded-md border p-3 text-xs"
                  >
                    <p className="font-medium">
                      {submission.student?.preferredDisplayName ?? "Your child"} ·{" "}
                      {submission.status.replaceAll("_", " ")}
                      {submission.submittedAt
                        ? ` · Submitted ${new Date(submission.submittedAt).toLocaleDateString()}`
                        : ""}
                    </p>
                    {submission.grade ? (
                      <p>
                        Published score: {String(submission.grade.obtainedMarks)} /{" "}
                        {String(submission.grade.maxMarksSnapshot)}
                        {submission.grade.letterGrade ? ` · ${submission.grade.letterGrade}` : ""}
                      </p>
                    ) : null}
                    {submission.feedbacks.map((feedback) => (
                      <p key={feedback.id} className="text-muted-foreground">
                        {feedback.feedbackText}
                      </p>
                    ))}
                  </div>
                ))
              ) : (
                <p className="text-muted-foreground text-xs">
                  No submission has been recorded yet.
                </p>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
