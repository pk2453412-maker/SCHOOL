"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { portalApi } from "@arclivo/api-client";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@arclivo/ui";

type Classroom = {
  id: string;
  title: string;
  academicSessionId: string;
  academicClassId?: string;
  classSectionId?: string | null;
  subjectId: string;
  subject?: { name: string } | null;
  academicClass?: { name: string } | null;
  classSection?: { name: string } | null;
};

type HomeworkAssignment = {
  id: string;
  title: string;
  status: string;
  assignmentType: string;
  submissionMode: string;
  dueAt: string;
};

type HomeworkSubmission = {
  id: string;
  status: string;
  submittedAt: string | null;
  assignment: { title: string; maxMarks: string | number | null };
  student: { firstName: string; lastName: string };
  revisions: Array<{ textResponse: string | null }>;
};

function toLocalDateTimeValue(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function TeacherHomeworkPanel() {
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [assignments, setAssignments] = useState<HomeworkAssignment[]>([]);
  const [submissions, setSubmissions] = useState<HomeworkSubmission[]>([]);
  const [classroomId, setClassroomId] = useState("");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [dueAt, setDueAt] = useState(() => toLocalDateTimeValue(new Date(Date.now() + 86_400_000)));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reviewSubmissionId, setReviewSubmissionId] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setError(null);
    const [classroomResult, assignmentResult, submissionResult] = await Promise.allSettled([
      portalApi.get<{ classrooms: Classroom[] }>("/api/v1/school/lms/classrooms", { signal }),
      portalApi.get<{ assignments: HomeworkAssignment[] }>(
        "/api/v1/school/lms/assignments?assignmentType=HOMEWORK",
        { signal },
      ),
      portalApi.get<{ submissions: HomeworkSubmission[] }>("/api/v1/school/lms/submissions", {
        signal,
      }),
    ]);
    if (signal?.aborted) return;
    if (classroomResult.status === "fulfilled") {
      setClassrooms(classroomResult.value.classrooms);
    } else {
      setError(
        classroomResult.reason instanceof Error
          ? classroomResult.reason.message
          : "Assigned classrooms could not be loaded.",
      );
    }
    if (assignmentResult.status === "fulfilled") {
      setAssignments(assignmentResult.value.assignments);
    } else {
      setError(
        assignmentResult.reason instanceof Error
          ? assignmentResult.reason.message
          : "Homework assignments could not be loaded.",
      );
    }
    if (submissionResult.status === "fulfilled") {
      setSubmissions(submissionResult.value.submissions);
      setReviewError(null);
    } else {
      setSubmissions([]);
      setReviewError(
        submissionResult.reason instanceof Error
          ? submissionResult.reason.message
          : "Submission review is unavailable for this account.",
      );
    }
    const availableClassrooms =
      classroomResult.status === "fulfilled" ? classroomResult.value.classrooms : [];
    const sp =
      typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const reqClassId = sp?.get("classId") ?? "";
    const reqSectionId = sp?.get("sectionId") ?? "";
    const reqSubjectId = sp?.get("subjectId") ?? "";

    setClassroomId((current) => {
      if (availableClassrooms.some((room) => room.id === current)) return current;
      if (reqClassId) {
        const match = availableClassrooms.find(
          (room) =>
            room.academicClassId === reqClassId &&
            (!reqSectionId || room.classSectionId === reqSectionId) &&
            (!reqSubjectId || room.subjectId === reqSubjectId),
        );
        if (match) return match.id;
        return "";
      }
      return availableClassrooms[0]?.id ?? "";
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : "Homework data could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load]);

  async function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const classroom = classrooms.find((room) => room.id === classroomId);
    if (!classroom) {
      setError("Choose one of your currently assigned classrooms.");
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await portalApi.post("/api/v1/school/lms/assignments", {
        digitalClassroomId: classroom.id,
        subjectId: classroom.subjectId,
        academicSessionId: classroom.academicSessionId,
        assignmentType: "HOMEWORK",
        title,
        instructions,
        submissionMode: "TEXT",
        maxMarks: 0,
        assignedAtIso: new Date().toISOString(),
        dueAtIso: new Date(dueAt).toISOString(),
        allowLateSubmission: false,
        gracePeriodMinutes: 0,
        allowResubmission: false,
        isGroupSubmission: false,
        publishFeedbackImmediately: false,
        status: "DRAFT",
        audienceStudentIds: [],
      });
      setTitle("");
      setInstructions("");
      setNotice("Draft saved. Publish it explicitly when it is ready for students.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Homework draft could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function publish(assignmentId: string) {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await portalApi.post(
        `/api/v1/school/lms/assignments/${encodeURIComponent(assignmentId)}/publish`,
        {},
      );
      setNotice("Homework is published for its authorized classroom audience.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Homework could not be published.");
    } finally {
      setSaving(false);
    }
  }

  async function publishGrade(event: FormEvent<HTMLFormElement>, submission: HomeworkSubmission) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const marks = Number(formData.get("obtainedMarks"));
    if (!Number.isFinite(marks)) {
      setError("Enter a valid mark value.");
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await portalApi.post(
        `/api/v1/school/lms/submissions/${encodeURIComponent(submission.id)}/grade`,
        {
          action: "PUBLISH_FEEDBACK",
          obtainedMarks: marks,
          feedbackText: String(formData.get("feedbackText") ?? ""),
        },
      );
      setReviewSubmissionId(null);
      setNotice("Grade and feedback were published to the student.");
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Grade and feedback could not be published.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Create homework draft</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p role="status" className="text-muted-foreground text-sm">
              Loading assigned classrooms…
            </p>
          ) : null}
          {!loading && classrooms.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No assigned classroom is available for creating homework.
            </p>
          ) : null}
          {classrooms.length > 0 ? (
            <form className="space-y-4" onSubmit={(event) => void createDraft(event)}>
              <label className="grid gap-1 text-sm font-medium">
                Assigned classroom
                <select
                  required
                  value={classroomId}
                  onChange={(event) => setClassroomId(event.target.value)}
                  className="border-input bg-background focus-visible:ring-ring min-h-10 rounded-md border px-3 focus-visible:ring-2 focus-visible:outline-none"
                >
                  {classrooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.title} · {room.subject?.name ?? "Subject"} ·{" "}
                      {room.academicClass?.name ?? "Class"}
                      {room.classSection?.name ? `, ${room.classSection.name}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Homework title
                <Input
                  required
                  minLength={2}
                  maxLength={200}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Instructions
                <textarea
                  required
                  minLength={2}
                  maxLength={20000}
                  rows={4}
                  value={instructions}
                  onChange={(event) => setInstructions(event.target.value)}
                  className="border-input bg-background focus-visible:ring-ring rounded-md border px-3 py-2 focus-visible:ring-2 focus-visible:outline-none"
                />
              </label>
              <label className="grid max-w-sm gap-1 text-sm font-medium">
                Due date and time
                <Input
                  type="datetime-local"
                  required
                  value={dueAt}
                  onChange={(event) => setDueAt(event.target.value)}
                />
              </label>
              <Button type="submit" disabled={saving || loading}>
                {saving ? "Saving…" : "Save draft"}
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>My homework</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="text-sm">
              {notice}
            </p>
          ) : null}
          {!loading && assignments.length === 0 ? (
            <p className="text-muted-foreground text-sm">No homework assignments found.</p>
          ) : null}
          <ul className="divide-border divide-y">
            {assignments.map((assignment) => (
              <li
                key={assignment.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-medium">{assignment.title}</p>
                  <p className="text-muted-foreground text-xs">
                    {assignment.status} · Due {new Date(assignment.dueAt).toLocaleString()}
                  </p>
                </div>
                {assignment.status === "DRAFT" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={saving}
                    onClick={() => void publish(assignment.id)}
                  >
                    Publish now
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card id="submissions" className="scroll-mt-20">
        <CardHeader>
          <CardTitle>Student submissions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!loading && submissions.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No submissions are available for your assigned classes.
            </p>
          ) : null}
          {reviewError ? (
            <p role="alert" className="text-destructive text-sm">
              Submission review unavailable: {reviewError}
            </p>
          ) : null}
          <ul className="divide-border divide-y">
            {submissions.map((submission) => (
              <li key={submission.id} className="space-y-3 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">
                      {submission.student.firstName} {submission.student.lastName}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {submission.assignment.title} · {submission.status}
                      {submission.submittedAt
                        ? ` · Submitted ${new Date(submission.submittedAt).toLocaleString()}`
                        : ""}
                    </p>
                  </div>
                  {submission.revisions[0]?.textResponse ? (
                    <p className="bg-muted/40 rounded-md p-3 text-sm whitespace-pre-wrap">
                      {submission.revisions[0].textResponse}
                    </p>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-expanded={reviewSubmissionId === submission.id}
                    onClick={() =>
                      setReviewSubmissionId((current) =>
                        current === submission.id ? null : submission.id,
                      )
                    }
                  >
                    {reviewSubmissionId === submission.id ? "Close review" : "Review"}
                  </Button>
                </div>
                {reviewSubmissionId === submission.id ? (
                  <form
                    className="space-y-3 rounded-md border p-3"
                    onSubmit={(event) => void publishGrade(event, submission)}
                  >
                    <label className="grid max-w-xs gap-1 text-sm font-medium">
                      Mark (out of {submission.assignment.maxMarks ?? "configured maximum"})
                      <Input
                        name="obtainedMarks"
                        type="number"
                        min={0}
                        max={submission.assignment.maxMarks ?? undefined}
                        step="0.01"
                        required
                      />
                    </label>
                    <label className="grid gap-1 text-sm font-medium">
                      Feedback for student
                      <textarea
                        name="feedbackText"
                        maxLength={5000}
                        rows={3}
                        className="border-input bg-background focus-visible:ring-ring rounded-md border px-3 py-2 focus-visible:ring-2 focus-visible:outline-none"
                      />
                    </label>
                    <p className="text-muted-foreground text-xs">
                      Publishing makes the grade and feedback visible to the student.
                    </p>
                    <Button type="submit" disabled={saving}>
                      {saving ? "Publishing…" : "Publish grade & feedback"}
                    </Button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
