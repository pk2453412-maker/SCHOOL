"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Search, Users } from "lucide-react";
import {
  teacherWebApi,
  type TeacherStudentProfileResponse,
  type TeacherStudentsResponse,
} from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherMetric,
  TeacherPageHeader,
  TeacherSection,
  TeacherStatusIndicator,
  useTeacherT,
} from "../TeacherPrimitives";

export function TeacherStudentsView({ studentId }: { studentId?: string }) {
  const { t } = useTeacherT();
  const [query, setQuery] = useState("");
  const [list, setList] = useState<TeacherStudentsResponse | null>(null);
  const [profile, setProfile] = useState<TeacherStudentProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadList = useCallback(async (searchText: string, signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await teacherWebApi.students({ q: searchText || undefined }, signal);
      setList(payload);
    } catch (cause) {
      if (!signal?.aborted) {
        setError(cause instanceof Error ? cause.message : t("Unable to load data"));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [t]);

  const loadProfile = useCallback(async (id: string, signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await teacherWebApi.studentProfile(id, signal);
      setProfile(payload);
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
    if (studentId) {
      void Promise.resolve().then(() => {
        if (!controller.signal.aborted) void loadProfile(studentId, controller.signal);
      });
    } else {
      const timer = window.setTimeout(() => {
        void loadList(query.trim(), controller.signal);
      }, 250);
      return () => {
        window.clearTimeout(timer);
        controller.abort();
      };
    }
    return () => controller.abort();
  }, [studentId, query, loadList, loadProfile]);

  if (studentId) {
    if (loading && !profile) return <TeacherLoadingState rows={5} />;
    if (error && !profile) return <TeacherErrorState message={error} onRetry={() => void loadProfile(studentId)} />;
    if (!profile) return null;

    return (
      <div className="space-y-6">
        <TeacherPageHeader
          eyebrow={t("My Students")}
          title={profile.student.name}
          subtitle={`${profile.student.className}${profile.student.sectionName ? ` · ${profile.student.sectionName}` : ""} · Adm. ${profile.student.admissionNumber}${profile.student.rollNumber ? ` · Roll ${profile.student.rollNumber}` : ""}`}
          action={
            <TeacherStatusIndicator
              label={profile.student.status}
              tone={profile.student.status === "ACTIVE" ? "success" : "neutral"}
            />
          }
        />

        <Link
          href="/portal/teacher/students"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          {t("My Students")}
        </Link>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <TeacherMetric
            label="Attendance"
            value={profile.attendanceSummary.percentage !== null ? `${profile.attendanceSummary.percentage}%` : "—"}
            meta={`${profile.attendanceSummary.presentDays}/${profile.attendanceSummary.totalMarked} present`}
            tone="accent"
          />
          <TeacherMetric label="Present Days" value={profile.attendanceSummary.presentDays} tone="success" />
          <TeacherMetric label="Absent Days" value={profile.attendanceSummary.absentDays} tone={profile.attendanceSummary.absentDays > 0 ? "warning" : "default"} />
          <TeacherMetric label="Homework Records" value={profile.homeworkProgress.length} />
        </div>

        <TeacherSection title={t("Homework")}>
          {profile.homeworkProgress.length === 0 ? (
            <TeacherEmptyState title="No homework submissions recorded" />
          ) : (
            <div data-slot="surface" className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card">
              {profile.homeworkProgress.map((hw) => (
                <div key={hw.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{hw.title}</p>
                    <p className="text-xs text-muted-foreground">{hw.subjectName}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {hw.obtainedMarks !== null && hw.maxMarks !== null ? (
                      <span className="tabular-nums text-xs font-medium text-foreground">
                        {hw.obtainedMarks}/{hw.maxMarks}
                      </span>
                    ) : null}
                    <TeacherStatusIndicator label={hw.status} tone={hw.status === "GRADED" ? "success" : "accent"} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </TeacherSection>

        {profile.publishedExamPerformance.length > 0 ? (
          <TeacherSection title={t("Examinations")}>
            <div className="space-y-3">
              {profile.publishedExamPerformance.map((ex) => (
                <div key={ex.examinationId} data-slot="surface" className="overflow-hidden rounded-[10px] border border-border bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">{ex.examinationName}</p>
                    <span className="tabular-nums text-sm font-semibold text-primary">
                      {ex.percentage !== null ? `${ex.percentage}%` : "—"} {ex.overallGrade ? `(${ex.overallGrade})` : ""}
                    </span>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {ex.subjectScores.map((s) => (
                      <div key={s.subjectName} className="flex items-center justify-between rounded-md border border-border bg-muted/30 px-3 py-2 text-xs">
                        <span className="truncate font-medium text-foreground">{s.subjectName}</span>
                        <span className="tabular-nums text-muted-foreground">
                          {s.obtainedMarks}/{s.maxMarks}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </TeacherSection>
        ) : null}

        {profile.teacherRemarks.length > 0 ? (
          <TeacherSection title="Teacher Remarks">
            <div data-slot="surface" className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card">
              {profile.teacherRemarks.map((r) => (
                <div key={r.id} className="space-y-1 px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">{r.role.replace(/_/g, " ")}</span>
                    <TeacherStatusIndicator label={r.status} tone={r.status === "PUBLISHED" ? "success" : "neutral"} />
                  </div>
                  <p className="text-sm text-foreground">{r.text}</p>
                </div>
              ))}
            </div>
          </TeacherSection>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <TeacherPageHeader
        title={t("My Students")}
        subtitle="Search students across your assigned classes and sections"
      />

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, admission number or roll..."
          aria-label="Search assigned students"
          className="w-full rounded-md border border-border bg-background py-2 pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        />
      </div>

      {loading && !list ? (
        <TeacherLoadingState rows={5} />
      ) : error && !list ? (
        <TeacherErrorState message={error} onRetry={() => void loadList(query.trim())} />
      ) : list && list.students.length === 0 ? (
        <TeacherEmptyState
          icon={<Users className="size-4.5" aria-hidden="true" />}
          title="No assigned students found"
        />
      ) : list ? (
        <div
          data-slot="surface"
          className="overflow-x-auto rounded-[10px] border border-border bg-card"
        >
          <table className="w-full min-w-[580px] text-left text-sm">
            <thead className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Student</th>
                <th className="px-4 py-2.5">Class</th>
                <th className="px-4 py-2.5">Admission No.</th>
                <th className="px-4 py-2.5">Attendance</th>
                <th className="px-4 py-2.5 text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {list.students.map((st) => (
                <tr key={st.id} className="hover:bg-muted/30">
                  <td className="px-4 py-2.5 font-medium text-foreground">{st.name}</td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground">
                    {st.className}
                    {st.sectionName ? ` · ${st.sectionName}` : ""}
                  </td>
                  <td className="tabular-nums px-4 py-2.5 text-xs text-muted-foreground">
                    {st.admissionNumber}
                  </td>
                  <td className="tabular-nums px-4 py-2.5 text-xs font-medium text-foreground">
                    {st.attendancePercentage !== null ? `${st.attendancePercentage}%` : "—"}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Link
                      href={`/portal/teacher/students/${st.id}`}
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
      ) : null}
    </div>
  );
}
