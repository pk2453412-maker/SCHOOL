"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CalendarClock,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileSpreadsheet,
  FolderOpen,
  LayoutGrid,
  List,
  MapPin,
  NotebookPen,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import {
  buildTeacherClassDetailHref,
  formatStudentAttendancePercent,
  naturalCompareRollNumber,
} from "@arclivo/portal-core";
import {
  teacherWebApi,
  type TeacherClassDetail,
  type TeacherClassesResponse,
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

function initialsFor(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "ST"
  );
}

function classQuickLinks(cls: TeacherClassDetail, subjectId?: string) {
  const qs = new URLSearchParams();
  qs.set("classId", cls.academicClassId);
  if (cls.sectionId) qs.set("sectionId", cls.sectionId);
  if (subjectId) qs.set("subjectId", subjectId);
  else if (cls.subjects.length === 1 && cls.subjects[0]?.subjectId) {
    qs.set("subjectId", cls.subjects[0].subjectId);
  }
  const suffix = `?${qs.toString()}`;
  return {
    attendance: `/portal/teacher/attendance${suffix}`,
    homework: `/portal/teacher/homework${suffix}`,
    materials: `/portal/lms/materials${suffix}`,
    marks: `/portal/teacher/marks${suffix}`,
    students: `/portal/teacher/students${suffix}`,
  };
}

export function TeacherClassesView({
  classId,
  sectionId,
}: {
  classId?: string;
  sectionId?: string | null;
}) {
  const { t } = useTeacherT();
  const router = useRouter();
  const [data, setData] = useState<TeacherClassesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Index filters
  const [classSearch, setClassSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [viewLayout, setViewLayout] = useState<"grid" | "list">("grid");
  const [switchingContext, setSwitchingContext] = useState(false);

  // Detail tab & roster controls
  const [detailTab, setDetailTab] = useState<"overview" | "students" | "timetable" | "subjects">(
    "overview",
  );
  const [rosterSearch, setRosterSearch] = useState("");
  const [debouncedRosterSearch, setDebouncedRosterSearch] = useState("");
  const [rosterSort, setRosterSort] = useState<"roll" | "name">("roll");
  const [rosterPage, setRosterPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedRosterSearch(rosterSearch.trim());
      setRosterPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [rosterSearch]);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const payload = await teacherWebApi.classes(
          classId
            ? {
                classId,
                sectionId: sectionId ?? undefined,
                q: debouncedRosterSearch || undefined,
                sort: rosterSort,
                page: rosterPage,
                pageSize: 25,
                includeStudents: true,
              }
            : { includeStudents: false },
          signal,
        );
        if (!signal?.aborted) setData(payload);
      } catch (cause) {
        if (!signal?.aborted) {
          setError(cause instanceof Error ? cause.message : t("Unable to load data"));
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [classId, sectionId, debouncedRosterSearch, rosterSort, rosterPage, t],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  async function handleSwitchSession(nextSessionId: string) {
    if (!nextSessionId || switchingContext) return;
    setSwitchingContext(true);
    try {
      await teacherWebApi.switchSession(nextSessionId);
      setRosterPage(1);
      router.refresh();
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("Unable to load data"));
    } finally {
      setSwitchingContext(false);
    }
  }

  async function handleSwitchBranch(nextBranchId: string) {
    if (!nextBranchId || switchingContext) return;
    setSwitchingContext(true);
    try {
      await teacherWebApi.switchBranch(nextBranchId);
      setRosterPage(1);
      router.refresh();
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("Unable to load data"));
    } finally {
      setSwitchingContext(false);
    }
  }

  const allSubjects = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    for (const cls of data?.classes ?? []) {
      for (const s of cls.subjects) {
        if (!map.has(s.subjectId)) map.set(s.subjectId, { id: s.subjectId, name: s.subjectName });
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [data?.classes]);

  const filteredClasses = useMemo(() => {
    const needle = classSearch.trim().toLowerCase();
    return (data?.classes ?? []).filter((cls) => {
      if (subjectFilter && !cls.subjects.some((s) => s.subjectId === subjectFilter)) {
        return false;
      }
      if (!needle) return true;
      const haystack = [
        cls.className,
        cls.sectionName ?? "",
        cls.branchName,
        ...cls.subjects.map((s) => `${s.subjectName} ${s.subjectCode}`),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [data?.classes, classSearch, subjectFilter]);

  if (loading && !data) return <TeacherLoadingState rows={5} />;
  if (error && !data) {
    return (
      <div className="space-y-4">
        {classId ? (
          <Link
            href="/portal/teacher/classes"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t("Back to My Classes")}
          </Link>
        ) : null}
        <TeacherErrorState
          title={classId ? t("Class or section unavailable") : undefined}
          message={error}
          onRetry={() => void load()}
        />
      </div>
    );
  }

  // DETAIL VIEW (/portal/teacher/classes/[id]?sectionId=...)
  if (classId) {
    const ambiguous = data?.ambiguousSections ?? [];
    if (ambiguous.length > 0) {
      return (
        <div className="space-y-5">
          <Link
            href="/portal/teacher/classes"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t("Back to My Classes")}
          </Link>
          <TeacherPageHeader
            title={t("Select a Section")}
            subtitle="You teach multiple sections in this class. Choose the exact section to open."
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ambiguous.map((sec) => (
              <Link
                key={`${sec.academicClassId}:${sec.sectionId ?? "ALL"}`}
                href={buildTeacherClassDetailHref(sec.academicClassId, sec.sectionId)}
                data-slot="surface"
                className="flex flex-col justify-between gap-3 rounded-[10px] border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-[var(--teacher-surface-subtle)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-foreground">
                      {[sec.className, sec.sectionName].filter(Boolean).join(" · ")}
                    </h2>
                    <p className="text-xs text-muted-foreground">{sec.branchName}</p>
                  </div>
                  <TeacherStatusIndicator
                    label={sec.isClassTeacher ? t("Class Teacher") : t("Subject Teacher")}
                    tone={sec.isClassTeacher ? "accent" : "neutral"}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {sec.subjects.map((s) => s.subjectName).join(", ") || t("Homeroom section")} ·{" "}
                  {sec.studentCount} {t("Students")}
                </p>
              </Link>
            ))}
          </div>
        </div>
      );
    }

    const selected = data?.selectedClass ?? null;
    if (!selected) {
      return (
        <div className="space-y-4">
          <Link
            href="/portal/teacher/classes"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t("Back to My Classes")}
          </Link>
          <TeacherEmptyState
            icon={<Users className="size-5" aria-hidden="true" />}
            title={t("Class or section unavailable")}
            description="This class or section is not assigned to you in the current academic session or branch."
            action={
              <Link
                href="/portal/teacher/classes"
                className="inline-flex min-h-9 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
              >
                {t("Back to My Classes")}
              </Link>
            }
          />
        </div>
      );
    }

    const links = classQuickLinks(selected);
    const titleLabel = [selected.className, selected.sectionName].filter(Boolean).join(" · ");
    const sortedRoster = [...selected.students].sort((a, b) =>
      rosterSort === "roll"
        ? naturalCompareRollNumber(a.rollNumber, b.rollNumber) || a.name.localeCompare(b.name)
        : a.name.localeCompare(b.name) || naturalCompareRollNumber(a.rollNumber, b.rollNumber),
    );
    const pag = selected.rosterPagination ?? {
      page: 1,
      pageSize: 25,
      totalCount: selected.studentCount,
      totalPages: 1,
      hasMore: false,
    };
    const startItem = pag.totalCount === 0 ? 0 : (pag.page - 1) * pag.pageSize + 1;
    const endItem = Math.min(pag.page * pag.pageSize, pag.totalCount);

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/portal/teacher/classes"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t("Back to My Classes")}
          </Link>
          {error ? (
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex min-h-8 items-center gap-1.5 text-xs font-medium text-[var(--destructive)] hover:underline"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              {t("Retry")}
            </button>
          ) : null}
        </div>

        <TeacherPageHeader
          title={titleLabel}
          subtitle={[selected.branchName, data?.context.academicSessionName]
            .filter(Boolean)
            .join(" · ")}
          action={
            <TeacherStatusIndicator
              label={selected.isClassTeacher ? t("Class Teacher") : t("Subject Teacher")}
              tone={selected.isClassTeacher ? "accent" : "neutral"}
            />
          }
        />

        {/* Horizontal Summary Strip */}
        <section
          data-slot="surface"
          aria-label="Class summary"
          className="flex divide-x divide-border rounded-[10px] border border-border bg-card py-2.5"
        >
          <div className="flex min-w-0 flex-1 flex-col items-center justify-center px-2 py-1 text-center">
            <span className="text-xs text-muted-foreground">{t("Students")}</span>
            <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
              {selected.studentCount}
            </strong>
          </div>
          <div className="flex min-w-0 flex-1 flex-col items-center justify-center px-2 py-1 text-center">
            <span className="text-xs text-muted-foreground">{t("Subjects")}</span>
            <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
              {selected.subjects.length}
            </strong>
          </div>
          <div className="flex min-w-0 flex-1 flex-col items-center justify-center px-2 py-1 text-center">
            <span className="text-xs text-muted-foreground">{t("Today's Periods")}</span>
            <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
              {selected.todayPeriods?.length ?? 0}
            </strong>
          </div>
        </section>

        <TeacherTabs
          label="Class detail sections"
          value={detailTab}
          onChange={setDetailTab}
          items={[
            { value: "overview", label: t("Overview") },
            { value: "students", label: t("Students"), count: selected.studentCount },
            {
              value: "timetable",
              label: t("Timetable"),
              count: selected.todayPeriods?.length ?? 0,
            },
            { value: "subjects", label: t("Subjects"), count: selected.subjects.length },
          ]}
        />

        {detailTab === "overview" ? (
          <div className="space-y-5">
            <div className="grid gap-4 lg:grid-cols-2">
              <TeacherSectionCard title={t("Class Information")}>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("Class")}</dt>
                    <dd className="font-medium text-foreground">{selected.className}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("Section")}</dt>
                    <dd className="font-medium text-foreground">{selected.sectionName ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("Branch")}</dt>
                    <dd className="font-medium text-foreground">{selected.branchName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("Responsibility")}</dt>
                    <dd className="font-medium text-foreground">
                      {selected.isClassTeacher ? t("Class Teacher") : t("Subject Teacher")}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-muted-foreground">{t("Subjects")}</dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                      {selected.subjects.length === 0 ? (
                        <span className="text-xs text-muted-foreground">Homeroom oversight</span>
                      ) : (
                        selected.subjects.map((sub) => (
                          <span
                            key={sub.subjectId}
                            className="rounded-md bg-[var(--accent)] px-2 py-0.5 text-xs font-medium text-[var(--accent-foreground)]"
                          >
                            {sub.subjectName}
                          </span>
                        ))
                      )}
                    </dd>
                  </div>
                </dl>
              </TeacherSectionCard>

              <TeacherSectionCard title={t("Quick Actions")}>
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    href={links.attendance}
                    className="flex min-h-11 items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-[var(--teacher-surface-subtle)]"
                  >
                    <CheckSquare className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="truncate">{t("Take Attendance")}</span>
                  </Link>
                  <Link
                    href={links.homework}
                    className="flex min-h-11 items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-[var(--teacher-surface-subtle)]"
                  >
                    <NotebookPen className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="truncate">{t("Homework")}</span>
                  </Link>
                  <Link
                    href={links.materials}
                    className="flex min-h-11 items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-[var(--teacher-surface-subtle)]"
                  >
                    <FolderOpen className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="truncate">{t("Study Materials")}</span>
                  </Link>
                  <Link
                    href={links.marks}
                    className="flex min-h-11 items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-[var(--teacher-surface-subtle)]"
                  >
                    <FileSpreadsheet className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="truncate">{t("Marks Entry")}</span>
                  </Link>
                </div>
              </TeacherSectionCard>
            </div>

            <TeacherSectionCard
              title={t("Today's Classes")}
              actionLabel={t("View Timetable")}
              actionHref="/portal/teacher/schedule"
            >
              {!selected.todayPeriods || selected.todayPeriods.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("No periods scheduled today for this section.")}
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {selected.todayPeriods.map((p) => (
                    <li
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">{p.subjectName}</p>
                        <p className="text-xs text-muted-foreground">
                          <span className="tabular-nums">
                            {p.startTime} – {p.endTime}
                          </span>
                          {p.roomCode ? ` · ${t("Room")} ${p.roomCode}` : ""}
                        </p>
                      </div>
                      <TeacherStatusIndicator
                        label={
                          p.kind === "CANCELLED"
                            ? t("Cancelled")
                            : p.isSubstitute
                              ? t("Substitute")
                              : p.isCurrent
                                ? t("Current")
                                : t("Scheduled")
                        }
                        tone={
                          p.kind === "CANCELLED"
                            ? "error"
                            : p.isSubstitute
                              ? "warning"
                              : p.isCurrent
                                ? "success"
                                : "neutral"
                        }
                      />
                    </li>
                  ))}
                </ul>
              )}
            </TeacherSectionCard>
          </div>
        ) : null}

        {(detailTab === "overview" || detailTab === "students") ? (
          <TeacherSectionCard
            title={`${t("Student Roster")} (${selected.studentCount})`}
            action={
              <Link
                href={links.students}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                {t("Open Student Directory")}
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </Link>
            }
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
              <div className="relative min-w-[200px] flex-1 max-w-sm">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={rosterSearch}
                  onChange={(e) => setRosterSearch(e.target.value)}
                  placeholder="Search name, roll number or admission no..."
                  aria-label="Search roster"
                  className="h-9 w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                />
              </div>
              <select
                aria-label="Sort student roster"
                value={rosterSort}
                onChange={(e) => {
                  setRosterSort(e.target.value as "roll" | "name");
                  setRosterPage(1);
                }}
                className="h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <option value="roll">{t("Sort by Roll No.")}</option>
                <option value="name">{t("Sort by Name")}</option>
              </select>
            </div>

            {loading && selected.students.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">{t("Loading...")}</p>
            ) : sortedRoster.length === 0 ? (
              <TeacherEmptyState
                title={t("No students found")}
                description="No active enrollments match your current search in this section."
              />
            ) : (
              <>
                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2.5">{t("Roll No.")}</th>
                        <th className="px-3 py-2.5">{t("Student")}</th>
                        <th className="px-3 py-2.5">{t("Admission No.")}</th>
                        <th className="px-3 py-2.5">{t("Attendance")}</th>
                        <th className="px-3 py-2.5 text-right">{t("Profile")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {sortedRoster.map((student) => (
                        <tr key={student.enrollmentId} className="hover:bg-muted/30">
                          <td className="px-3 py-2.5 tabular-nums text-muted-foreground">
                            {student.rollNumber ?? "—"}
                          </td>
                          <td className="px-3 py-2.5">
                            <Link
                              href={`/portal/teacher/students/${student.studentId}`}
                              className="flex items-center gap-2.5 font-medium text-foreground hover:text-primary"
                            >
                              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-[11px] font-semibold text-[var(--accent-foreground)]">
                                {initialsFor(student.name)}
                              </span>
                              <span className="truncate">{student.name}</span>
                            </Link>
                          </td>
                          <td className="px-3 py-2.5 tabular-nums text-muted-foreground">
                            {student.admissionNumber}
                          </td>
                          <td className="px-3 py-2.5 tabular-nums font-medium text-foreground">
                            {formatStudentAttendancePercent(student.attendancePercentage)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <Link
                              href={`/portal/teacher/students/${student.studentId}`}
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

                <ul className="divide-y divide-border sm:hidden">
                  {sortedRoster.map((student) => (
                    <li key={student.enrollmentId} className="py-2.5 first:pt-0 last:pb-0">
                      <Link
                        href={`/portal/teacher/students/${student.studentId}`}
                        className="flex items-center justify-between gap-2"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-xs font-semibold text-[var(--accent-foreground)]">
                            {initialsFor(student.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {student.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground tabular-nums">
                              {student.rollNumber ? `Roll ${student.rollNumber} · ` : ""}
                              {student.admissionNumber}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-foreground tabular-nums">
                          <span>{formatStudentAttendancePercent(student.attendancePercentage)}</span>
                          <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>

                {pag.totalPages > 1 ? (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      {t("Showing")} {startItem}–{endItem} of {pag.totalCount}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={pag.page <= 1}
                        onClick={() => setRosterPage((p) => Math.max(1, p - 1))}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 font-medium text-foreground hover:bg-muted disabled:opacity-45"
                      >
                        <ChevronLeft className="size-3.5" aria-hidden="true" />
                        {t("Previous")}
                      </button>
                      <button
                        type="button"
                        disabled={!pag.hasMore}
                        onClick={() => setRosterPage((p) => p + 1)}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 font-medium text-foreground hover:bg-muted disabled:opacity-45"
                      >
                        {t("Next")}
                        <ChevronRight className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </TeacherSectionCard>
        ) : null}

        {detailTab === "timetable" ? (
          <TeacherSectionCard
            title={t("Today's Classes")}
            meta={data?.context.todayDate}
            actionLabel={t("Weekly View")}
            actionHref="/portal/teacher/schedule"
          >
            {!selected.todayPeriods || selected.todayPeriods.length === 0 ? (
              <TeacherEmptyState
                icon={<CalendarClock className="size-5" aria-hidden="true" />}
                title={t("No periods scheduled today")}
                description="View the full weekly teaching schedule in My Timetable."
              />
            ) : (
              <ul className="divide-y divide-border">
                {selected.todayPeriods.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{p.subjectName}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.periodLabel} ·{" "}
                        <span className="tabular-nums">
                          {p.startTime} – {p.endTime}
                        </span>
                        {p.roomCode ? ` · ${t("Room")} ${p.roomCode}` : ""}
                      </p>
                    </div>
                    <TeacherStatusIndicator
                      label={p.isCurrent ? t("Current") : p.isSubstitute ? t("Substitute") : t("Scheduled")}
                      tone={p.isCurrent ? "success" : p.isSubstitute ? "warning" : "neutral"}
                    />
                  </li>
                ))}
              </ul>
            )}
          </TeacherSectionCard>
        ) : null}

        {detailTab === "subjects" ? (
          <div className="space-y-4">
            <TeacherSectionCard title={t("Assigned Subjects")}>
              {selected.subjects.length === 0 ? (
                <TeacherEmptyState title="No subject assignments directly attached" />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {selected.subjects.map((sub) => {
                    const subLinks = classQuickLinks(selected, sub.subjectId);
                    return (
                      <div
                        key={sub.subjectId}
                        className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-background p-4"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <BookOpen className="size-4 text-primary" aria-hidden="true" />
                            <h3 className="text-sm font-semibold text-foreground">
                              {sub.subjectName}
                            </h3>
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">{sub.subjectCode}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Link
                            href={subLinks.homework}
                            className="inline-flex h-8 items-center rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                          >
                            {t("Homework")}
                          </Link>
                          <Link
                            href={subLinks.materials}
                            className="inline-flex h-8 items-center rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                          >
                            {t("Study Materials")}
                          </Link>
                          <Link
                            href={subLinks.marks}
                            className="inline-flex h-8 items-center rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                          >
                            {t("Marks Entry")}
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </TeacherSectionCard>

            {selected.digitalClassrooms.length > 0 ? (
              <TeacherSectionCard title="Digital Classrooms">
                <ul className="divide-y divide-border">
                  {selected.digitalClassrooms.map((dc) => (
                    <li key={dc.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{dc.title}</p>
                        <p className="text-xs text-muted-foreground">{dc.subjectName}</p>
                      </div>
                      <Link
                        href={classQuickLinks(selected, dc.subjectId).materials}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        {t("Open")}
                        <ChevronRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </TeacherSectionCard>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }

  // INDEX VIEW (/portal/teacher/classes)
  const summary = data?.summary ?? {
    assignedClassesCount: 0,
    totalStudentsCount: 0,
    assignedSubjectsCount: 0,
    homeroomClassesCount: 0,
  };
  const ctx = data?.context;

  return (
    <div className="space-y-5">
      <TeacherPageHeader
        title={t("My Classes")}
        subtitle={t("Manage your assigned classes and teaching responsibilities.")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {ctx && ctx.availableSessions.length > 0 ? (
              <select
                aria-label={t("Academic session")}
                disabled={switchingContext}
                value={ctx.academicSessionId ?? ""}
                onChange={(e) => void handleSwitchSession(e.target.value)}
                className="h-9 max-w-44 rounded-md border border-input bg-card px-2.5 text-xs font-medium text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {ctx.availableSessions.map((ses) => (
                  <option key={ses.id} value={ses.id}>
                    {ses.name}
                    {ses.isArchived ? ` · ${t("Archived")}` : ""}
                  </option>
                ))}
              </select>
            ) : null}
            {ctx && ctx.canSwitchBranch && ctx.authorizedBranches.length > 1 ? (
              <select
                aria-label={t("Branch")}
                disabled={switchingContext}
                value={ctx.branchId ?? ""}
                onChange={(e) => void handleSwitchBranch(e.target.value)}
                className="h-9 max-w-44 rounded-md border border-input bg-card px-2.5 text-xs font-medium text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {ctx.authorizedBranches.map((br) => (
                  <option key={br.id} value={br.id}>
                    {br.name}
                  </option>
                ))}
              </select>
            ) : ctx?.branchName ? (
              <span className="inline-flex h-9 items-center rounded-md border border-border bg-card px-2.5 text-xs text-muted-foreground">
                {ctx.branchName}
              </span>
            ) : null}
          </div>
        }
      />

      {/* Horizontal Summary Strip */}
      <section
        data-slot="surface"
        aria-label="Classes summary"
        className="grid grid-cols-2 divide-y divide-border rounded-[10px] border border-border bg-card sm:grid-cols-4 sm:divide-x sm:divide-y-0"
      >
        <div className="flex min-w-0 flex-col items-center justify-center px-3 py-3 text-center">
          <span className="text-xs text-muted-foreground">{t("Assigned Classes")}</span>
          <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
            {String(summary.assignedClassesCount).padStart(2, "0")}
          </strong>
        </div>
        <div className="flex min-w-0 flex-col items-center justify-center border-l border-border px-3 py-3 text-center sm:border-l-0">
          <span className="text-xs text-muted-foreground">{t("Students")}</span>
          <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
            {String(summary.totalStudentsCount).padStart(2, "0")}
          </strong>
        </div>
        <div className="flex min-w-0 flex-col items-center justify-center px-3 py-3 text-center">
          <span className="text-xs text-muted-foreground">{t("Subjects")}</span>
          <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
            {String(summary.assignedSubjectsCount).padStart(2, "0")}
          </strong>
        </div>
        <div className="flex min-w-0 flex-col items-center justify-center border-l border-border px-3 py-3 text-center sm:border-l-0">
          <span className="text-xs text-muted-foreground">{t("Homeroom Classes")}</span>
          <strong className="tabular-nums text-xl font-semibold text-foreground sm:text-2xl">
            {String(summary.homeroomClassesCount).padStart(2, "0")}
          </strong>
        </div>
      </section>

      {/* Filter & Layout Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 max-w-sm">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={classSearch}
              onChange={(e) => setClassSearch(e.target.value)}
              placeholder="Search classes or subjects..."
              aria-label="Search classes or subjects"
              className="h-9 w-full rounded-md border border-input bg-card pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            />
          </div>
          {allSubjects.length > 0 ? (
            <select
              aria-label="Filter by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-card px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <option value="">{t("All subjects")}</option>
              {allSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          ) : null}
        </div>
        <div
          role="group"
          aria-label="View layout"
          className="inline-flex rounded-md border border-border bg-card p-0.5"
        >
          <button
            type="button"
            onClick={() => setViewLayout("grid")}
            aria-pressed={viewLayout === "grid"}
            aria-label="Grid view"
            className={`inline-flex size-8 items-center justify-center rounded ${
              viewLayout === "grid"
                ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <LayoutGrid className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setViewLayout("list")}
            aria-pressed={viewLayout === "list"}
            aria-label="List view"
            className={`inline-flex size-8 items-center justify-center rounded ${
              viewLayout === "list"
                ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <List className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {filteredClasses.length === 0 ? (
        <TeacherEmptyState
          icon={<Users className="size-5" aria-hidden="true" />}
          title={
            (data?.classes.length ?? 0) === 0
              ? t("No classes assigned yet")
              : t("No classes match your filter")
          }
          description={
            (data?.classes.length ?? 0) === 0
              ? "Active class, section and subject assignments appear here once assigned."
              : "Clear or adjust the search or subject filter."
          }
        />
      ) : viewLayout === "grid" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredClasses.map((cls) => {
            const detailHref = buildTeacherClassDetailHref(cls.academicClassId, cls.sectionId);
            return (
              <div
                key={`${cls.branchId}:${cls.academicSessionId}:${cls.academicClassId}:${cls.sectionId ?? "ALL"}`}
                data-slot="surface"
                className="flex min-w-0 flex-col justify-between gap-4 overflow-hidden rounded-[10px] border border-border bg-card p-4 transition-colors hover:border-primary/40"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-semibold text-foreground">
                        {[cls.className, cls.sectionName].filter(Boolean).join(" · ")}
                      </h2>
                      <p className="truncate text-xs text-muted-foreground">{cls.branchName}</p>
                    </div>
                    <TeacherStatusIndicator
                      label={cls.isClassTeacher ? t("Class Teacher") : t("Subject Teacher")}
                      tone={cls.isClassTeacher ? "accent" : "neutral"}
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {cls.subjects.length === 0 ? (
                      <span className="text-xs text-muted-foreground">Homeroom oversight</span>
                    ) : (
                      cls.subjects.map((sub) => (
                        <span
                          key={sub.subjectId}
                          className="rounded-md bg-[var(--teacher-surface-subtle)] px-2 py-0.5 text-xs font-medium text-foreground border border-border"
                        >
                          {sub.subjectName}
                        </span>
                      ))
                    )}
                  </div>

                  {cls.nextLesson ? (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock3 className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                      <span className="truncate">
                        {cls.nextLesson.subjectName} · {cls.nextLesson.startTime}
                        {cls.nextLesson.roomCode ? ` · ${cls.nextLesson.roomCode}` : ""}
                      </span>
                    </p>
                  ) : null}
                </div>

                <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                  <span className="font-medium text-foreground tabular-nums">
                    {cls.studentCount} {t("Students")}
                  </span>
                  <Link
                    href={detailHref}
                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                  >
                    {t("View Class")}
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div
          data-slot="surface"
          className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card"
        >
          {filteredClasses.map((cls) => {
            const detailHref = buildTeacherClassDetailHref(cls.academicClassId, cls.sectionId);
            return (
              <Link
                key={`${cls.branchId}:${cls.academicSessionId}:${cls.academicClassId}:${cls.sectionId ?? "ALL"}`}
                href={detailHref}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[var(--teacher-surface-subtle)]"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {[cls.className, cls.sectionName].filter(Boolean).join(" · ")}
                    </span>
                    <TeacherStatusIndicator
                      label={cls.isClassTeacher ? t("Class Teacher") : t("Subject Teacher")}
                      tone={cls.isClassTeacher ? "accent" : "neutral"}
                    />
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {cls.subjects.map((s) => s.subjectName).join(", ") || "Homeroom oversight"} ·{" "}
                    {cls.branchName}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs font-medium text-foreground tabular-nums">
                  <span>
                    {cls.studentCount} {t("Students")}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-primary">
                    {t("View Class")}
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
