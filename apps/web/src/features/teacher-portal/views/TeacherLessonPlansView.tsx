"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  ListChecks,
  NotebookPen,
  Plus,
  Send,
  WifiOff,
  X,
} from "lucide-react";
import {
  teacherWebApi,
  type TeacherLessonPlanAssignmentItem,
  type TeacherLessonPlanItem,
} from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherMetricCard,
  TeacherPageHeader,
  TeacherSearchInput,
  TeacherStatusIndicator,
  TeacherTabs,
  useTeacherT,
} from "../TeacherPrimitives";

type PlanFilter =
  | "ALL"
  | "DRAFT"
  | "CHANGES_REQUESTED"
  | "SUBMITTED"
  | "APPROVED"
  | "COMPLETED";

const LP_LOCAL_KEY = "arclivo:teacher-portal:lesson-plan-draft:v1";

interface LocalPlanDraft {
  editingId: string | null;
  assignmentId: string;
  plannedDate: string;
  chapterTitle: string;
  topicTitle: string;
  objectives: string;
  teachingMethod: string;
  activities: string;
  assessmentStrategy: string;
  savedAtIso: string;
}

function planStatusTone(status: string): "success" | "warning" | "accent" | "error" | "neutral" {
  switch (status) {
    case "COMPLETED":
    case "APPROVED":
      return "success";
    case "CHANGES_REQUESTED":
      return "error";
    case "SUBMITTED":
      return "accent";
    case "RESCHEDULED":
      return "warning";
    default:
      return "neutral";
  }
}

export function TeacherLessonPlansView() {
  const { t, locale } = useTeacherT();
  const [plans, setPlans] = useState<TeacherLessonPlanItem[]>([]);
  const [assignments, setAssignments] = useState<TeacherLessonPlanAssignmentItem[]>([]);
  const [filter, setFilter] = useState<PlanFilter>("ALL");
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create / Edit state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [assignmentId, setAssignmentId] = useState("");
  const [plannedDate, setPlannedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [chapterTitle, setChapterTitle] = useState("");
  const [topicTitle, setTopicTitle] = useState("");
  const [objectives, setObjectives] = useState("");
  const [teachingMethod, setTeachingMethod] = useState("");
  const [activities, setActivities] = useState("");
  const [assessmentStrategy, setAssessmentStrategy] = useState("");
  const [saving, setSaving] = useState(false);
  const [recoveredDraft, setRecoveredDraft] = useState<LocalPlanDraft | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await teacherWebApi.teacherLessonPlans(signal);
      if (signal?.aborted) return;
      setPlans(res.lessonPlans ?? []);
      setAssignments(res.assignments ?? []);
      setAssignmentId((cur) =>
        res.assignments.some((a) => a.id === cur) ? cur : (res.assignments[0]?.id ?? ""),
      );
    } catch (cause) {
      if (!signal?.aborted) {
        setError(cause instanceof Error ? cause.message : t("Unable to load data"));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    if (typeof window === "undefined" || !editorOpen) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(LP_LOCAL_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as LocalPlanDraft;
          if (parsed && (parsed.chapterTitle || parsed.topicTitle || parsed.objectives)) {
            setRecoveredDraft(parsed);
          }
        }
      } catch {
        // ignore
      }
    });
    return () => {
      active = false;
    };
  }, [editorOpen]);

  const metrics = useMemo(() => {
    return {
      total: plans.length,
      drafts: plans.filter((p) => p.status === "DRAFT" || p.status === "CHANGES_REQUESTED").length,
      submitted: plans.filter((p) => p.status === "SUBMITTED").length,
      completed: plans.filter((p) => p.status === "COMPLETED" || p.status === "APPROVED").length,
    };
  }, [plans]);

  const subjects = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of plans) {
      if (p.subject?.id && p.subject?.name) m.set(p.subject.id, p.subject.name);
    }
    return Array.from(m.entries()).map(([id, name]) => ({ id, name }));
  }, [plans]);

  const visiblePlans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plans.filter((p) => {
      if (filter !== "ALL" && p.status !== filter) return false;
      if (subjectFilter !== "ALL" && p.subjectId !== subjectFilter) return false;
      if (q) {
        const hay = [p.title, p.subject.name, p.academicClass.name, p.teachingMethod]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [plans, filter, subjectFilter, search]);

  function openNewPlan() {
    setEditingId(null);
    setPlannedDate(new Date().toISOString().slice(0, 10));
    setChapterTitle("");
    setTopicTitle("");
    setObjectives("");
    setTeachingMethod("");
    setActivities("");
    setAssessmentStrategy("");
    setActionError(null);
    setEditorOpen(true);
  }

  function openEditPlan(plan: TeacherLessonPlanItem) {
    const [ch, ...rest] = plan.title.split(" — ");
    const matchingAssign = assignments.find(
      (a) =>
        a.academicClassId === plan.academicClassId &&
        a.subjectId === plan.subjectId &&
        (a.sectionId === plan.classSectionId || a.sectionId === null),
    );
    if (matchingAssign) setAssignmentId(matchingAssign.id);
    setEditingId(plan.id);
    setPlannedDate(plan.plannedDate.slice(0, 10));
    setChapterTitle(rest.length > 0 ? ch! : "");
    setTopicTitle(rest.length > 0 ? rest.join(" — ") : plan.title);
    setObjectives(plan.objectives ?? "");
    setTeachingMethod(plan.teachingMethod ?? "");
    setActivities(plan.activities.map((a) => a.title).join("\n"));
    setAssessmentStrategy(plan.assessmentNotes ?? "");
    setActionError(null);
    setEditorOpen(true);
  }

  async function savePlan(submitForReview: boolean) {
    if (saving) return;
    setActionError(null);
    setNotice(null);

    const selectedAssign = assignments.find((a) => a.id === assignmentId);
    if (!editingId && !selectedAssign) {
      setActionError(t("Select an active class and subject assignment."));
      return;
    }
    const cleanObjectives = objectives
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const cleanActivities = activities
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!chapterTitle.trim() || !topicTitle.trim() || cleanObjectives.length === 0 || teachingMethod.trim().length < 2) {
      setActionError(t("Enter chapter, topic, teaching method, and at least one learning objective."));
      return;
    }

    const draftSnap: LocalPlanDraft = {
      editingId,
      assignmentId,
      plannedDate,
      chapterTitle,
      topicTitle,
      objectives,
      teachingMethod,
      activities,
      assessmentStrategy,
      savedAtIso: new Date().toISOString(),
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      try {
        window.localStorage.setItem(LP_LOCAL_KEY, JSON.stringify(draftSnap));
      } catch {
        // ignore
      }
      setActionError(t("You are offline. Lesson plan draft preserved locally until reconnected."));
      return;
    }

    setSaving(true);
    try {
      const payload = {
        plannedDateIso: `${plannedDate}T00:00:00.000Z`,
        chapterTitle: chapterTitle.trim(),
        topicTitle: topicTitle.trim(),
        objectives: cleanObjectives,
        teachingMethod: teachingMethod.trim(),
        activities: cleanActivities,
        assessmentStrategy: assessmentStrategy.trim() || undefined,
        status: submitForReview ? "SUBMITTED" : "DRAFT",
      };
      if (editingId) {
        await teacherWebApi.updateLessonPlan(editingId, payload);
      } else {
        await teacherWebApi.createLessonPlan({
          ...payload,
          subjectId: selectedAssign!.subjectId,
          academicSessionId: selectedAssign!.academicSessionId,
          academicClassId: selectedAssign!.academicClassId,
          classSectionId: selectedAssign!.sectionId,
          planType: "DAILY",
          requiresApproval: true,
        });
      }
      if (typeof window !== "undefined") window.localStorage.removeItem(LP_LOCAL_KEY);
      setRecoveredDraft(null);
      setEditorOpen(false);
      setEditingId(null);
      setNotice(
        submitForReview
          ? t("Lesson plan submitted for academic review.")
          : t("Lesson plan draft saved."),
      );
      await load();
    } catch (cause) {
      if (cause instanceof TypeError || (typeof navigator !== "undefined" && !navigator.onLine)) {
        try {
          window.localStorage.setItem(LP_LOCAL_KEY, JSON.stringify(draftSnap));
        } catch {
          // ignore
        }
        setActionError(t("Network error. Saved local lesson plan recovery draft."));
      } else {
        setActionError(cause instanceof Error ? cause.message : t("Could not save lesson plan."));
      }
    } finally {
      setSaving(false);
    }
  }

  async function transitionPlan(planId: string, action: "SUBMIT" | "COMPLETE") {
    setBusyId(planId);
    setActionError(null);
    setNotice(null);
    try {
      await teacherWebApi.reviewLessonPlan(planId, action);
      setNotice(
        action === "SUBMIT"
          ? t("Lesson plan submitted for review.")
          : t("Lesson plan marked completed."),
      );
      await load();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t("Status update failed."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("Lesson Plans")}
        subtitle={t("Plan your teaching activities and track completion.")}
        action={
          <div className="flex flex-wrap gap-2">
            {assignments.length > 0 ? (
              <button
                type="button"
                onClick={openNewPlan}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:opacity-95"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                {t("Create Lesson Plan")}
              </button>
            ) : null}
            <Link
              href="/portal/lms/syllabus"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              <ListChecks className="size-3.5" aria-hidden="true" />
              {t("Subjects & Syllabus")}
            </Link>
          </div>
        }
      />

      {notice ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--success)]/30 bg-[var(--success)]/10 px-4 py-2.5 text-xs text-foreground"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="size-4 text-[var(--success)]" aria-hidden="true" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="size-3.5 text-muted-foreground" />
          </button>
        </div>
      ) : null}
      {actionError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--destructive)]/30 bg-[var(--destructive)]/10 px-4 py-2.5 text-xs text-foreground"
        >
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)}>
            <X className="size-3.5 text-muted-foreground" />
          </button>
        </div>
      ) : null}

      <section aria-label="Lesson plan metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TeacherMetricCard label="Total Plans" value={metrics.total} />
        <TeacherMetricCard
          label="Drafts & Changes"
          value={metrics.drafts}
          tone={metrics.drafts > 0 ? "warning" : "default"}
        />
        <TeacherMetricCard label="Submitted" value={metrics.submitted} />
        <TeacherMetricCard label="Approved / Done" value={metrics.completed} tone="success" />
      </section>

      {loading && plans.length === 0 ? (
        <TeacherLoadingState rows={4} />
      ) : error && plans.length === 0 ? (
        <TeacherErrorState message={error} onRetry={() => void load()} />
      ) : editorOpen ? (
        <section
          aria-labelledby="lp-editor-heading"
          data-slot="surface"
          className="space-y-4 rounded-[10px] border border-border bg-card p-5"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              {t("Lesson Plans")}
            </button>
            <h2 id="lp-editor-heading" className="text-base font-semibold text-foreground">
              {editingId ? t("Continue Editing") : t("Create Lesson Plan")}
            </h2>
          </div>

          {recoveredDraft ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--warning)]/40 bg-[var(--warning)]/10 px-3 py-2 text-xs">
              <span className="flex items-center gap-2 font-medium">
                <WifiOff className="size-4 text-[var(--warning)]" />
                Recovered local lesson plan draft.
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (recoveredDraft.assignmentId) setAssignmentId(recoveredDraft.assignmentId);
                    setPlannedDate(recoveredDraft.plannedDate);
                    setChapterTitle(recoveredDraft.chapterTitle);
                    setTopicTitle(recoveredDraft.topicTitle);
                    setObjectives(recoveredDraft.objectives);
                    setTeachingMethod(recoveredDraft.teachingMethod);
                    setActivities(recoveredDraft.activities);
                    setAssessmentStrategy(recoveredDraft.assessmentStrategy);
                    setRecoveredDraft(null);
                  }}
                  className="rounded bg-primary px-2.5 py-1 text-primary-foreground"
                >
                  Restore
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== "undefined") window.localStorage.removeItem(LP_LOCAL_KEY);
                    setRecoveredDraft(null);
                  }}
                  className="rounded border border-border px-2.5 py-1"
                >
                  Discard
                </button>
              </div>
            </div>
          ) : null}

          <div className="grid gap-3 md:grid-cols-2">
            <label className="grid gap-1 text-xs font-medium md:col-span-2">
              Assigned Class & Subject
              <select
                disabled={Boolean(editingId)}
                value={assignmentId}
                onChange={(e) => setAssignmentId(e.target.value)}
                className="min-h-10 rounded-md border border-input bg-background px-3 text-sm disabled:opacity-60"
              >
                {assignments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.academicClass.name}
                    {a.section ? ` ${a.section.name}` : ""} · {a.subject.name} ({a.subject.code}) ·{" "}
                    {a.branch.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium">
              Planned Teaching Date
              <input
                type="date"
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
                className="min-h-10 rounded-md border border-input bg-background px-3 text-sm tabular-nums"
              />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              Teaching Methodology *
              <input
                type="text"
                maxLength={1000}
                value={teachingMethod}
                onChange={(e) => setTeachingMethod(e.target.value)}
                placeholder="e.g., Guided Inquiry + Problem Solving"
                className="min-h-10 rounded-md border border-input bg-background px-3 text-sm"
              />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              Chapter *
              <input
                type="text"
                maxLength={200}
                value={chapterTitle}
                onChange={(e) => setChapterTitle(e.target.value)}
                className="min-h-10 rounded-md border border-input bg-background px-3 text-sm"
              />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              Topic *
              <input
                type="text"
                maxLength={200}
                value={topicTitle}
                onChange={(e) => setTopicTitle(e.target.value)}
                className="min-h-10 rounded-md border border-input bg-background px-3 text-sm"
              />
            </label>
            <label className="grid gap-1 text-xs font-medium md:col-span-2">
              {t("Learning Objectives")} (one per line) *
              <textarea
                rows={3}
                maxLength={6000}
                value={objectives}
                onChange={(e) => setObjectives(e.target.value)}
                className="rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              Classroom Activities (one per line)
              <textarea
                rows={3}
                maxLength={6000}
                value={activities}
                onChange={(e) => setActivities(e.target.value)}
                className="rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              Assessment Strategy & Homework Reference
              <textarea
                rows={3}
                maxLength={1000}
                value={assessmentStrategy}
                onChange={(e) => setAssessmentStrategy(e.target.value)}
                className="rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => void savePlan(false)}
              className="min-h-9 rounded-md border border-border bg-card px-3.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
            >
              {saving ? "Saving…" : t("Save Draft")}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void savePlan(true)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:opacity-95 disabled:opacity-50"
            >
              <Send className="size-3.5" aria-hidden="true" />
              Submit for Review
            </button>
          </div>
        </section>
      ) : (
        <>
          <TeacherTabs
            label="Lesson plan status filter"
            value={filter}
            onChange={setFilter}
            items={[
              { value: "ALL", label: t("All"), count: plans.length },
              { value: "DRAFT", label: t("Drafts"), count: plans.filter((p) => p.status === "DRAFT").length },
              {
                value: "CHANGES_REQUESTED",
                label: "Changes",
                count: plans.filter((p) => p.status === "CHANGES_REQUESTED").length,
              },
              { value: "SUBMITTED", label: t("Submitted"), count: metrics.submitted },
              { value: "APPROVED", label: "Approved", count: plans.filter((p) => p.status === "APPROVED").length },
              { value: "COMPLETED", label: t("Completed"), count: plans.filter((p) => p.status === "COMPLETED").length },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-border bg-card p-3">
            <TeacherSearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search chapter, topic, subject..."
              label="Search lesson plans"
              className="w-full sm:w-64"
            />
            <select
              aria-label="Filter by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="min-h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
            >
              <option value="ALL">{t("All Subjects")}</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {visiblePlans.length === 0 ? (
            <TeacherEmptyState
              icon={<NotebookPen className="size-4.5" />}
              title="No lesson plans found"
              description="Create a structured daily lesson plan for your assigned classes."
              action={
                assignments.length > 0 ? (
                  <button
                    type="button"
                    onClick={openNewPlan}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    {t("Create Lesson Plan")}
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-3">
              {visiblePlans.map((plan) => (
                <article
                  key={plan.id}
                  data-slot="surface"
                  className="space-y-3 rounded-[10px] border border-border bg-card p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-medium text-muted-foreground">
                        {plan.subject.name} · {plan.academicClass.name}
                        {plan.classSection ? ` ${plan.classSection.name}` : ""} ·{" "}
                        {new Date(plan.plannedDate).toLocaleDateString(locale, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          timeZone: "UTC",
                        })}
                      </p>
                      <h3 className="text-base font-semibold text-foreground">{plan.title}</h3>
                    </div>
                    <TeacherStatusIndicator
                      label={plan.status.replace(/_/g, " ")}
                      tone={planStatusTone(plan.status)}
                    />
                  </div>

                  {plan.reviewerComments ? (
                    <div className="rounded-md border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-3 py-2 text-xs text-foreground">
                      <strong>Reviewer feedback:</strong> {plan.reviewerComments}
                    </div>
                  ) : null}

                  {plan.objectives ? (
                    <p className="whitespace-pre-line text-xs text-muted-foreground">
                      <strong className="text-foreground">{t("Learning Objectives")}: </strong>
                      {plan.objectives}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap gap-2 border-t border-border pt-3 text-xs">
                    {plan.status === "DRAFT" || plan.status === "CHANGES_REQUESTED" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditPlan(plan)}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border px-2.5 font-medium text-foreground hover:bg-muted"
                        >
                          <Edit3 className="size-3.5" aria-hidden="true" />
                          {t("Continue Editing")}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === plan.id}
                          onClick={() => void transitionPlan(plan.id, "SUBMIT")}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md bg-primary px-3 font-medium text-primary-foreground"
                        >
                          <Send className="size-3.5" aria-hidden="true" />
                          Submit for Review
                        </button>
                      </>
                    ) : null}
                    {(plan.status === "APPROVED" || plan.status === "RESCHEDULED") ? (
                      <button
                        type="button"
                        disabled={busyId === plan.id}
                        onClick={() => void transitionPlan(plan.id, "COMPLETE")}
                        className="inline-flex min-h-8 items-center gap-1 rounded-md bg-primary px-3 font-medium text-primary-foreground"
                      >
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        Mark Complete
                      </button>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
