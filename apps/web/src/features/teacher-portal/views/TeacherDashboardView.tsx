"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Calendar,
  CheckSquare,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileSpreadsheet,
  NotebookPen,
  PlusSquare,
  RefreshCw,
  Users,
} from "lucide-react";
import { teacherWebApi, type TeacherDashboardPayload } from "../TeacherClientApi";
import { getTeacherGreetingKey } from "../teacher-portal-config";
import {
  TeacherEmptyState,
  TeacherErrorState,
  TeacherLoadingState,
  TeacherMetric,
  TeacherSection,
  TeacherStatusIndicator,
  useTeacherT,
} from "../TeacherPrimitives";

export function TeacherDashboardView({
  teacherName,
  sessionName,
  branchName,
}: {
  teacherName: string;
  sessionName?: string | null;
  branchName?: string | null;
}) {
  const { t, locale } = useTeacherT();
  const [data, setData] = useState<TeacherDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [greeting, setGreeting] = useState("Good morning");

  useEffect(() => {
    const next = t(getTeacherGreetingKey(new Date().getHours()));
    void Promise.resolve().then(() => setGreeting(next));
  }, [t]);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await teacherWebApi.dashboard(signal);
      setData(payload);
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

  const formattedDate = data?.todayDate
    ? new Date(`${data.todayDate}T00:00:00`).toLocaleDateString(locale, {
        weekday: "long",
        day: "numeric",
        month: "long",
      })
    : "";

  const quickActions = [
    { label: t("Attendance"), href: "/portal/teacher/attendance", icon: CheckSquare },
    { label: t("New Homework"), href: "/portal/teacher/homework", icon: PlusSquare },
    { label: t("Review Submissions"), href: "/portal/lms/submissions", icon: ClipboardCheck },
    { label: t("Enter Marks"), href: "/portal/teacher/marks", icon: FileSpreadsheet },
    { label: t("Timetable"), href: "/portal/teacher/schedule", icon: Calendar },
    { label: t("Lesson Plan"), href: "/portal/teacher/lesson-plans", icon: NotebookPen },
  ] as const;

  return (
    <div className="space-y-6">
      {/* Compact personalized overview header */}
      <header className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium text-muted-foreground">
            {[formattedDate, branchName, sessionName].filter(Boolean).join(" · ")}
          </p>
          <h1 className="truncate text-[24px] leading-tight font-semibold tracking-tight text-foreground sm:text-[26px]">
            {greeting}, {teacherName}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          {t("Refresh")}
        </button>
      </header>

      {loading && !data ? (
        <TeacherLoadingState rows={5} />
      ) : error && !data ? (
        <TeacherErrorState message={error} onRetry={() => void load()} />
      ) : data ? (
        <div className="space-y-6">
          {/* Current class is distinct from the next upcoming class. */}
          {data.currentPeriod ? (
            <Link
              href="/portal/teacher/schedule"
              data-slot="surface"
              className="flex flex-col gap-3 rounded-[10px] border border-success/25 bg-[var(--success)]/10 p-4 transition-colors hover:border-success/50 sm:flex-row sm:items-center sm:justify-between focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-success text-success-foreground">
                  <Clock className="size-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-success">{t("Current Class")}</p>
                  <p className="truncate text-base font-semibold text-foreground">
                    {data.currentPeriod.subjectName} · {data.currentPeriod.className}
                    {data.currentPeriod.sectionName ? ` ${data.currentPeriod.sectionName}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {data.currentPeriod.startTime}–{data.currentPeriod.endTime}
                    {data.currentPeriod.roomCode ? ` · ${t("Room")} ${data.currentPeriod.roomCode}` : ""}
                  </p>
                </div>
              </div>
              <TeacherStatusIndicator
                label={data.currentPeriod.isSubstitute ? t("Substitute") : t("Now")}
                tone={data.currentPeriod.isSubstitute ? "warning" : "success"}
              />
            </Link>
          ) : null}

          {/* Next class spotlight (matches mobile app priority) */}
          {data.nextPeriod ? (
            <Link
              href="/portal/teacher/schedule"
              data-slot="surface"
              className="flex flex-col gap-3 rounded-[10px] border border-primary/25 bg-[var(--accent)]/40 p-4 transition-colors hover:border-primary/50 sm:flex-row sm:items-center sm:justify-between focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                  <Clock className="size-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-primary">{t("Next Class")}</p>
                  <p className="truncate text-base font-semibold text-foreground">
                    {data.nextPeriod.subjectName} · {data.nextPeriod.className}
                    {data.nextPeriod.sectionName ? ` ${data.nextPeriod.sectionName}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {data.nextPeriod.startTime}–{data.nextPeriod.endTime}
                    {data.nextPeriod.roomCode ? ` · ${t("Room")} ${data.nextPeriod.roomCode}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <TeacherStatusIndicator
                  label={data.nextPeriod.isSubstitute ? t("Substitute") : t("Scheduled")}
                  tone={data.nextPeriod.isSubstitute ? "warning" : "accent"}
                />
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
              </div>
            </Link>
          ) : null}

          {/* Daily Summary KPI row — matches mobile 4 metrics */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TeacherMetric
              label={t("Pending Attendance")}
              value={data.pendingAttendanceDrafts}
              tone={data.pendingAttendanceDrafts > 0 ? "warning" : "success"}
              href="/portal/teacher/attendance"
            />
            <TeacherMetric
              label={t("Homework to Review")}
              value={data.pendingHomeworkReviews}
              tone={data.pendingHomeworkReviews > 0 ? "accent" : "default"}
              href="/portal/lms/submissions"
            />
            <TeacherMetric
              label={t("Pending Marks")}
              value={data.pendingMarksCount}
              tone={data.pendingMarksCount > 0 ? "warning" : "default"}
              href="/portal/teacher/marks"
            />
            <TeacherMetric
              label={t("PTM Requests")}
              value={data.meetingRequestsCount}
              tone={data.meetingRequestsCount > 0 ? "accent" : "default"}
              href="/portal/teacher/meetings"
            />
          </div>

          {/* Quick Actions */}
          <TeacherSection title={t("Quick Actions")}>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {quickActions.map(({ label, href, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  data-slot="surface"
                  className="flex min-h-[76px] flex-col items-center justify-center gap-2 rounded-[10px] border border-border bg-card px-3 py-3 text-center transition-colors hover:border-primary/40 hover:bg-[var(--teacher-surface-subtle)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span className="inline-flex size-8 items-center justify-center rounded-md bg-[var(--accent)] text-primary">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="text-xs leading-tight font-medium text-foreground">{label}</span>
                </Link>
              ))}
            </div>
          </TeacherSection>

          {/* Class Teacher shortcut when assigned */}
          {data.isClassTeacher ? (
            <Link
              href="/portal/teacher/class-teacher"
              data-slot="surface"
              className="flex items-center justify-between gap-3 rounded-[10px] border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-[var(--teacher-surface-subtle)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-[var(--accent)] text-primary">
                  <Users className="size-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {t("Class Teacher Workspace")}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {t("Homeroom attendance, student leave approvals and remarks")}
                  </p>
                </div>
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          ) : null}

          {/* Two-column operational workspace */}
          <div className="grid gap-6 lg:grid-cols-5">
            {/* Left column: Today's Timetable */}
            <div className="lg:col-span-3">
              <TeacherSection
                title={t("Today's Timetable")}
                actionLabel={t("Weekly View")}
                actionHref="/portal/teacher/schedule"
              >
                {data.todayPeriods.length === 0 ? (
                  <TeacherEmptyState
                    icon={<Calendar className="size-4.5" aria-hidden="true" />}
                    title={t("No periods scheduled today")}
                  />
                ) : (
                  <div
                    data-slot="surface"
                    className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card"
                  >
                    {data.todayPeriods.map((period) => (
                      <div
                        key={period.id}
                        className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-medium text-foreground">
                              {period.subjectName} · {period.className}
                              {period.sectionName ? ` ${period.sectionName}` : ""}
                            </p>
                            {period.isSubstitute ? (
                              <TeacherStatusIndicator label={t("Substitute")} tone="warning" />
                            ) : null}
                          </div>
                          <p className="tabular-nums text-xs text-muted-foreground">
                            {period.startTime}–{period.endTime}
                            {period.roomCode ? ` · ${t("Room")} ${period.roomCode}` : ""}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Link
                            href="/portal/teacher/attendance"
                            className="inline-flex min-h-8 items-center rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                          >
                            {t("Attendance")}
                          </Link>
                          <Link
                            href="/portal/teacher/lesson-plans"
                            className="inline-flex min-h-8 items-center rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                          >
                            {t("Lesson Plan")}
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TeacherSection>
            </div>

            {/* Right column: Upcoming Exams + Announcements */}
            <div className="space-y-6 lg:col-span-2">
              {data.upcomingExams.length > 0 ? (
                <TeacherSection
                  title={t("Upcoming Examinations")}
                  actionLabel={t("All")}
                  actionHref="/portal/teacher/examinations"
                >
                  <div
                    data-slot="surface"
                    className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card"
                  >
                    {data.upcomingExams.slice(0, 4).map((exam) => (
                      <Link
                        key={exam.id}
                        href="/portal/teacher/examinations"
                        className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <BookOpen className="size-4 shrink-0 text-primary" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {exam.name}
                            </p>
                            <p className="tabular-nums text-xs text-muted-foreground">
                              {exam.startDate}
                            </p>
                          </div>
                        </div>
                        <TeacherStatusIndicator
                          label={exam.status.replace(/_/g, " ")}
                          tone="accent"
                        />
                      </Link>
                    ))}
                  </div>
                </TeacherSection>
              ) : null}

              <TeacherSection
                title={t("Recent Announcements")}
                actionLabel={t("Manage")}
                actionHref="/portal/teacher/announcements"
              >
                {data.announcements.length === 0 ? (
                  <TeacherEmptyState title={t("No recent announcements")} />
                ) : (
                  <div
                    data-slot="surface"
                    className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card"
                  >
                    {data.announcements.slice(0, 4).map((ann) => (
                      <div key={ann.id} className="space-y-1 px-4 py-3">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium text-foreground">{ann.title}</p>
                          {ann.priority ? (
                            <TeacherStatusIndicator
                              label={ann.priority}
                              tone={ann.priority === "EMERGENCY" ? "error" : "accent"}
                            />
                          ) : null}
                        </div>
                        {ann.content ? (
                          <p className="line-clamp-2 text-xs text-muted-foreground">
                            {ann.content}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </TeacherSection>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
