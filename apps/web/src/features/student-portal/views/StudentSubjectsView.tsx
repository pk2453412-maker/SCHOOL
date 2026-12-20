"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronRight, User } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import {
  StatusIndicator,
  StudentEmptyState,
  StudentErrorState,
  StudentPageHeader,
  StudentSearchInput,
  StudentSection,
  StudentSkeleton,
  useStudentT,
} from "../StudentPrimitives";

export interface AcademicsSubjectRow {
  id: string;
  name: string;
  code: string | null;
  shortName?: string | null;
  category?: string | null;
  colorHex?: string | null;
  description?: string | null;
  teachers: Array<{ id: string; name: string; officialEmail: string | null }>;
  courseId: string | null;
  coursesCount: number;
  publishedLessonsCount: number;
  studentCompletedLessonsCount: number;
  materialsCount: number;
  pendingAssignmentsCount: number;
  totalAssignmentsCount: number;
  quizzesCount: number;
  syllabus: {
    id: string;
    title: string;
    teacherReportedPct: number | null;
    chapters: Array<{
      id: string;
      chapterNumber: number;
      title: string;
      description: string | null;
      teacherStatus: string;
      teacherCompletedTopics: number;
      totalTopics: number;
      topics: Array<{ id: string; title: string }>;
    }>;
  } | null;
}

export interface AcademicsTeacherRow {
  id: string;
  name: string;
  officialEmail: string | null;
  isClassTeacher: boolean;
  subjects: Array<{ id: string; name: string; code: string | null }>;
}

interface AcademicsPayload {
  className: string | null;
  sectionName: string | null;
  subjects: AcademicsSubjectRow[];
  teachers: AcademicsTeacherRow[];
}

export function StudentSubjectsView() {
  const { t } = useStudentT();
  const [data, setData] = useState<AcademicsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await portalApi.get<AcademicsPayload>(
        "/api/v1/school/self-service/student/academics",
        { signal },
      );
      setData(payload);
    } catch (cause) {
      if (signal?.aborted) return;
      setError(cause instanceof Error ? cause.message : "Could not load subjects.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  const filteredSubjects = useMemo(() => {
    const list = data?.subjects ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((s) => {
      const teacherNames = (s.teachers ?? []).map((tc) => tc.name).join(" ");
      return `${s.name} ${s.code ?? ""} ${teacherNames}`.toLowerCase().includes(q);
    });
  }, [data?.subjects, query]);

  const classLabel = data?.className
    ? `${data.className}${data.sectionName ? ` ${data.sectionName}` : ""}`
    : undefined;

  return (
    <div className="space-y-5">
      <StudentPageHeader
        title={t("My Subjects")}
        subtitle={
          classLabel
            ? `Enrolled subjects, teachers, syllabus, and learning progress for ${classLabel}`
            : "Enrolled subjects, assigned teachers, and connected learning resources."
        }
        action={
          <StudentSearchInput
            value={query}
            onChange={setQuery}
            placeholder="Filter subjects..."
            label="Filter subjects"
            className="w-full sm:w-56"
          />
        }
      />

      <StudentSection
        title="Enrolled subjects"
        meta={!loading && !error ? `${filteredSubjects.length} subjects` : undefined}
        actionLabel={t("Learning Resources")}
        actionHref="/portal/student/learning"
      >
        {loading ? (
          <StudentSkeleton rows={6} />
        ) : error ? (
          <StudentErrorState message={error} onRetry={() => void load()} />
        ) : filteredSubjects.length === 0 ? (
          <StudentEmptyState
            title={query ? "No matching subjects" : "No subjects assigned yet"}
            description={
              query
                ? "Try clearing your search filter."
                : "Your school will publish subject enrollments for your active class."
            }
          />
        ) : (
          <ul className="divide-y divide-border">
            {filteredSubjects.map((subject) => {
              const teacherText =
                (subject.teachers ?? []).map((tc) => tc.name).join(", ") || null;
              const teacherPct = subject.syllabus?.teacherReportedPct ?? null;
              const lessonTotal = subject.publishedLessonsCount ?? 0;
              const lessonDone = subject.studentCompletedLessonsCount ?? 0;
              return (
                <li
                  key={subject.id}
                  className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div
                      className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-[var(--student-surface-subtle)]"
                      aria-hidden="true"
                    >
                      <BookOpen
                        className="size-4"
                        style={{ color: subject.colorHex || "var(--primary)" }}
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/portal/student/subjects/${encodeURIComponent(subject.id)}`}
                          className="truncate text-sm font-semibold text-foreground hover:text-primary"
                        >
                          {subject.name}
                        </Link>
                        {subject.code ? (
                          <span className="text-[11px] font-medium text-muted-foreground">
                            {subject.code}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        {teacherText ? (
                          <span className="inline-flex items-center gap-1">
                            <User className="size-3" aria-hidden="true" />
                            {teacherText}
                          </span>
                        ) : (
                          <span>Teacher not assigned</span>
                        )}
                        <span>{subject.materialsCount ?? 0} resources</span>
                        <span>{subject.totalAssignmentsCount ?? 0} assignments</span>
                        {lessonTotal > 0 ? (
                          <span>
                            {lessonDone}/{lessonTotal} lessons done
                          </span>
                        ) : null}
                      </div>
                      {typeof teacherPct === "number" ? (
                        <div className="flex max-w-xs items-center gap-2 pt-1">
                          <div
                            role="progressbar"
                            aria-valuenow={Math.round(teacherPct)}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`Teacher-reported syllabus completion ${Math.round(teacherPct)} percent`}
                            className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, Math.max(0, teacherPct))}%`,
                                backgroundColor: subject.colorHex || "var(--primary)",
                              }}
                            />
                          </div>
                          <span className="tabular-nums text-[11px] text-muted-foreground">
                            {Math.round(teacherPct)}% taught
                          </span>
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 pl-12 sm:pl-0">
                    {subject.pendingAssignmentsCount > 0 ? (
                      <StatusIndicator
                        label={`${subject.pendingAssignmentsCount} due`}
                        tone="warning"
                      />
                    ) : null}
                    <Link
                      href={`/portal/student/subjects/${encodeURIComponent(subject.id)}`}
                      className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      Open
                      <ChevronRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </StudentSection>

      {data?.teachers && data.teachers.length > 0 ? (
        <StudentSection title="Assigned Teachers" meta="School-approved faculty directory">
          <ul className="divide-y divide-border">
            {data.teachers.map((tc) => (
              <li
                key={tc.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{tc.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {[(tc.subjects ?? []).map((s) => s.name).join(", ") || "Faculty", tc.officialEmail]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                {tc.isClassTeacher ? <StatusIndicator label="Class teacher" tone="accent" /> : null}
              </li>
            ))}
          </ul>
        </StudentSection>
      ) : null}
    </div>
  );
}
