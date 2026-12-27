"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, CheckCircle2, ChevronRight, Mail, User } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { formatShortDate } from "../student-portal-config";
import { classifyAssignmentStatus, studentSchoolDate } from "@arclivo/portal-core";
import {
  DocumentRow,
  StatusIndicator,
  StudentEmptyState,
  StudentErrorState,
  StudentMetric,
  StudentPageHeader,
  StudentSection,
  StudentSkeleton,
  StudentTabs,
  useStudentT,
} from "../StudentPrimitives";
import type { AcademicsSubjectRow } from "./StudentSubjectsView";

interface CourseRow {
  id: string;
  title: string;
  description: string | null;
  subjectId: string;
  lessons: Array<{
    id: string;
    title: string;
    summary: string | null;
    chapterId: string | null;
    opened: boolean;
    completed: boolean;
  }>;
}

interface MaterialRow {
  id: string;
  title: string;
  description: string | null;
  materialKind: string;
  subjectId: string;
  chapterTitle: string | null;
  externalUrl: string | null;
  fileAssetId: string | null;
  fileName: string | null;
  sizeBytes: number | null;
  streamUrl: string | null;
}

interface AssignmentRow {
  schoolTimezone?: string;
  id: string;
  title: string;
  dueAt?: string | null;
  subject?: { id?: string; name: string } | null;
  submissions?: Array<{ id: string; status: string; grade?: { obtainedMarks: unknown; maxMarksSnapshot: unknown; letterGrade: string | null } | null }>;
}

type SubjectTab = "overview" | "syllabus" | "lessons" | "resources" | "assignments" | "progress";

function formatBytes(bytes: number | null | undefined): string | null {
  if (!bytes || !Number.isFinite(bytes)) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function StudentSubjectDetailView({ subjectId }: { subjectId: string }) {
  const { locale } = useStudentT();
  const [tab, setTab] = useState<SubjectTab>("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subject, setSubject] = useState<AcademicsSubjectRow | null>(null);
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [materials, setMaterials] = useState<MaterialRow[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);

  const todayIso = studentSchoolDate(new Date(), assignments[0]?.schoolTimezone);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const [acad, hw] = await Promise.all([
        portalApi.get<{
          subjects: AcademicsSubjectRow[];
          courses: CourseRow[];
          materials: MaterialRow[];
        }>("/api/v1/school/self-service/student/academics", { signal }),
        portalApi
          .get<{ assignments: AssignmentRow[] }>("/api/v1/school/self-service/student/homework", { signal })
          .catch(() => ({ assignments: [] })),
      ]);
      const found = (acad.subjects ?? []).find((s) => s.id === subjectId) ?? null;
      setSubject(found);
      setCourses((acad.courses ?? []).filter((c) => c.subjectId === subjectId));
      setMaterials((acad.materials ?? []).filter((m) => m.subjectId === subjectId));
      setAssignments(
        (hw.assignments ?? []).filter(
          (a) => a.subject?.id === subjectId || (found && a.subject?.name === found.name),
        ),
      );
    } catch (cause) {
      if (signal?.aborted) return;
      setError(cause instanceof Error ? cause.message : "Could not load subject workspace.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [subjectId]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  const allLessons = useMemo(() => courses.flatMap((c) => c.lessons.map((l) => ({ ...l, courseTitle: c.title }))), [courses]);
  const completedLessons = allLessons.filter((l) => l.completed).length;

  if (loading) {
    return (
      <div className="space-y-5">
        <StudentPageHeader title="Loading subject…" />
        <div data-slot="surface" className="rounded-[10px] border border-border bg-card p-5">
          <StudentSkeleton rows={5} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-5">
        <StudentPageHeader title="Subject Workspace" />
        <StudentErrorState message={error} onRetry={() => void load()} />
      </div>
    );
  }

  if (!subject) {
    return (
      <div className="space-y-5">
        <StudentPageHeader title="Subject unavailable" />
        <StudentSection title="Not enrolled">
          <StudentEmptyState
            title="This subject is not in your active enrollment"
            description="Return to My Subjects to view your assigned subjects."
            action={
              <Link
                href="/portal/student/subjects"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Back to My Subjects
              </Link>
            }
          />
        </StudentSection>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Link
          href="/portal/student/subjects"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          My Subjects
        </Link>
        <StudentPageHeader
          title={subject.name}
          eyebrow={subject.code ?? undefined}
          subtitle={subject.description ?? "Syllabus, lessons, study resources, assignments, and learning progress."}
        />
      </div>

      <StudentTabs
        label="Subject sections"
        value={tab}
        onChange={setTab}
        items={[
          { value: "overview", label: "Overview" },
          { value: "syllabus", label: "Syllabus", count: subject.syllabus?.chapters.length ?? 0 },
          { value: "lessons", label: "Lessons", count: allLessons.length },
          { value: "resources", label: "Resources", count: materials.length },
          { value: "assignments", label: "Assignments", count: assignments.length },
          { value: "progress", label: "Progress" },
        ]}
      />

      {tab === "overview" ? (
        <div className="space-y-5">
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StudentMetric label="Published lessons" value={allLessons.length} meta={`${completedLessons} completed by you`} />
            <StudentMetric label="Study resources" value={materials.length} meta="Published materials" />
            <StudentMetric
              label="Pending homework"
              value={subject.pendingAssignmentsCount}
              meta={`${subject.totalAssignmentsCount} total assigned`}
              tone={subject.pendingAssignmentsCount > 0 ? "warning" : "default"}
            />
            <StudentMetric
              label="Curriculum taught"
              value={subject.syllabus?.teacherReportedPct != null ? `${Math.round(subject.syllabus.teacherReportedPct)}%` : "—"}
              meta="Teacher-reported"
            />
          </section>

          <StudentSection title="Assigned teachers" meta="School-approved contact details only">
            {subject.teachers.length === 0 ? (
              <StudentEmptyState title="No teacher assigned yet" />
            ) : (
              <ul className="divide-y divide-border">
                {subject.teachers.map((tc) => (
                  <li key={tc.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0 text-sm">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-8 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-foreground)]">
                        <User className="size-4" aria-hidden="true" />
                      </div>
                      <span className="font-medium text-foreground">{tc.name}</span>
                    </div>
                    {tc.officialEmail ? (
                      <a
                        href={`mailto:${tc.officialEmail}`}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                      >
                        <Mail className="size-3.5" aria-hidden="true" />
                        {tc.officialEmail}
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </StudentSection>
        </div>
      ) : tab === "syllabus" ? (
        <StudentSection
          title={subject.syllabus?.title ?? "Subject syllabus"}
          meta={
            subject.syllabus?.teacherReportedPct != null
              ? `Teacher-reported completion: ${Math.round(subject.syllabus.teacherReportedPct)}%`
              : "Published chapters and topics"
          }
        >
          {!subject.syllabus || subject.syllabus.chapters.length === 0 ? (
            <StudentEmptyState
              title="No published syllabus yet"
              description="Chapters and topics will appear here once published by your school."
            />
          ) : (
            <ol className="divide-y divide-border">
              {subject.syllabus.chapters.map((ch) => (
                <li key={ch.id} className="space-y-2 py-3.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">
                        Chapter {ch.chapterNumber}: {ch.title}
                      </p>
                      {ch.description ? (
                        <p className="mt-0.5 text-xs text-muted-foreground">{ch.description}</p>
                      ) : null}
                    </div>
                    <StatusIndicator
                      label={`${ch.teacherCompletedTopics}/${ch.totalTopics} topics`}
                      tone={
                        ch.teacherStatus === "COMPLETED"
                          ? "success"
                          : ch.teacherStatus === "IN_PROGRESS"
                            ? "warning"
                            : "neutral"
                      }
                    />
                  </div>
                  {ch.topics.length > 0 ? (
                    <ul className="flex flex-wrap gap-1.5 pl-1">
                      {ch.topics.map((tp) => (
                        <li
                          key={tp.id}
                          className="rounded border border-border bg-[var(--student-surface-subtle)] px-2 py-0.5 text-xs text-muted-foreground"
                        >
                          {tp.title}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
        </StudentSection>
      ) : tab === "lessons" ? (
        <StudentSection title="Published lessons">
          {allLessons.length === 0 ? (
            <StudentEmptyState
              title="No published lessons yet"
              description="Published course lessons appear here ready to read."
            />
          ) : (
            <ul className="divide-y divide-border">
              {allLessons.map((lesson) => (
                <li key={lesson.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {lesson.completed ? (
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
                    ) : (
                      <BookOpen className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <Link
                        href={`/portal/student/learning/lessons/${encodeURIComponent(lesson.id)}`}
                        className="block truncate text-sm font-medium text-foreground hover:text-primary"
                      >
                        {lesson.title}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {lesson.summary ?? lesson.courseTitle}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusIndicator
                      label={lesson.completed ? "Completed" : lesson.opened ? "In progress" : "Not started"}
                      tone={lesson.completed ? "success" : lesson.opened ? "accent" : "neutral"}
                    />
                    <Link
                      href={`/portal/student/learning/lessons/${encodeURIComponent(lesson.id)}`}
                      className="inline-flex min-h-8 items-center rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      Read
                      <ChevronRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </StudentSection>
      ) : tab === "resources" ? (
        <StudentSection title="Study materials">
          {materials.length === 0 ? (
            <StudentEmptyState title="No learning materials available" />
          ) : (
            <div className="divide-y divide-border">
              {materials.map((mat) => (
                <DocumentRow
                  key={mat.id}
                  title={mat.title}
                  meta={[mat.chapterTitle, mat.materialKind.replaceAll("_", " "), formatBytes(mat.sizeBytes)].filter(Boolean).join(" · ")}
                  href={mat.streamUrl ?? mat.externalUrl ?? undefined}
                  downloadLabel="Open"
                />
              ))}
            </div>
          )}
        </StudentSection>
      ) : tab === "assignments" ? (
        <StudentSection title="Assignments & homework" actionLabel="Open Homework" actionHref="/portal/student/homework">
          {assignments.length === 0 ? (
            <StudentEmptyState title="No published assignments for this subject" />
          ) : (
            <ul className="divide-y divide-border">
              {assignments.map((hw) => {
                const state = classifyAssignmentStatus(hw, todayIso);
                return (
                  <li key={hw.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <Link href="/portal/student/homework" className="block truncate text-sm font-medium text-foreground hover:text-primary">
                        {hw.title}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {hw.dueAt ? `Due ${formatShortDate(studentSchoolDate(hw.dueAt, hw.schoolTimezone), locale)}` : "No due date"}
                      </p>
                    </div>
                    <StatusIndicator
                      label={state.replaceAll("_", " ").toLowerCase()}
                      tone={state === "OVERDUE" ? "error" : state === "DUE_TODAY" || state === "RETURNED" ? "warning" : state === "REVIEWED" ? "success" : "neutral"}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </StudentSection>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <StudentSection
            title="Teacher-reported curriculum progress"
            meta="Reported by your school faculty"
          >
            {subject.syllabus?.teacherReportedPct == null ? (
              <StudentEmptyState
                title="Unavailable"
                description="Your teacher has not reported syllabus topic completion yet."
              />
            ) : (
              <div className="space-y-3">
                <p className="tabular-nums text-3xl font-semibold text-foreground">
                  {Math.round(subject.syllabus.teacherReportedPct)}%
                </p>
                <div
                  role="progressbar"
                  aria-valuenow={Math.round(subject.syllabus.teacherReportedPct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2 w-full overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, Math.max(0, subject.syllabus.teacherReportedPct))}%`,
                      backgroundColor: subject.colorHex || "var(--primary)",
                    }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Based on official syllabus chapter coverage recorded by teachers.
                </p>
              </div>
            )}
          </StudentSection>

          <StudentSection
            title="Your personal lesson progress"
            meta="Tracked separately from curriculum progress"
          >
            {allLessons.length === 0 ? (
              <StudentEmptyState
                title="No published lessons"
                description="Lesson completion appears when your teacher publishes LMS lessons."
              />
            ) : (
              <div className="space-y-3">
                <p className="tabular-nums text-3xl font-semibold text-foreground">
                  {completedLessons} / {allLessons.length}
                </p>
                <div
                  role="progressbar"
                  aria-valuenow={Math.round((completedLessons / allLessons.length) * 100)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2 w-full overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className="h-full rounded-full bg-[var(--success)]"
                    style={{ width: `${Math.round((completedLessons / allLessons.length) * 100)}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Lessons you explicitly marked as completed in the Lesson Reader.
                </p>
              </div>
            )}
          </StudentSection>
        </div>
      )}
    </div>
  );
}
