"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Search, Users } from "lucide-react";
import { formatStudentAttendancePercent } from "@arclivo/portal-core";
import {
  teacherWebApi,
  type TeacherStudentProfileResponse,
  type TeacherStudentsResponse,
} from "../TeacherClientApi";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherPageHeader,
  TeacherSectionCard,
  TeacherStatusIndicator,
  TeacherTabs,
  useTeacherT,
} from "../TeacherPrimitives";

function studentInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "ST"
  );
}

export function TeacherStudentsView({ studentId }: { studentId?: string }) {
  const { t } = useTeacherT();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedBranchId, setSelectedBranchId] = useState("");
  const [page, setPage] = useState(1);

  const [list, setList] = useState<TeacherStudentsResponse | null>(null);
  const [profile, setProfile] = useState<TeacherStudentProfileResponse | null>(null);
  const [profileTab, setProfileTab] = useState<
    "overview" | "attendance" | "homework" | "results" | "remarks"
  >("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  // Sync optional initial query params (e.g. from Class Details "Open Student Directory")
  useEffect(() => {
    if (studentId || typeof window === "undefined") return;
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      const sp = new URLSearchParams(window.location.search);
      const cId = sp.get("classId") ?? "";
      const sId = sp.get("sectionId") ?? "";
      const subId = sp.get("subjectId") ?? "";
      const bId = sp.get("branchId") ?? "";
      const qVal = sp.get("q") ?? "";
      if (cId) setSelectedClassId(cId);
      if (sId) setSelectedSectionId(sId);
      if (subId) setSelectedSubjectId(subId);
      if (bId) setSelectedBranchId(bId);
      if (qVal) {
        setQuery(qVal);
        setDebouncedQuery(qVal);
      }
    });
    return () => {
      active = false;
    };
  }, [studentId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const loadList = useCallback(
    async (signal?: AbortSignal) => {
      const seq = ++requestSeqRef.current;
      setLoading(true);
      setError(null);
      try {
        const payload = await teacherWebApi.students(
          {
            q: debouncedQuery || undefined,
            classId: selectedClassId || undefined,
            sectionId: selectedSectionId || undefined,
            subjectId: selectedSubjectId || undefined,
            branchId: selectedBranchId || undefined,
            page,
            pageSize: 25,
          },
          signal,
        );
        if (!signal?.aborted && seq === requestSeqRef.current) {
          setList(payload);
        }
      } catch (cause) {
        if (!signal?.aborted && seq === requestSeqRef.current) {
          setError(cause instanceof Error ? cause.message : t("Unable to load data"));
        }
      } finally {
        if (!signal?.aborted && seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [
      debouncedQuery,
      selectedClassId,
      selectedSectionId,
      selectedSubjectId,
      selectedBranchId,
      page,
      t,
    ],
  );

  const loadProfile = useCallback(
    async (id: string, signal?: AbortSignal) => {
      const seq = ++requestSeqRef.current;
      setLoading(true);
      setError(null);
      try {
        const payload = await teacherWebApi.studentProfile(id, signal);
        if (!signal?.aborted && seq === requestSeqRef.current) {
          setProfile(payload);
        }
      } catch (cause) {
        if (!signal?.aborted && seq === requestSeqRef.current) {
          setError(cause instanceof Error ? cause.message : t("Unable to load data"));
        }
      } finally {
        if (!signal?.aborted && seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [t],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      if (studentId) {
        void loadProfile(studentId, controller.signal);
      } else {
        void loadList(controller.signal);
      }
    });
    return () => controller.abort();
  }, [studentId, loadList, loadProfile]);

  const availableSections = useMemo(() => {
    const secs = list?.filterOptions.sections ?? [];
    return selectedClassId ? secs.filter((s) => s.classId === selectedClassId) : secs;
  }, [list?.filterOptions.sections, selectedClassId]);

  const hasActiveFilters = Boolean(
    query.trim() || selectedClassId || selectedSectionId || selectedSubjectId || selectedBranchId,
  );

  function clearFilters() {
    setQuery("");
    setDebouncedQuery("");
    setSelectedClassId("");
    setSelectedSectionId("");
    setSelectedSubjectId("");
    setSelectedBranchId("");
    setPage(1);
  }

  // PROFILE VIEW (/portal/teacher/students/[id])
  if (studentId) {
    if (loading && !profile) return <TeacherLoadingState rows={5} />;
    if (error && !profile) {
      return (
        <div className="space-y-4">
          <Link
            href="/portal/teacher/students"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t("My Students")}
          </Link>
          <TeacherErrorState message={error} onRetry={() => void loadProfile(studentId)} />
        </div>
      );
    }
    if (!profile) return <TeacherEmptyState title={t("No students found")} />;

    const homeworkSubmittedCount = profile.homeworkProgress.filter(
      (h) => h.status !== "NOT_SUBMITTED" && h.status !== "DRAFT",
    ).length;
    const examAvg = (() => {
      const scored = profile.publishedExamPerformance.flatMap((ex) =>
        ex.subjectScores.map((s) => (s.maxMarks > 0 ? (s.obtainedMarks / s.maxMarks) * 100 : null)),
      ).filter((v): v is number => v !== null);
      if (scored.length === 0) return null;
      return Math.round((scored.reduce((a, b) => a + b, 0) / scored.length) * 10) / 10;
    })();

    const classLabel = [profile.student.className, profile.student.sectionName]
      .filter(Boolean)
      .join(" · ");

    return (
      <div className="space-y-5">
        <Link
          href="/portal/teacher/students"
          className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("Back to My Students")}
        </Link>

        {/* Student Portal Reference Dark-Green Identity Hero */}
        <section className="flex flex-wrap items-center gap-4 rounded-2xl bg-[#084c3b] p-4 text-white sm:gap-5 sm:p-6">
          <div className="grid size-14 shrink-0 place-items-center rounded-full border border-white/25 bg-white/15 text-lg font-semibold sm:size-[72px]">
            {studentInitials(profile.student.name)}
          </div>
          <div className="min-w-0 flex-1 basis-48 space-y-1 wrap-anywhere">
            <p className="text-xs font-medium text-emerald-100">
              {[profile.student.branchName, profile.student.academicSessionName]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
              {profile.student.name}
            </h1>
            <p className="text-sm text-emerald-50 tabular-nums">
              {[
                classLabel,
                profile.student.rollNumber ? `Roll ${profile.student.rollNumber}` : null,
                profile.student.admissionNumber,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white">
              {profile.isClassTeacherForStudent ? t("Class Teacher") : t("Subject Teacher")}
            </span>
            <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-emerald-50">
              {profile.student.status}
            </span>
          </div>
        </section>

        {/* Academic Summary Strip */}
        <section
          data-slot="surface"
          aria-label="Student summary metrics"
          className="flex divide-x divide-border rounded-[10px] border border-border bg-card py-2.5"
        >
          <div className="flex min-w-0 flex-1 flex-col items-center justify-center px-2 py-1 text-center">
            <span className="text-xs text-muted-foreground">{t("Attendance")}</span>
            <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
              {formatStudentAttendancePercent(profile.attendanceSummary.percentage)}
            </strong>
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {profile.attendanceSummary.presentDays}/{profile.attendanceSummary.eligibleDays}
            </span>
          </div>
          <div className="flex min-w-0 flex-1 flex-col items-center justify-center px-2 py-1 text-center">
            <span className="text-xs text-muted-foreground">{t("Homework")}</span>
            <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
              {homeworkSubmittedCount}/{profile.homeworkProgress.length}
            </strong>
            <span className="text-[11px] text-muted-foreground">{t("Submissions")}</span>
          </div>
          <div className="flex min-w-0 flex-1 flex-col items-center justify-center px-2 py-1 text-center">
            <span className="text-xs text-muted-foreground">{t("Academic Performance")}</span>
            <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
              {formatStudentAttendancePercent(examAvg)}
            </strong>
            <span className="text-[11px] text-muted-foreground">
              {profile.publishedExamPerformance.length} {t("Exams")}
            </span>
          </div>
        </section>

        <TeacherTabs
          label="Student profile sections"
          value={profileTab}
          onChange={setProfileTab}
          items={[
            { value: "overview", label: t("Overview") },
            {
              value: "attendance",
              label: t("Attendance"),
              count: profile.attendanceSummary.totalMarked,
            },
            {
              value: "homework",
              label: t("Homework"),
              count: profile.homeworkProgress.length,
            },
            {
              value: "results",
              label: t("Results"),
              count: profile.publishedExamPerformance.length,
            },
            {
              value: "remarks",
              label: t("Remarks"),
              count: profile.teacherRemarks.length,
            },
          ]}
        />

        {profileTab === "overview" ? (
          <TeacherSectionCard title={t("Academic Information")}>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted-foreground">{t("Class")}</dt>
                <dd className="font-medium text-foreground">{profile.student.className}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("Section")}</dt>
                <dd className="font-medium text-foreground">{profile.student.sectionName ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("Branch")}</dt>
                <dd className="font-medium text-foreground">{profile.student.branchName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("Academic Session")}</dt>
                <dd className="font-medium text-foreground">{profile.student.academicSessionName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("Roll No.")}</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {profile.student.rollNumber ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("Admission No.")}</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {profile.student.admissionNumber}
                </dd>
              </div>
              <div className="col-span-2 sm:col-span-3">
                <dt className="text-xs text-muted-foreground">{t("Authorized Subjects")}</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {profile.student.authorizedSubjects.length === 0 ? (
                    <span className="text-xs text-muted-foreground">Homeroom oversight</span>
                  ) : (
                    profile.student.authorizedSubjects.map((sub) => (
                      <span
                        key={sub.id}
                        className="rounded-md bg-[var(--accent)] px-2 py-0.5 text-xs font-medium text-[var(--accent-foreground)]"
                      >
                        {sub.name}
                      </span>
                    ))
                  )}
                </dd>
              </div>
            </dl>
          </TeacherSectionCard>
        ) : null}

        {(profileTab === "overview" || profileTab === "attendance") ? (
          <TeacherSectionCard
            title={t("Recent Attendance")}
            meta={profile.attendanceSummary.policyName ?? undefined}
          >
            {profile.attendanceSummary.recentDays.length === 0 ? (
              <p className="text-sm text-muted-foreground">No attendance records marked yet.</p>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground tabular-nums">
                  <span>Present: <strong className="text-foreground">{profile.attendanceSummary.presentDays}</strong></span>
                  <span>Absent: <strong className="text-foreground">{profile.attendanceSummary.absentDays}</strong></span>
                  <span>Late: <strong className="text-foreground">{profile.attendanceSummary.lateDays}</strong></span>
                  <span>Half Day: <strong className="text-foreground">{profile.attendanceSummary.halfDays}</strong></span>
                  <span>Leave: <strong className="text-foreground">{profile.attendanceSummary.approvedLeaveDays}</strong></span>
                </div>
                <ul className="divide-y divide-border">
                  {profile.attendanceSummary.recentDays.map((day) => (
                    <li
                      key={day.date}
                      className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0 text-sm"
                    >
                      <span className="tabular-nums text-foreground">{day.date}</span>
                      <TeacherStatusIndicator
                        label={day.status.replace(/_/g, " ")}
                        tone={
                          day.status === "PRESENT"
                            ? "success"
                            : day.status === "ABSENT"
                              ? "error"
                              : day.status === "LATE" || day.status === "HALF_DAY"
                                ? "warning"
                                : "neutral"
                        }
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </TeacherSectionCard>
        ) : null}

        {(profileTab === "overview" || profileTab === "homework") ? (
          <TeacherSectionCard title={t("Recent Homework")}>
            {profile.homeworkProgress.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No homework submissions recorded for your authorized subjects yet.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {profile.homeworkProgress.map((hw) => (
                  <li
                    key={hw.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{hw.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {hw.subjectName}
                        {hw.obtainedMarks != null && hw.maxMarks != null
                          ? ` · ${hw.obtainedMarks}/${hw.maxMarks}`
                          : ""}
                      </p>
                    </div>
                    <TeacherStatusIndicator
                      label={hw.status.replace(/_/g, " ")}
                      tone={hw.status === "GRADED" ? "success" : "neutral"}
                    />
                  </li>
                ))}
              </ul>
            )}
          </TeacherSectionCard>
        ) : null}

        {(profileTab === "overview" || profileTab === "results") ? (
          <TeacherSectionCard title={t("Recent Academic Results")}>
            {profile.publishedExamPerformance.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No published examination results available yet.
              </p>
            ) : (
              <div className="space-y-4">
                {profile.publishedExamPerformance.map((ex) => (
                  <div key={ex.examinationId} className="rounded-lg border border-border p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-foreground">{ex.examinationName}</h3>
                      {ex.percentage != null ? (
                        <TeacherStatusIndicator
                          label={`${ex.percentage}%${ex.overallGrade ? ` (${ex.overallGrade})` : ""}`}
                          tone="accent"
                        />
                      ) : null}
                    </div>
                    <ul className="divide-y divide-border text-xs">
                      {ex.subjectScores.map((sr, i) => (
                        <li key={i} className="flex items-center justify-between py-1.5">
                          <span className="text-foreground">{sr.subjectName}</span>
                          <span className="tabular-nums font-medium text-foreground">
                            {sr.obtainedMarks}/{sr.maxMarks}
                            {sr.grade ? ` · ${sr.grade}` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </TeacherSectionCard>
        ) : null}

        {(profileTab === "overview" || profileTab === "remarks") ? (
          <TeacherSectionCard title={t("Authorized Remarks")}>
            {profile.teacherRemarks.length === 0 ? (
              <p className="text-sm text-muted-foreground">No assessment remarks recorded yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {profile.teacherRemarks.map((rem) => (
                  <li key={rem.id} className="space-y-1 py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-foreground">
                        {rem.role.replace(/_/g, " ")}
                      </span>
                      <TeacherStatusIndicator label={rem.status} tone="neutral" />
                    </div>
                    <p className="text-sm text-muted-foreground">{rem.text}</p>
                  </li>
                ))}
              </ul>
            )}
          </TeacherSectionCard>
        ) : null}
      </div>
    );
  }

  // DIRECTORY VIEW (/portal/teacher/students)
  const summary = list?.summary ?? {
    totalStudentsCount: 0,
    assignedClassesCount: 0,
    assignedSubjectsCount: 0,
  };
  const pag = list?.pagination ?? { page: 1, pageSize: 25, totalCount: 0, totalPages: 1, hasMore: false };
  const startIdx = pag.totalCount === 0 ? 0 : (pag.page - 1) * pag.pageSize + 1;
  const endIdx = Math.min(pag.page * pag.pageSize, pag.totalCount);

  return (
    <div className="space-y-5">
      <TeacherPageHeader
        title={t("My Students")}
        subtitle={t("View students from your assigned classes and sections.")}
      />

      {/* Horizontal Summary Strip */}
      <section
        data-slot="surface"
        aria-label="Students summary"
        className="flex divide-x divide-border rounded-[10px] border border-border bg-card py-2.5"
      >
        <div className="flex min-w-0 flex-1 flex-col items-center justify-center px-2 py-1 text-center">
          <span className="text-xs text-muted-foreground">{t("Total Students")}</span>
          <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
            {summary.totalStudentsCount}
          </strong>
        </div>
        <div className="flex min-w-0 flex-1 flex-col items-center justify-center px-2 py-1 text-center">
          <span className="text-xs text-muted-foreground">{t("Assigned Classes")}</span>
          <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
            {String(summary.assignedClassesCount).padStart(2, "0")}
          </strong>
        </div>
        <div className="flex min-w-0 flex-1 flex-col items-center justify-center px-2 py-1 text-center">
          <span className="text-xs text-muted-foreground">{t("Assigned Subjects")}</span>
          <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
            {String(summary.assignedSubjectsCount).padStart(2, "0")}
          </strong>
        </div>
      </section>

      {/* Search & Dependent Filters */}
      <section
        data-slot="surface"
        className="space-y-3 rounded-[10px] border border-border bg-card p-3.5 sm:p-4"
      >
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, roll number or admission number..."
            aria-label={t("My Students")}
            className="h-10 w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={t("Class")}
            value={selectedClassId}
            onChange={(e) => {
              const nextClass = e.target.value;
              setSelectedClassId(nextClass);
              if (
                selectedSectionId &&
                !(list?.filterOptions.sections ?? []).some(
                  (s) => s.id === selectedSectionId && (!nextClass || s.classId === nextClass),
                )
              ) {
                setSelectedSectionId("");
              }
              setPage(1);
            }}
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <option value="">{t("All classes")}</option>
            {(list?.filterOptions.classes ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {availableSections.length > 0 ? (
            <select
              aria-label={t("Section")}
              value={selectedSectionId}
              onChange={(e) => {
                setSelectedSectionId(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <option value="">{t("All sections")}</option>
              {availableSections.map((s) => (
                <option key={s.id} value={s.id}>
                  {selectedClassId ? s.name : `${s.className} ${s.name}`}
                </option>
              ))}
            </select>
          ) : null}

          {(list?.filterOptions.subjects.length ?? 0) > 0 ? (
            <select
              aria-label={t("Subjects")}
              value={selectedSubjectId}
              onChange={(e) => {
                setSelectedSubjectId(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <option value="">{t("All subjects")}</option>
              {(list?.filterOptions.subjects ?? []).map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
          ) : null}

          {(list?.filterOptions.branches.length ?? 0) > 1 ? (
            <select
              aria-label={t("Branch")}
              value={selectedBranchId}
              onChange={(e) => {
                setSelectedBranchId(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <option value="">{t("All branches")}</option>
              {(list?.filterOptions.branches ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          ) : null}

          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-9 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              {t("Clear Filters")}
            </button>
          ) : null}
        </div>
      </section>

      {error && !list ? (
        <TeacherErrorState message={error} onRetry={() => void loadList()} />
      ) : loading && !list ? (
        <TeacherLoadingState rows={5} />
      ) : !list || list.students.length === 0 ? (
        <TeacherEmptyState
          icon={<Users className="size-5" aria-hidden="true" />}
          title={t("No students found")}
          description="Only students enrolled in your assigned classes and sections appear here."
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-9 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
              >
                {t("Clear Filters")}
              </button>
            ) : undefined
          }
        />
      ) : (
        <div
          data-slot="surface"
          className="overflow-hidden rounded-[10px] border border-border bg-card"
        >
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">{t("Student")}</th>
                  <th className="px-4 py-2.5">{t("Roll No.")}</th>
                  <th className="px-4 py-2.5">{t("Class")}</th>
                  <th className="px-4 py-2.5">{t("Admission No.")}</th>
                  <th className="px-4 py-2.5">{t("Attendance")}</th>
                  <th className="px-4 py-2.5 text-right">{t("Profile")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {list.students.map((st) => (
                  <tr key={st.enrollmentId} className="hover:bg-[var(--teacher-surface-subtle)]">
                    <td className="px-4 py-2.5">
                      <Link
                        href={`/portal/teacher/students/${st.id}`}
                        className="flex items-center gap-2.5 font-medium text-foreground hover:text-primary"
                      >
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-xs font-semibold text-[var(--accent-foreground)]">
                          {studentInitials(st.name)}
                        </span>
                        <span className="truncate">{st.name}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-muted-foreground">
                      {st.rollNumber ?? "—"}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {[st.className, st.sectionName].filter(Boolean).join("-")}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-muted-foreground">
                      {st.admissionNumber}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums font-medium text-foreground">
                      {formatStudentAttendancePercent(st.attendancePercentage)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Link
                        href={`/portal/teacher/students/${st.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        {t("View")}
                        <ChevronRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Rows */}
          <ul className="divide-y divide-border sm:hidden">
            {list.students.map((st) => (
              <li key={st.enrollmentId}>
                <Link
                  href={`/portal/teacher/students/${st.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-xs font-semibold text-[var(--accent-foreground)]">
                      {studentInitials(st.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{st.name}</p>
                      <p className="truncate text-xs text-muted-foreground tabular-nums">
                        {[st.className, st.sectionName].filter(Boolean).join(" ")}
                        {st.rollNumber ? ` · Roll ${st.rollNumber}` : ""}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {t("Attendance")}{" "}
                        <strong className="font-medium text-foreground">
                          {formatStudentAttendancePercent(st.attendancePercentage)}
                        </strong>
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground">
            <span className="tabular-nums">
              {t("Showing")} {startIdx}–{endIdx} of {pag.totalCount}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pag.page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 font-medium text-foreground hover:bg-muted disabled:opacity-45"
              >
                <ChevronLeft className="size-3.5" aria-hidden="true" />
                {t("Previous")}
              </button>
              <button
                type="button"
                disabled={!pag.hasMore || loading}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 font-medium text-foreground hover:bg-muted disabled:opacity-45"
              >
                {t("Next")}
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
