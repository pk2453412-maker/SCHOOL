"use client";

import { useEffect, useMemo, useRef, useState, useCallback, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  FileSpreadsheet,
  MapPin,
  NotebookPen,
  RefreshCw,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  resolveLiveTeacherSchedule,
  studentCampusPath,
  teacherDate,
  teacherOverview,
} from "@arclivo/portal-core";
import { teacherWebApi, type TeacherDashboardPayload } from "../TeacherClientApi";
import {
  TeacherErrorState,
  TeacherLoadingState,
  TeacherStatusIndicator,
  useTeacherT,
} from "../TeacherPrimitives";

const scheduleRoute = "/portal/teacher/schedule";
const actionLinks = {
  attendance: ["/portal/teacher/attendance", CheckSquare],
  homework: ["/portal/teacher/homework", BookOpen],
  reviews: ["/portal/teacher/homework?tab=submissions", ClipboardCheck],
  marks: ["/portal/teacher/marks", FileSpreadsheet],
  meetings: ["/portal/teacher/meetings", Users],
  lessons: ["/portal/teacher/lesson-plans", NotebookPen],
} satisfies Record<string, [string, LucideIcon]>;

function formatLongDate(iso: string, locale: string) {
  if (!iso) return "";
  const dt = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function classifyTeacherError(err: unknown): {
  status: number | null;
  messageKey: string;
  clearData: boolean;
} {
  if (typeof window !== "undefined" && !window.navigator.onLine) {
    return {
      status: null,
      messageKey: "You are currently offline. Data will refresh when reconnected.",
      clearData: false,
    };
  }
  const status =
    typeof err === "object" && err !== null && "status" in err && typeof (err as { status: unknown }).status === "number"
      ? (err as { status: number }).status
      : null;
  if (status === 401) {
    return { status, messageKey: "Session expired. Please sign in again.", clearData: true };
  }
  if (status === 403) {
    return {
      status,
      messageKey: "Your account is not authorized for the Teacher Portal.",
      clearData: true,
    };
  }
  return {
    status,
    messageKey: "Unable to reach Arclivo School Cloud. Check your connection and retry.",
    clearData: false,
  };
}

export function TeacherDashboardView({
  contextKey = "",
  teacherName,
  sessionName,
  branchName,
}: {
  contextKey?: string;
  teacherName: string;
  sessionName?: string | null;
  branchName?: string | null;
}) {
  const { t, locale } = useTeacherT();
  const [data, setData] = useState<TeacherDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const requestRef = useRef<AbortController | null>(null);
  const epochRef = useRef(0);

  const load = useCallback(async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    const requestEpoch = ++epochRef.current;
    setLoading(true);
    try {
      const payload = await teacherWebApi.dashboard(controller.signal);
      if (controller.signal.aborted || requestEpoch !== epochRef.current) return;
      setData(payload);
      setErrorKey(null);
      setNowTick(Date.now());
    } catch (err) {
      if (controller.signal.aborted || requestEpoch !== epochRef.current) return;
      const classified = classifyTeacherError(err);
      setErrorKey(classified.messageKey);
      if (classified.clearData) setData(null);
    } finally {
      if (!controller.signal.aborted && requestEpoch === epochRef.current) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    epochRef.current += 1;
    void Promise.resolve().then(() => {
      if (!active) return;
      setData(null);
      setErrorKey(null);
      void load();
    });
    const refresh = () => {
      // A slow initial request must survive the automatic refresh interval.
      if (!requestRef.current && !document.hidden && window.navigator.onLine) void load();
    };
    const refreshTimer = window.setInterval(refresh, 60000);
    const clockTimer = window.setInterval(() => {
      if (!document.hidden) setNowTick(Date.now());
    }, 15000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      active = false;
      requestRef.current?.abort();
      requestRef.current = null;
      window.clearInterval(refreshTimer);
      window.clearInterval(clockTimer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [load, contextKey]);

  const liveData = useMemo(
    () => (data ? resolveLiveTeacherSchedule(data, new Date(nowTick)) : null),
    [data, nowTick],
  );

  const resolvedTeacherName = liveData?.employeeName ?? teacherName;
  const resolvedBranch = liveData?.branchName ?? branchName;
  const resolvedSession = liveData?.academicSessionName ?? sessionName;

  return (
    <div className="space-y-4 sm:space-y-5">
      <header className="flex items-start justify-between gap-2 sm:items-center">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-[30px]">
            {t("Overview")}
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground sm:text-[15px] wrap-anywhere">
            {[resolvedTeacherName, resolvedBranch, resolvedSession].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          {liveData ? (
            <time
              dateTime={liveData.todayDate}
              className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex"
            >
              <CalendarDays size={17} aria-hidden />
              {formatLongDate(liveData.todayDate, locale)}
            </time>
          ) : null}
          <button
            type="button"
            disabled={loading}
            aria-label={t("Refresh")}
            title={t("Refresh")}
            onClick={() => void load()}
            className="grid size-11 place-items-center rounded-md border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:size-10"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} aria-hidden />
          </button>
        </div>
      </header>

      {liveData && errorKey ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-4 py-2.5 text-sm text-foreground"
        >
          <span>{t(errorKey)}</span>
          <button
            type="button"
            onClick={() => void load()}
            className="shrink-0 font-semibold text-primary hover:underline"
          >
            {t("Retry")}
          </button>
        </div>
      ) : null}

      {liveData ? (
        <Overview data={liveData} retry={load} />
      ) : loading ? (
        <TeacherLoadingState rows={5} />
      ) : errorKey ? (
        <TeacherErrorState
          title={t("Unable to load dashboard")}
          message={t(errorKey)}
          onRetry={load}
        />
      ) : null}
    </div>
  );
}

function Panel({
  title,
  href,
  action,
  children,
}: {
  title: string;
  href: string;
  action: string;
  children: ReactNode;
}) {
  return (
    <section data-slot="surface" className="min-w-0 overflow-hidden">
      <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
        <h2 className="text-[17px] leading-snug font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        <Link
          className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
          href={href}
        >
          {action}
          <ChevronRight size={15} aria-hidden />
        </Link>
      </header>
      <div className="divide-y divide-border">{children}</div>
    </section>
  );
}

function Overview({ data, retry }: { data: TeacherDashboardPayload; retry: () => void }) {
  const { t, locale } = useTeacherT();
  const {
    focus,
    heroState,
    isTimetableUnavailable,
    focusLabel,
    title,
    metrics,
    actions,
    unavailable,
  } = teacherOverview(data);
  const empty = "px-4 py-5 text-sm text-muted-foreground sm:px-5";
  const allQuickActions = [...actions, { key: "classes" as const, label: "My Classes" }];
  const hasDynamicTitle = heroState === "CURRENT" || heroState === "NEXT" || heroState === "HOLIDAY";

  return (
    <>
      <section className="student-focus" aria-label={t(focusLabel)}>
        <svg viewBox="0 0 480 190" aria-hidden="true" className="student-campus">
          <path
            d={studentCampusPath}
            stroke="#ceefd8"
            strokeWidth="1.35"
            fill="none"
            strokeLinejoin="round"
          />
        </svg>
        <div className="relative flex w-[72%] flex-col items-start gap-2 sm:w-[62%]">
          <p className="flex items-center gap-2 text-[11px] font-bold tracking-widest uppercase sm:text-xs">
            <span className="size-2 shrink-0 rounded-full bg-emerald-200" />
            {t(focusLabel)}
          </p>
          <h2 className="text-[22px] leading-tight font-bold tracking-tight wrap-anywhere sm:text-[30px]">
            {hasDynamicTitle ? title : t(title)}
          </h2>
          {focus ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-emerald-50 tabular-nums sm:text-[15px]">
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="size-3.5 shrink-0" aria-hidden />
                {focus.startTime} – {focus.endTime}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-3.5 shrink-0" aria-hidden />
                {[focus.className, focus.sectionName, focus.roomCode].filter(Boolean).join(" · ")}
              </span>
              {focus.isSubstitute ? (
                <span className="rounded bg-white/15 px-2 py-0.5 text-[11px] font-semibold">
                  {t("Substitute")}
                </span>
              ) : null}
            </div>
          ) : heroState === "NO_ASSIGNMENT" ? (
            <p className="text-xs text-emerald-100 sm:text-sm">
              {t("No teaching classes are currently assigned to your account in this session.")}
            </p>
          ) : heroState === "HOLIDAY" ? (
            <p className="text-xs text-emerald-100 sm:text-sm">
              {t("Holiday — regular classes suspended.")} · {teacherDate(data.todayDate, locale)}
            </p>
          ) : heroState === "UNAVAILABLE" ? null : (
            <p className="text-xs text-emerald-100 sm:text-sm">
              {teacherDate(data.todayDate, locale)}
            </p>
          )}
          {data.currentPeriod && data.nextPeriod ? (
            <p className="text-xs text-emerald-100 sm:text-sm">
              {t("Next Class")} · {data.nextPeriod.subjectName} · {data.nextPeriod.startTime}
            </p>
          ) : null}
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Link
              href={scheduleRoute}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-white px-3.5 text-xs font-semibold text-[#064c3c] transition-colors hover:bg-emerald-50 sm:text-sm"
            >
              {t("View timetable")}
              <ArrowUpRight size={16} aria-hidden />
            </Link>
            {isTimetableUnavailable ? (
              <button
                type="button"
                onClick={retry}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-white/40 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20 sm:text-sm"
              >
                {t("Retry")}
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {metrics.length > 0 ? (
        <section
          data-slot="surface"
          aria-label={t("Pending work")}
          className="flex divide-x divide-border py-2.5"
        >
          {metrics.map(({ key, label, short, value }) => {
            const [href, Icon] = actionLinks[key];
            return (
              <Link
                key={key}
                href={href}
                aria-label={`${t(label)} ${value ?? t("Unavailable")}`}
                className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-1 hover:bg-muted sm:flex-row sm:gap-3"
              >
                <Icon
                  className="size-[18px] shrink-0 text-primary sm:size-7"
                  strokeWidth={1.6}
                  aria-hidden
                />
                <span className="flex min-w-0 flex-col-reverse text-center sm:flex-col sm:text-left">
                  <span className="text-[11px] text-muted-foreground wrap-anywhere sm:hidden">
                    {t(short)}
                  </span>
                  <span className="hidden text-sm text-muted-foreground sm:inline">
                    {t(label)}
                  </span>
                  <strong className="text-lg leading-tight text-foreground tabular-nums sm:text-[26px]">
                    {value == null ? "—" : String(value).padStart(2, "0")}
                  </strong>
                </span>
              </Link>
            );
          })}
        </section>
      ) : null}

      {unavailable.length > 0 ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-[10px] border border-border bg-muted px-4 py-3 text-sm text-foreground"
        >
          <span>{t("Some dashboard data is unavailable.")}</span>
          <button type="button" className="font-semibold text-primary hover:underline" onClick={retry}>
            {t("Retry")}
          </button>
        </div>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="grid min-w-0 gap-4">
          <Panel title={t("Today's Timetable")} href={scheduleRoute} action={t("Weekly")}>
            {isTimetableUnavailable ? (
              <div className="flex items-center justify-between gap-2 px-4 py-5 text-sm text-muted-foreground sm:px-5">
                <span>{t("Timetable temporarily unavailable")}</span>
                <button
                  type="button"
                  onClick={retry}
                  className="font-semibold text-primary hover:underline"
                >
                  {t("Retry")}
                </button>
              </div>
            ) : data.todayPeriods.length > 0 ? (
              data.todayPeriods.map((period) => {
                const isNow = period.id === data.currentPeriod?.id;
                const isNext = !isNow && period.id === data.nextPeriod?.id;
                return (
                  <Link
                    key={period.id}
                    href={scheduleRoute}
                    className={`flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted sm:px-5 ${
                      isNow ? "bg-[var(--accent)]/40" : ""
                    }`}
                  >
                    <span className="shrink-0 text-xs text-foreground tabular-nums">
                      {period.startTime}
                      <span className="block text-muted-foreground">{period.endTime}</span>
                    </span>
                    <div className="min-w-0 flex-1 border-l-2 border-primary/40 pl-3 text-sm wrap-anywhere">
                      <strong className="text-foreground">{period.subjectName}</strong>
                      <p className="text-xs text-muted-foreground">
                        {[
                          period.className,
                          period.sectionName,
                          period.roomCode,
                          period.isSubstitute ? t("Substitute") : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    {isNow ? (
                      <TeacherStatusIndicator label={t("Now")} tone="success" />
                    ) : isNext ? (
                      <TeacherStatusIndicator label={t("Next")} tone="accent" />
                    ) : null}
                  </Link>
                );
              })
            ) : (
              <p className={empty}>
                {data.holiday
                  ? data.holiday
                  : heroState === "NO_ASSIGNMENT"
                    ? t("No teaching classes are currently assigned to your account in this session.")
                    : t("No periods scheduled today")}
              </p>
            )}
          </Panel>

          <Panel title={t("Quick actions")} href="/portal/teacher/tasks" action={t("My Tasks")}>
            <div className="grid grid-cols-3 gap-1 p-2 sm:gap-2">
              {allQuickActions.map(({ key, label }) => {
                const [href, Icon] =
                  key === "classes"
                    ? (["/portal/teacher/classes", Users] as const)
                    : actionLinks[key];
                return (
                  <Link
                    key={key}
                    href={href}
                    className="flex flex-col items-center gap-1.5 rounded-lg p-2 text-center text-xs font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    <span className="grid size-9 place-items-center rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)]">
                      <Icon size={18} aria-hidden />
                    </span>
                    <span className="line-clamp-2">{t(label)}</span>
                  </Link>
                );
              })}
            </div>
          </Panel>
        </div>

        <div className="grid min-w-0 gap-4">
          {data.isClassTeacher ? (
            <Link
              data-slot="surface"
              className="flex items-center gap-3 p-4 text-sm font-semibold text-primary transition-colors hover:bg-muted/40 hover:underline"
              href="/portal/teacher/class-teacher"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)]">
                <Users size={18} aria-hidden />
              </span>
              <span>{t("Class Teacher Workspace")}</span>
              <ChevronRight className="ml-auto shrink-0" size={16} aria-hidden />
            </Link>
          ) : null}

          {data.access?.exams !== false ? (
            <Panel title={t("Upcoming exams")} href="/portal/teacher/examinations" action={t("All")}>
              {unavailable.includes("exams") ? (
                <div className="flex items-center justify-between gap-2 px-4 py-5 text-sm text-muted-foreground sm:px-5">
                  <span>{t("Unable to load upcoming exams")}</span>
                  <button
                    type="button"
                    onClick={retry}
                    className="font-semibold text-primary hover:underline"
                  >
                    {t("Retry")}
                  </button>
                </div>
              ) : data.upcomingExams.length > 0 ? (
                data.upcomingExams.slice(0, 4).map((exam) => {
                  const isOngoing =
                    exam.status === "IN_PROGRESS" ||
                    exam.status === "MARKS_ENTRY" ||
                    (exam.startDate <= data.todayDate &&
                      (!exam.endDate || exam.endDate >= data.todayDate));
                  return (
                    <Link
                      key={exam.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm hover:bg-muted sm:px-5"
                      href="/portal/teacher/examinations"
                    >
                      <div className="min-w-0">
                        <span className="block font-medium text-foreground">{exam.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {t(isOngoing ? "Ongoing" : "Scheduled")}
                        </span>
                      </div>
                      <time className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {teacherDate(exam.startDate, locale)}
                      </time>
                    </Link>
                  );
                })
              ) : (
                <p className={empty}>{t("No upcoming exams")}</p>
              )}
            </Panel>
          ) : null}

          <Panel title={t("Announcements")} href="/portal/teacher/announcements" action={t("All")}>
            {unavailable.includes("announcements") ? (
              <div className="flex items-center justify-between gap-2 px-4 py-5 text-sm text-muted-foreground sm:px-5">
                <span>{t("Unable to load announcements")}</span>
                <button
                  type="button"
                  onClick={retry}
                  className="font-semibold text-primary hover:underline"
                >
                  {t("Retry")}
                </button>
              </div>
            ) : data.announcements.length > 0 ? (
              data.announcements.slice(0, 4).map((ann) => (
                <Link
                  key={ann.id}
                  href="/portal/teacher/announcements"
                  className="block space-y-1 px-4 py-3 text-sm wrap-anywhere hover:bg-muted sm:px-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-foreground">{ann.title}</span>
                    <div className="flex items-center gap-2">
                      {ann.priority && ann.priority !== "NORMAL" ? (
                        <TeacherStatusIndicator
                          label={t(ann.priority)}
                          tone={ann.priority === "EMERGENCY" ? "error" : "accent"}
                        />
                      ) : null}
                      {ann.publishedAt ? (
                        <time className="text-xs text-muted-foreground tabular-nums">
                          {teacherDate(ann.publishedAt, locale)}
                        </time>
                      ) : null}
                    </div>
                  </div>
                  {ann.content ? (
                    <p className="line-clamp-2 text-xs text-muted-foreground">{ann.content}</p>
                  ) : null}
                </Link>
              ))
            ) : (
              <p className={empty}>{t("No recent announcements")}</p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
