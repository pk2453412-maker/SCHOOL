"use client";

import { useCallback, useEffect, useState } from "react";
import { portalApi } from "@arclivo/api-client";
import {
  formatReadableDate,
  getGreetingKey,
} from "./student-portal-config";
import { StudentMetric, useStudentT } from "./StudentPrimitives";
import {
  AcademicPerformanceSummary,
  AnnouncementList,
  AssignmentList,
  AttendanceSummary,
  classifyAssignmentStatus,
  DailySchedule,
  NextClassPanel,
  StudentQuickActions,
  UpcomingExamList,
  type DashboardAssignment,
  type DashboardAttendance,
  type DashboardExam,
  type DashboardNotice,
  type DashboardResult,
  type DashboardTimetable,
} from "./StudentDashboardWidgets";

type SectionState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};

function initialTodayIso(timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function StudentDashboardView({
  studentName,
  schoolName,
  schoolTimezone,
  classNameLabel,
  academicSessionName,
}: {
  studentName: string;
  schoolName: string;
  schoolTimezone: string;
  classNameLabel: string | null;
  academicSessionName: string | null;
}) {
  const { t, locale } = useStudentT();
  const todayIso = initialTodayIso(schoolTimezone);
  const firstName = studentName.trim().split(/\s+/)[0] || studentName;
  const greeting = t(getGreetingKey(schoolTimezone));

  const [timetable, setTimetable] = useState<SectionState<DashboardTimetable>>({
    data: null,
    loading: true,
    error: null,
  });
  const [homework, setHomework] = useState<SectionState<DashboardAssignment[]>>({
    data: null,
    loading: true,
    error: null,
  });
  const [attendance, setAttendance] = useState<SectionState<DashboardAttendance>>({
    data: null,
    loading: true,
    error: null,
  });
  const [exams, setExams] = useState<SectionState<DashboardExam[]>>({
    data: null,
    loading: true,
    error: null,
  });
  const [results, setResults] = useState<SectionState<DashboardResult[]>>({
    data: null,
    loading: true,
    error: null,
  });
  const [notices, setNotices] = useState<SectionState<DashboardNotice[]>>({
    data: null,
    loading: true,
    error: null,
  });

  const loadTimetable = useCallback(async (signal?: AbortSignal) => {
    setTimetable((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const payload = await portalApi.get<{ timetable: DashboardTimetable }>(
        `/api/v1/school/self-service/student/timetable?date=${encodeURIComponent(todayIso)}`,
        { signal },
      );
      setTimetable({ data: payload.timetable, loading: false, error: null });
    } catch (cause) {
      if (signal?.aborted) return;
      setTimetable({
        data: null,
        loading: false,
        error: cause instanceof Error ? cause.message : "Could not load today's timetable.",
      });
    }
  }, [todayIso]);

  const loadHomework = useCallback(async (signal?: AbortSignal) => {
    setHomework((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const payload = await portalApi.get<{ assignments: DashboardAssignment[] }>(
        "/api/v1/school/self-service/student/homework",
        { signal },
      );
      setHomework({
        data: Array.isArray(payload.assignments) ? payload.assignments : [],
        loading: false,
        error: null,
      });
    } catch (cause) {
      if (signal?.aborted) return;
      setHomework({
        data: null,
        loading: false,
        error: cause instanceof Error ? cause.message : "Could not load homework.",
      });
    }
  }, []);

  const loadAttendance = useCallback(async (signal?: AbortSignal) => {
    setAttendance((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const payload = await portalApi.get<DashboardAttendance>(
        "/api/v1/school/self-service/student/attendance",
        { signal },
      );
      setAttendance({ data: payload, loading: false, error: null });
    } catch (cause) {
      if (signal?.aborted) return;
      setAttendance({
        data: null,
        loading: false,
        error: cause instanceof Error ? cause.message : "Could not load attendance.",
      });
    }
  }, []);

  const loadExams = useCallback(async (signal?: AbortSignal) => {
    setExams((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const payload = await portalApi.get<{ examinations: DashboardExam[] }>(
        "/api/v1/school/self-service/student/examinations",
        { signal },
      );
      setExams({
        data: Array.isArray(payload.examinations) ? payload.examinations : [],
        loading: false,
        error: null,
      });
    } catch (cause) {
      if (signal?.aborted) return;
      setExams({
        data: null,
        loading: false,
        error: cause instanceof Error ? cause.message : "Could not load examinations.",
      });
    }
  }, []);

  const loadResults = useCallback(async (signal?: AbortSignal) => {
    setResults((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const payload = await portalApi.get<{ results: DashboardResult[] }>(
        "/api/v1/school/self-service/student/results",
        { signal },
      );
      setResults({
        data: Array.isArray(payload.results) ? payload.results : [],
        loading: false,
        error: null,
      });
    } catch (cause) {
      if (signal?.aborted) return;
      setResults({
        data: null,
        loading: false,
        error: cause instanceof Error ? cause.message : "Could not load published results.",
      });
    }
  }, []);

  const loadNotices = useCallback(async (signal?: AbortSignal) => {
    setNotices((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const payload = await portalApi.get<{ notices: DashboardNotice[] }>(
        "/api/v1/school/self-service/student/notices",
        { signal },
      );
      setNotices({
        data: Array.isArray(payload.notices) ? payload.notices : [],
        loading: false,
        error: null,
      });
    } catch (cause) {
      if (signal?.aborted) return;
      setNotices({
        data: null,
        loading: false,
        error: cause instanceof Error ? cause.message : "Could not load school notices.",
      });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      void Promise.all([
        loadTimetable(controller.signal),
        loadHomework(controller.signal),
        loadAttendance(controller.signal),
        loadExams(controller.signal),
        loadResults(controller.signal),
        loadNotices(controller.signal),
      ]);
    });
    return () => controller.abort();
  }, [loadTimetable, loadHomework, loadAttendance, loadExams, loadResults, loadNotices]);

  const classesTodayCount = timetable.data
    ? timetable.data.slots.filter((s) => !s.isBreak && s.activeOverride?.overrideType !== "CANCELLED").length
    : null;

  const pendingHomeworkCount = homework.data
    ? homework.data.filter((a) => {
        const s = classifyAssignmentStatus(a, todayIso);
        return s === "OVERDUE" || s === "DUE_TODAY" || s === "UPCOMING" || s === "RETURNED";
      }).length
    : null;

  const overdueHomeworkCount = homework.data
    ? homework.data.filter((a) => classifyAssignmentStatus(a, todayIso) === "OVERDUE").length
    : 0;

  const attendancePct = attendance.data?.overall.percentage ?? null;
  const upcomingExamsCount = exams.data
    ? exams.data.filter((e) => e.bucket === "UPCOMING" || e.bucket === "ACTIVE").length
    : null;
  const latestResult = results.data?.[0] ?? null;

  const contextMeta = [
    classNameLabel,
    academicSessionName ? `${t("Academic Session")} ${academicSessionName}` : null,
    schoolName,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-1 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-foreground sm:text-[30px]">
            {greeting}, {firstName}
          </h1>
          <p className="truncate text-sm text-muted-foreground">{contextMeta}</p>
        </div>
        <p className="shrink-0 text-xs font-medium text-muted-foreground sm:text-sm">
          {formatReadableDate(todayIso, locale)}
        </p>
      </header>

      <section aria-label="Academic summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StudentMetric
          label={t("Classes today")}
          value={classesTodayCount}
          meta={
            timetable.data?.isHoliday
              ? "Holiday"
              : timetable.data?.isWeekend
                ? "Weekend"
                : "Scheduled periods"
          }
          href="/portal/student/timetable"
          loading={timetable.loading}
          error={Boolean(timetable.error)}
          onRetry={() => void loadTimetable()}
        />
        <StudentMetric
          label={t("Pending homework")}
          value={pendingHomeworkCount}
          meta={
            overdueHomeworkCount > 0
              ? `${overdueHomeworkCount} overdue`
              : pendingHomeworkCount === 0
                ? t("All caught up")
                : "Due assignments"
          }
          tone={overdueHomeworkCount > 0 ? "error" : "default"}
          href="/portal/student/homework"
          loading={homework.loading}
          error={Boolean(homework.error)}
          onRetry={() => void loadHomework()}
        />
        <StudentMetric
          label={t("Attendance")}
          value={attendancePct === null ? "—" : `${attendancePct.toFixed(1)}%`}
          meta={
            attendance.data?.overall.recordedDays
              ? `${attendance.data.overall.presentDays} of ${attendance.data.overall.recordedDays} days`
              : "No records yet"
          }
          tone={
            attendancePct === null
              ? "default"
              : attendancePct >= 85
                ? "success"
                : attendancePct >= 75
                  ? "warning"
                  : "error"
          }
          href="/portal/student/attendance"
          loading={attendance.loading}
          error={Boolean(attendance.error)}
          onRetry={() => void loadAttendance()}
        />
        <StudentMetric
          label={upcomingExamsCount && upcomingExamsCount > 0 ? t("Upcoming Examinations") : t("Latest result")}
          value={
            upcomingExamsCount && upcomingExamsCount > 0
              ? upcomingExamsCount
              : latestResult
                ? `${latestResult.percentage.toFixed(1)}%`
                : "—"
          }
          meta={
            upcomingExamsCount && upcomingExamsCount > 0
              ? "Published schedules"
              : latestResult
                ? latestResult.examination.name
                : "None published"
          }
          href={
            upcomingExamsCount && upcomingExamsCount > 0
              ? "/portal/student/examinations"
              : "/portal/student/results"
          }
          loading={exams.loading || results.loading}
          error={Boolean(exams.error && results.error)}
          onRetry={() => {
            void loadExams();
            void loadResults();
          }}
        />
      </section>

      <NextClassPanel
        timetable={timetable.data}
        loading={timetable.loading}
        error={timetable.error}
        onRetry={() => void loadTimetable()}
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="min-w-0 space-y-5 lg:col-span-7">
          <DailySchedule
            timetable={timetable.data}
            loading={timetable.loading}
            error={timetable.error}
            onRetry={() => void loadTimetable()}
          />
          <AcademicPerformanceSummary
            results={results.data ?? []}
            loading={results.loading}
            error={results.error}
            onRetry={() => void loadResults()}
          />
        </div>

        <div className="min-w-0 space-y-5 lg:col-span-5">
          <AssignmentList
            assignments={homework.data ?? []}
            todayIso={todayIso}
            loading={homework.loading}
            error={homework.error}
            onRetry={() => void loadHomework()}
          />
          <AttendanceSummary
            attendance={attendance.data}
            loading={attendance.loading}
            error={attendance.error}
            onRetry={() => void loadAttendance()}
          />
          <UpcomingExamList
            exams={exams.data ?? []}
            todayIso={todayIso}
            loading={exams.loading}
            error={exams.error}
            onRetry={() => void loadExams()}
          />
          <AnnouncementList
            notices={notices.data ?? []}
            loading={notices.loading}
            error={notices.error}
            onRetry={() => void loadNotices()}
          />
        </div>
      </div>

      <StudentQuickActions />
    </div>
  );
}
