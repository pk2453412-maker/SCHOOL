"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { portalApi } from "@arclivo/api-client";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  NativeSelect,
  Textarea,
} from "@arclivo/ui";

type TeacherLessonPlanAssignment = {
  id: string;
  branchId: string;
  academicSessionId: string;
  academicClassId: string;
  sectionId: string | null;
  subjectId: string;
  academicClass: { name: string };
  section: { name: string } | null;
  subject: { code: string; name: string };
  branch: { name: string };
  academicSession: { name: string };
};

type TeacherLessonPlan = {
  id: string;
  title: string;
  plannedDate: string;
  status: string;
  objectives: string | null;
  teachingMethod: string | null;
  assessmentNotes: string | null;
  subject: { name: string; code: string };
  academicClass: { name: string };
  activities: Array<{ id: string; title: string; durationMins: number }>;
};

type TeacherLessonPlanResponse = {
  lessonPlans: TeacherLessonPlan[];
  assignments: TeacherLessonPlanAssignment[];
};

const endpoint = "/api/v1/school/self-service/teacher/lesson-plans";

export function TeacherLessonPlansPanel() {
  const [assignments, setAssignments] = useState<TeacherLessonPlanAssignment[]>([]);
  const [lessonPlans, setLessonPlans] = useState<TeacherLessonPlan[]>([]);
  const [assignmentId, setAssignmentId] = useState("");
  const [plannedDate, setPlannedDate] = useState("");
  const [chapterTitle, setChapterTitle] = useState("");
  const [topicTitle, setTopicTitle] = useState("");
  const [objectives, setObjectives] = useState("");
  const [teachingMethod, setTeachingMethod] = useState("");
  const [activities, setActivities] = useState("");
  const [assessmentStrategy, setAssessmentStrategy] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedAssignment = useMemo(
    () => assignments.find((assignment) => assignment.id === assignmentId),
    [assignments, assignmentId],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await portalApi.get<TeacherLessonPlanResponse>(endpoint);
      setAssignments(result.assignments);
      setLessonPlans(result.lessonPlans);
      setAssignmentId((current) =>
        result.assignments.some((assignment) => assignment.id === current)
          ? current
          : (result.assignments[0]?.id ?? ""),
      );
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Assigned lesson-planning data could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  async function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAssignment) {
      setError("Select an active teaching assignment before creating a lesson plan.");
      return;
    }

    const cleanObjectives = objectives
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean);
    const cleanActivities = activities
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean);
    if (cleanObjectives.length === 0) {
      setError("Add at least one learning objective.");
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const result = await portalApi.post<{ lessonPlan: TeacherLessonPlan }>(endpoint, {
        subjectId: selectedAssignment.subjectId,
        academicSessionId: selectedAssignment.academicSessionId,
        academicClassId: selectedAssignment.academicClassId,
        classSectionId: selectedAssignment.sectionId,
        planType: "DAILY",
        plannedDateIso: new Date(`${plannedDate}T00:00:00.000Z`).toISOString(),
        chapterTitle,
        topicTitle,
        objectives: cleanObjectives,
        teachingMethod,
        activities: cleanActivities,
        assessmentStrategy,
        requiresApproval: true,
        status: "DRAFT",
      });
      setLessonPlans((current) => [
        result.lessonPlan,
        ...current.filter((plan) => plan.id !== result.lessonPlan.id),
      ]);
      setChapterTitle("");
      setTopicTitle("");
      setObjectives("");
      setTeachingMethod("");
      setActivities("");
      setAssessmentStrategy("");
      setNotice("Draft saved. Submit it when it is ready for review.");
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "The lesson plan could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function transitionPlan(plan: TeacherLessonPlan, action: "SUBMIT" | "COMPLETE") {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const result = await portalApi.post<{ lessonPlan: TeacherLessonPlan }>(
        `${endpoint}/${plan.id}/review`,
        { action },
      );
      setLessonPlans((current) =>
        current.map((item) => (item.id === result.lessonPlan.id ? result.lessonPlan : item)),
      );
      setNotice(
        action === "SUBMIT" ? "Lesson plan submitted for review." : "Lesson plan marked complete.",
      );
    } catch (transitionError) {
      setError(
        transitionError instanceof Error
          ? transitionError.message
          : "The lesson plan status could not be updated.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p role="status">Loading assigned lesson plans…</p>;
  }

  return (
    <div className="space-y-5">
      {error ? (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="text-sm" role="status">
          {notice}
        </p>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Create a lesson-plan draft</CardTitle>
        </CardHeader>
        <CardContent>
          {assignments.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No active teaching assignments are available for the selected branch and academic
              session.
            </p>
          ) : (
            <form className="grid gap-4 md:grid-cols-2" onSubmit={saveDraft}>
              <label className="grid gap-1 text-sm md:col-span-2">
                Assigned class and subject
                <NativeSelect
                  value={assignmentId}
                  onChange={(event) => setAssignmentId(event.target.value)}
                  required
                >
                  {assignments.map((assignment) => (
                    <option key={assignment.id} value={assignment.id}>
                      {assignment.branch.name} · {assignment.academicSession.name} ·{" "}
                      {assignment.academicClass.name}
                      {assignment.section ? ` ${assignment.section.name}` : ""} ·{" "}
                      {assignment.subject.name} ({assignment.subject.code})
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className="grid gap-1 text-sm">
                Planned date
                <Input
                  type="date"
                  value={plannedDate}
                  onChange={(event) => setPlannedDate(event.target.value)}
                  required
                />
              </label>
              <label className="grid gap-1 text-sm">
                Chapter
                <Input
                  value={chapterTitle}
                  onChange={(event) => setChapterTitle(event.target.value)}
                  maxLength={200}
                  required
                />
              </label>
              <label className="grid gap-1 text-sm">
                Topic
                <Input
                  value={topicTitle}
                  onChange={(event) => setTopicTitle(event.target.value)}
                  maxLength={200}
                  required
                />
              </label>
              <label className="grid gap-1 text-sm">
                Teaching method
                <Input
                  value={teachingMethod}
                  onChange={(event) => setTeachingMethod(event.target.value)}
                  maxLength={1000}
                  required
                />
              </label>
              <label className="grid gap-1 text-sm md:col-span-2">
                Learning objectives (one per line)
                <Textarea
                  className="min-h-24"
                  value={objectives}
                  onChange={(event) => setObjectives(event.target.value)}
                  maxLength={6000}
                  required
                />
              </label>
              <label className="grid gap-1 text-sm md:col-span-2">
                Class activities (one per line)
                <Textarea
                  className="min-h-20"
                  value={activities}
                  onChange={(event) => setActivities(event.target.value)}
                  maxLength={6000}
                />
              </label>
              <label className="grid gap-1 text-sm md:col-span-2">
                Assessment strategy
                <Textarea
                  className="min-h-20"
                  value={assessmentStrategy}
                  onChange={(event) => setAssessmentStrategy(event.target.value)}
                  maxLength={1000}
                />
              </label>
              <div className="md:col-span-2">
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving…" : "Save draft"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="teacher-lesson-plans-heading" className="space-y-3">
        <h2 id="teacher-lesson-plans-heading" className="text-lg font-semibold">
          My lesson plans
        </h2>
        {lessonPlans.length === 0 ? (
          <p className="text-muted-foreground text-sm">No lesson plans have been created yet.</p>
        ) : (
          lessonPlans.map((plan) => (
            <Card key={plan.id}>
              <CardHeader>
                <CardTitle className="text-base">{plan.title}</CardTitle>
                <p className="text-muted-foreground text-sm">
                  {plan.academicClass.name} · {plan.subject.name} ({plan.subject.code}) ·{" "}
                  {new Date(plan.plannedDate).toLocaleDateString(undefined, { timeZone: "UTC" })} ·{" "}
                  {plan.status}
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                {plan.objectives ? (
                  <p className="text-sm whitespace-pre-line">{plan.objectives}</p>
                ) : null}
                {plan.teachingMethod ? (
                  <p className="text-sm">Teaching method: {plan.teachingMethod}</p>
                ) : null}
                {plan.activities.length > 0 ? (
                  <ul className="list-inside list-disc text-sm">
                    {plan.activities.map((activity) => (
                      <li key={activity.id}>
                        {activity.title} ({activity.durationMins} min)
                      </li>
                    ))}
                  </ul>
                ) : null}
                {plan.assessmentNotes ? (
                  <p className="text-sm">Assessment: {plan.assessmentNotes}</p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  {plan.status === "DRAFT" || plan.status === "CHANGES_REQUESTED" ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saving}
                      onClick={() => void transitionPlan(plan, "SUBMIT")}
                    >
                      Submit for review
                    </Button>
                  ) : null}
                  {plan.status === "APPROVED" ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saving}
                      onClick={() => void transitionPlan(plan, "COMPLETE")}
                    >
                      Mark complete
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </section>
    </div>
  );
}
