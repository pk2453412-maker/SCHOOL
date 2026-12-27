"use client";

import {
  isActiveOrUpcomingExam,
  pendingStudentWork,
  studentSchoolDate,
} from "@arclivo/portal-core";

import { useCallback, useEffect, useState } from "react";
import { portalApi } from "@arclivo/api-client";
import { formatReadableDate } from "./student-portal-config";
import Link from "next/link";
import { CalendarDays, CalendarCheck, FileText, GraduationCap } from "lucide-react";
import { useStudentAccess, useStudentT } from "./StudentPrimitives";
import {
  AcademicPerformanceSummary,
  AnnouncementList,
  AssignmentList,
  AttendanceSummary,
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

export function StudentDashboardView({
  studentName,
  rollNumber,
  schoolTimezone,
  classNameLabel,
  academicSessionName,
}: {
  studentName: string;
  rollNumber: string | null;
  schoolTimezone: string;
  classNameLabel: string | null;
  academicSessionName: string | null;
}) {
  const { canViewHomework, canViewResults, canViewExams } = useStudentAccess();
  const todayIso = studentSchoolDate(new Date(), schoolTimezone);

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

  const loadTimetable = useCallback(
    async (signal?: AbortSignal) => {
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
    },
    [todayIso],
  );

  const loadHomework = useCallback(
    async (signal?: AbortSignal) => {
      setHomework((prev) => ({ ...prev, loading: true, error: null }));
      try {
        const payload = await portalApi.get<{ assignments: DashboardAssignment[] }>(
          "/api/v1/school/self-service/student/homework",
          { signal },
        );
        setHomework({
          data: Array.isArray(payload.assignments)
            ? payload.assignments.map((item) => ({
                ...item,
                schoolTimezone: item.schoolTimezone ?? schoolTimezone,
              }))
            : [],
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
    },
    [schoolTimezone],
  );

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
        canViewHomework && loadHomework(controller.signal),
        loadAttendance(controller.signal),
        canViewExams && loadExams(controller.signal),
        canViewResults && loadResults(controller.signal),
        loadNotices(controller.signal),
      ]);
    });
    return () => controller.abort();
  }, [
    canViewHomework,
    canViewResults,
    canViewExams,
    loadTimetable,
    loadHomework,
    loadAttendance,
    loadExams,
    loadResults,
    loadNotices,
  ]);

  return (
    <StudentOverview
      studentName={studentName}
      classNameLabel={classNameLabel}
      rollNumber={rollNumber}
      academicSessionName={academicSessionName}
      todayIso={todayIso}
      timetable={{ ...timetable, onRetry: () => void loadTimetable() }}
      homework={{ ...homework, onRetry: () => void loadHomework() }}
      attendance={{ ...attendance, onRetry: () => void loadAttendance() }}
      exams={{ ...exams, onRetry: () => void loadExams() }}
      results={{ ...results, onRetry: () => void loadResults() }}
      notices={{ ...notices, onRetry: () => void loadNotices() }}
    />
  );
}

type DashboardSection<T> = SectionState<T> & { onRetry: () => void };

export function StudentOverview({
  studentName,
  classNameLabel,
  rollNumber,
  academicSessionName,
  todayIso,
  timetable,
  homework,
  attendance,
  exams,
  results,
  notices,
}: {
  studentName: string;
  classNameLabel: string | null;
  rollNumber: string | null;
  academicSessionName: string | null;
  todayIso: string;
  timetable: DashboardSection<DashboardTimetable>;
  homework: DashboardSection<DashboardAssignment[]>;
  attendance: DashboardSection<DashboardAttendance>;
  exams: DashboardSection<DashboardExam[]>;
  results: DashboardSection<DashboardResult[]>;
  notices: DashboardSection<DashboardNotice[]>;
}) {
  const { t, locale } = useStudentT();
  const { canViewHomework, canViewResults, canViewExams } = useStudentAccess();
  const pct = attendance.data?.overall.percentage;
  const pending = homework.data ? pendingStudentWork(homework.data, todayIso) : null;
  const metrics = [
    {
      icon: CalendarCheck,
      label: "Attendance",
      short: "Attendance",
      value: pct == null ? "—" : `${Number(pct.toFixed(1))}%`,
      path: "attendance",
      section: attendance,
    },
    ...(canViewHomework
      ? [
          {
            icon: FileText,
            label: "Pending assignments",
            short: "Pending",
            value: pending?.length.toString().padStart(2, "0"),
            path: "homework",
            section: homework,
          },
        ]
      : []),
    ...(canViewExams
      ? [
          {
            icon: GraduationCap,
            label: "Upcoming exams",
            short: "Exams",
            value: exams.data?.filter(isActiveOrUpcomingExam).length.toString().padStart(2, "0"),
            path: "examinations",
            section: exams,
          },
        ]
      : []),
  ];
  return (
    <div className="space-y-3 sm:space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-[30px]">{t("Overview")}</h1>
          <p className="text-muted-foreground mt-1 text-[13px] sm:text-[15px]">
            <span className="lg:hidden">
              {[studentName, classNameLabel].filter(Boolean).join(" · ")}
            </span>
            <span className="hidden lg:inline">
              {[classNameLabel, rollNumber && t("Roll No.") + " " + rollNumber, academicSessionName]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </p>
        </div>
        <time dateTime={todayIso} className="hidden items-center gap-2 text-sm sm:flex">
          <CalendarDays size={18} aria-hidden />
          {formatReadableDate(todayIso, locale)}
        </time>
      </header>
      <NextClassPanel {...timetable} timetable={timetable.data} />
      <section
        aria-label={t("Overview")}
        data-slot="surface"
        className="divide-border flex divide-x py-2.5"
      >
        {metrics.map(({ icon: Icon, label, short, value, path, section }) => {
          const content = (
            <>
              <Icon className="size-[18px] shrink-0 sm:size-7" strokeWidth={1.6} aria-hidden />
              <span className="flex min-w-0 flex-col-reverse sm:flex-col">
                <span className="text-[11px] sm:hidden">{t(short)}</span>
                <span className="hidden text-sm sm:inline">{t(label)}</span>
                <strong className="text-lg leading-tight tabular-nums sm:text-[26px]">
                  {section.loading ? "…" : section.error ? t("Retry") : (value ?? "—")}
                </strong>
              </span>
            </>
          );
          const style =
            "flex min-h-10 min-w-0 flex-1 items-center justify-center gap-1 rounded-sm px-1 text-left hover:bg-accent focus-visible:ring-2 sm:gap-4";
          return section.error ? (
            <button key={path} type="button" onClick={section.onRetry} className={style}>
              {content}
            </button>
          ) : (
            <Link key={path} href={`/portal/student/${path}`} className={style}>
              {content}
            </Link>
          );
        })}
      </section>
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2 [&>*]:min-w-0">
        <DailySchedule {...timetable} timetable={timetable.data} />
        {canViewHomework && (
          <AssignmentList {...homework} assignments={homework.data ?? []} todayIso={todayIso} />
        )}
        {canViewResults && <AcademicPerformanceSummary {...results} results={results.data ?? []} />}
        <AttendanceSummary {...attendance} attendance={attendance.data} />
        {canViewExams && (
          <UpcomingExamList {...exams} exams={exams.data ?? []} todayIso={todayIso} />
        )}
        <AnnouncementList {...notices} notices={notices.data ?? []} />
      </div>
      <StudentQuickActions />
    </div>
  );
}
