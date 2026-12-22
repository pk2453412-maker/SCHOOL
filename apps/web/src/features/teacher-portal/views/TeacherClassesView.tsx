"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, CheckSquare, ChevronRight, FileSpreadsheet, NotebookPen, Users } from "lucide-react";
import { teacherWebApi, type TeacherClassDetail, type TeacherClassesResponse } from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherPageHeader,
  TeacherSection,
  TeacherStatusIndicator,
  useTeacherT,
} from "../TeacherPrimitives";

export function TeacherClassesView({ classId }: { classId?: string }) {
  const { t } = useTeacherT();
  const [data, setData] = useState<TeacherClassesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [studentQuery, setStudentQuery] = useState("");

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await teacherWebApi.classes(classId, signal);
      setData(payload);
    } catch (cause) {
      if (!signal?.aborted) {
        setError(cause instanceof Error ? cause.message : t("Unable to load data"));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [classId, t]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  if (loading && !data) return <TeacherLoadingState rows={5} />;
  if (error && !data) return <TeacherErrorState message={error} onRetry={() => void load()} />;

  const classes = data?.classes ?? [];

  if (classId) {
    const selected: TeacherClassDetail | undefined =
      classes.find((c) => c.academicClassId === classId || `${c.academicClassId}:${c.sectionId ?? ""}` === classId) ??
      classes[0];

    if (!selected) {
      return (
        <div className="space-y-4">
          <Link
            href="/portal/teacher/classes"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            {t("My Classes")}
          </Link>
          <TeacherEmptyState title={t("No classes assigned yet")} />
        </div>
      );
    }

    const q = studentQuery.trim().toLowerCase();
    const filteredStudents = q
      ? selected.students.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.admissionNumber.toLowerCase().includes(q) ||
            (s.rollNumber ?? "").toLowerCase().includes(q),
        )
      : selected.students;

    return (
      <div className="space-y-6">
        <TeacherPageHeader
          eyebrow={t("My Classes")}
          title={`${selected.className}${selected.sectionName ? ` · ${selected.sectionName}` : ""}`}
          subtitle={`${selected.studentCount} students · ${selected.subjects.length} assigned subjects`}
          action={
            <div className="flex flex-wrap gap-2">
              <Link
                href="/portal/teacher/attendance"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
              >
                <CheckSquare className="size-3.5" aria-hidden="true" />
                {t("Mark Attendance")}
              </Link>
              <Link
                href="/portal/teacher/homework"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
              >
                <NotebookPen className="size-3.5" aria-hidden="true" />
                {t("Homework")}
              </Link>
              <Link
                href="/portal/teacher/marks"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
              >
                <FileSpreadsheet className="size-3.5" aria-hidden="true" />
                {t("Marks Entry")}
              </Link>
            </div>
          }
        />

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/portal/teacher/classes"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            {t("All")} {t("My Classes")}
          </Link>
          {selected.isClassTeacher ? (
            <TeacherStatusIndicator label={t("Class Teacher")} tone="accent" />
          ) : null}
        </div>

        <TeacherSection title={t("Subjects & Syllabus")}>
          <div className="flex flex-wrap gap-2">
            {selected.subjects.map((sub) => (
              <span
                key={sub.subjectId}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground"
              >
                <BookOpen className="size-3.5 text-primary" aria-hidden="true" />
                {sub.subjectName}
                <span className="text-muted-foreground">({sub.subjectCode})</span>
              </span>
            ))}
          </div>
        </TeacherSection>

        <TeacherSection title={t("My Students")}>
          <div className="space-y-3">
            <input
              type="search"
              value={studentQuery}
              onChange={(e) => setStudentQuery(e.target.value)}
              placeholder="Filter by student name, roll no, or admission no..."
              aria-label="Filter class students"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:max-w-sm"
            />
            {filteredStudents.length === 0 ? (
              <TeacherEmptyState title="No students match your filter" />
            ) : (
              <div
                data-slot="surface"
                className="overflow-x-auto rounded-[10px] border border-border bg-card"
              >
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5">Roll</th>
                      <th className="px-4 py-2.5">Student</th>
                      <th className="px-4 py-2.5">Admission No.</th>
                      <th className="px-4 py-2.5 text-right">Profile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredStudents.map((student) => (
                      <tr key={student.studentId} className="hover:bg-muted/30">
                        <td className="tabular-nums px-4 py-2.5 text-xs text-muted-foreground">
                          {student.rollNumber ?? "—"}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-foreground">{student.name}</td>
                        <td className="tabular-nums px-4 py-2.5 text-xs text-muted-foreground">
                          {student.admissionNumber}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Link
                            href={`/portal/teacher/students/${student.studentId}`}
                            className="inline-flex items-center gap-0.5 text-xs font-medium text-primary hover:underline"
                          >
                            View <ChevronRight className="size-3.5" aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </TeacherSection>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("My Classes")}
        subtitle={t("View and manage your assigned classes and students")}
      />

      {classes.length === 0 ? (
        <TeacherEmptyState
          icon={<BookOpen className="size-4.5" aria-hidden="true" />}
          title={t("No classes assigned yet")}
          description="Contact your school administrator if teaching assignments have not been configured for this session."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((cls) => {
            const detailId = cls.sectionId
              ? `${cls.academicClassId}`
              : cls.academicClassId;
            return (
              <Link
                key={`${cls.academicClassId}:${cls.sectionId ?? "all"}`}
                href={`/portal/teacher/classes/${encodeURIComponent(detailId)}`}
                data-slot="surface"
                className="flex flex-col justify-between gap-3 rounded-[10px] border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-[var(--teacher-surface-subtle)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-semibold text-foreground">
                      {cls.className}
                      {cls.sectionName ? ` · ${cls.sectionName}` : ""}
                    </h2>
                    {cls.isClassTeacher ? (
                      <TeacherStatusIndicator label={t("Class Teacher")} tone="accent" />
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {cls.subjects.map((s) => s.subjectName).join(", ") || t("Subject Teacher")}
                  </p>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Users className="size-3.5" aria-hidden="true" />
                    {cls.studentCount} students
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-medium text-primary">
                    {t("Open Class")}
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
