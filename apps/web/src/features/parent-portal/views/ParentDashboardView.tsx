"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  MapPin,
  User,
  ArrowRight,
  Calendar,
  CalendarCheck2,
  ClipboardList,
  Clock,
  FileText,
  GraduationCap,
  Users,
  Wallet,
} from "lucide-react";
import {
  parentSchedule,
  pendingStudentWork,
  studentCampusPath,
  studentSchoolDate,
  studentScore,
  parentResultScore,
} from "@arclivo/portal-core";
import { ChildSwitcher } from "../ChildSwitcher";
import { portalApi } from "@arclivo/api-client";
import { useParentContext } from "../ParentContextProvider";
import { formatParentDate, formatParentMoney, getParentGreetingKey } from "../parent-portal-config";
import {
  ParentEmptyState,
  ParentErrorState,
  ParentSection,
  ParentSkeleton,
  ParentStatusIndicator,
  useParentT,
} from "../ParentPrimitives";

type SlotItem = {
  id: string;
  periodLabel: string;
  startMinute: number;
  endMinute: number;
  isBreak: boolean;
  startTime: string;
  endTime: string;
  subjectName: string;
  teacherName: string | null;
  roomName: string | null;
  isCancelled: boolean;
  isCurrentPeriod: boolean;
};

type TimetablePayload = {
  dateIso: string;
  currentMinutes?: number;
  todayDate: string;
  isHoliday: boolean;
  holidayTitle: string | null;
  isWeekend: boolean;
  slots: SlotItem[];
};

type AttendanceDetailPayload = {
  todayDate: string;
  todayStatus: string;
  todayIsLate: boolean;
  overallPercentage: number | null;
  monthSummary: {
    present: number;
    absent: number;
    leave: number;
    late: number;
    percentage: number | null;
  };
};

type HomeworkPayload = {
  assignments: Array<{
    id: string;
    title: string;
    status: string;
    dueAt?: string | null;
    subject?: { name: string } | null;
    submissions?: Array<{ status: string }>;
  }>;
};

type FeeLedgerPayload = {
  currency: string;
  totals: {
    totalOutstandingMinor: string;
    totalOverdueMinor: string;
  };
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    dueDate: string;
    derivedStatus: string;
    outstandingMinor: string;
  }>;
};

type ResultsPayload = {
  results: Array<{
    id: string;
    createdAt: string;
    obtainedMarksTotal: string | number;
    maxMarksTotal: string | number;
    percentage: string | number;
    status: string;
    overallGrade: string | null;
    examination: { name: string };
    subjectResults: Array<{
      id: string;
      subject: { name: string };
      obtainedMarks: number | string;
      maxMarks: number | string;
      grade: string | null;
      status?: string;
      isMissingAssessment?: boolean;
    }>;
  }>;
};

type CalendarPayload = {
  todayDate: string;
  items: Array<{
    id: string;
    kind: "HOLIDAY" | "EVENT" | "EXAMINATION" | "PTM";
    title: string;
    startDate: string;
    endDate: string;
    subtitle: string | null;
  }>;
};

type SectionState<T> = {
  loading: boolean;
  error: boolean;
  data: T | null;
};

function attendanceLabel(status: string): string {
  switch (status) {
    case "PRESENT":
      return "Present";
    case "ABSENT":
      return "Absent";
    case "LATE":
      return "Late";
    case "HALF_DAY":
      return "Half day";
    case "NOT_REQUIRED":
    case "HOLIDAY":
      return "Holiday";
    case "ON_DUTY":
      return "On duty";
    case "EXCUSED_ABSENCE":
      return "Excused";
    case "LEAVE":
    case "APPROVED_LEAVE":
      return "Approved leave";
    default:
      return "Not marked";
  }
}

export function ParentDashboardView({ schoolName }: { schoolName: string }) {
  const { t, locale } = useParentT();
  const { parentContext, activeChild, activeChildId } = useParentContext();
  const [reloadTick, setReloadTick] = useState(0);
  const timezone = parentContext?.schoolTimezone ?? "Asia/Kolkata";
  const fallbackTodayIso = studentSchoolDate(new Date(), timezone);

  const [timetable, setTimetable] = useState<SectionState<TimetablePayload>>({
    loading: Boolean(activeChild?.permissions.academics),
    error: false,
    data: null,
  });
  const [attendance, setAttendance] = useState<SectionState<AttendanceDetailPayload>>({
    loading: Boolean(activeChild?.permissions.attendance),
    error: false,
    data: null,
  });
  const [homework, setHomework] = useState<SectionState<HomeworkPayload>>({
    loading: Boolean(activeChild?.permissions.academics),
    error: false,
    data: null,
  });
  const [fees, setFees] = useState<SectionState<FeeLedgerPayload>>({
    loading: Boolean(activeChild?.permissions.fees),
    error: false,
    data: null,
  });
  const [results, setResults] = useState<SectionState<ResultsPayload>>({
    loading: Boolean(activeChild?.permissions.academics),
    error: false,
    data: null,
  });
  const [calendar, setCalendar] = useState<SectionState<CalendarPayload>>({
    loading: Boolean(activeChild),
    error: false,
    data: null,
  });

  const schedule = parentSchedule(timetable.data?.slots ?? [], timetable.data?.currentMinutes);
  const refreshAfterMs = schedule.refreshAfterMs;
  const retryAll = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") retryAll();
    };
    const timer = refreshAfterMs ? window.setTimeout(refresh, refreshAfterMs) : undefined;
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [refreshAfterMs, retryAll]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    if (!activeChild) {
      void Promise.resolve().then(() => {
        if (signal.aborted) return;
        setTimetable({ loading: false, error: false, data: null });
        setAttendance({ loading: false, error: false, data: null });
        setHomework({ loading: false, error: false, data: null });
        setFees({ loading: false, error: false, data: null });
        setResults({ loading: false, error: false, data: null });
        setCalendar({ loading: false, error: false, data: null });
      });
      return () => controller.abort();
    }

    const q = `studentId=${encodeURIComponent(activeChild.id)}`;
    const canAcademics = activeChild.permissions.academics;
    const canAttendance = activeChild.permissions.attendance;
    const canFees = activeChild.permissions.fees;

    // Immediately clear previous child's data so stale values never flash.
    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setTimetable({ loading: canAcademics, error: false, data: null });
      setHomework({ loading: canAcademics, error: false, data: null });
      setResults({ loading: canAcademics, error: false, data: null });
      setAttendance({ loading: canAttendance, error: false, data: null });
      setFees({ loading: canFees, error: false, data: null });
      setCalendar({ loading: true, error: false, data: null });

      if (canAcademics) {
        portalApi
          .get<TimetablePayload>(`/api/v1/school/self-service/parent/timetable?${q}`, { signal })
          .then((data) => {
            if (!signal.aborted) setTimetable({ loading: false, error: false, data });
          })
          .catch(() => {
            if (!signal.aborted) setTimetable({ loading: false, error: true, data: null });
          });

        portalApi
          .get<HomeworkPayload>(`/api/v1/school/self-service/parent/homework?${q}`, { signal })
          .then((data) => {
            if (!signal.aborted) setHomework({ loading: false, error: false, data });
          })
          .catch(() => {
            if (!signal.aborted) setHomework({ loading: false, error: true, data: null });
          });

        portalApi
          .get<ResultsPayload>(`/api/v1/school/self-service/parent/results?${q}`, { signal })
          .then((data) => {
            if (!signal.aborted) setResults({ loading: false, error: false, data });
          })
          .catch(() => {
            if (!signal.aborted) setResults({ loading: false, error: true, data: null });
          });
      }

      if (canAttendance) {
        portalApi
          .get<AttendanceDetailPayload>(
            `/api/v1/school/self-service/parent/attendance/detail?${q}`,
            { signal },
          )
          .then((data) => {
            if (!signal.aborted) setAttendance({ loading: false, error: false, data });
          })
          .catch(() => {
            if (!signal.aborted) setAttendance({ loading: false, error: true, data: null });
          });
      }

      if (canFees) {
        portalApi
          .get<FeeLedgerPayload>(
            `/api/v1/school/fees/students/${encodeURIComponent(activeChild.id)}/ledger`,
            { signal },
          )
          .then((data) => {
            if (!signal.aborted) setFees({ loading: false, error: false, data });
          })
          .catch(() => {
            if (!signal.aborted) setFees({ loading: false, error: true, data: null });
          });
      }

      portalApi
        .get<CalendarPayload>(`/api/v1/school/self-service/parent/calendar?${q}`, { signal })
        .then((data) => {
          if (!signal.aborted) setCalendar({ loading: false, error: false, data });
        })
        .catch(() => {
          if (!signal.aborted) setCalendar({ loading: false, error: true, data: null });
        });
    });

    return () => controller.abort();
  }, [activeChild, activeChildId, reloadTick]);

  const greetingKey = getParentGreetingKey(timezone);
  const guardianFirstName = (parentContext?.guardianName ?? "").trim().split(/\s+/)[0] || "Parent";
  const effectiveTodayIso =
    calendar.data?.todayDate ??
    attendance.data?.todayDate ??
    timetable.data?.todayDate ??
    fallbackTodayIso;

  const formattedToday = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(effectiveTodayIso + "T12:00:00Z"));

  // Derived homework stats (only when data actually loaded)
  const homeworkSummary = useMemo(() => {
    const rows = homework.data?.assignments ?? [];
    const pending = pendingStudentWork(rows, effectiveTodayIso, timezone);
    const overdue = pending
      .filter(
        ({ item }) => item.dueAt && studentSchoolDate(item.dueAt, timezone) < effectiveTodayIso,
      )
      .map(({ item }) => item);
    return { pending, overdue };
  }, [effectiveTodayIso, homework.data, timezone]);

  // Derived next fee installment due date
  const nextDueInvoice = useMemo(() => {
    const open = (fees.data?.invoices ?? []).filter(
      (inv) => BigInt(inv.outstandingMinor || "0") > 0n,
    );
    return open.sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] ?? null;
  }, [fees.data]);

  // Derived attention items strictly from real loaded records
  const attentionItems = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      detail: string;
      href: string;
      tone: "error" | "warning" | "accent";
    }> = [];

    if (attendance.data?.todayStatus === "ABSENT") {
      items.push({
        id: "att-absent",
        title: t("Marked absent today"),
        detail: [activeChild?.name, formatParentDate(attendance.data.todayDate, locale)]
          .filter(Boolean)
          .join(" · "),
        href: "/portal/parent/attendance",
        tone: "error",
      });
    }

    if (fees.data && BigInt(fees.data.totals.totalOverdueMinor || "0") > 0n) {
      items.push({
        id: "fee-overdue",
        title: t("Overdue fee balance"),
        detail: `${formatParentMoney(BigInt(fees.data.totals.totalOverdueMinor), fees.data.currency)}`,
        href: "/portal/parent/fees",
        tone: "error",
      });
    } else if (nextDueInvoice) {
      items.push({
        id: "fee-upcoming",
        title: `${t("Upcoming fee")} · ${nextDueInvoice.invoiceNumber}`,
        detail: `${formatParentMoney(BigInt(nextDueInvoice.outstandingMinor), fees.data?.currency ?? "INR")} · ${formatParentDate(nextDueInvoice.dueDate, locale)}.`,
        href: "/portal/parent/fees",
        tone: "warning",
      });
    }

    if (homeworkSummary.overdue.length > 0) {
      items.push({
        id: "hw-overdue",
        title: `${t("Overdue")} · ${homeworkSummary.overdue.length} ${t("Assignments")}`,
        detail: homeworkSummary.overdue[0]?.title ?? "Review pending homework.",
        href: "/portal/parent/homework",
        tone: "warning",
      });
    }

    const todayIso = effectiveTodayIso;
    for (const ev of (calendar.data?.items ?? []).filter((e) => e.endDate >= todayIso)) {
      if (ev.kind === "PTM" || ev.kind === "EXAMINATION") {
        items.push({
          id: `cal-${ev.id}`,
          title: ev.title,
          detail: `${t(ev.kind === "PTM" ? "Meeting" : "Examination")} · ${formatParentDate(ev.startDate, locale)}`,
          href: ev.kind === "PTM" ? "/portal/parent/meetings" : "/portal/parent/calendar",
          tone: "accent",
        });
      }
      if (items.length >= 6) break;
    }

    return items;
  }, [
    effectiveTodayIso,
    activeChild?.name,
    attendance.data,
    calendar.data,
    fees.data,
    homeworkSummary.overdue,
    locale,
    t,
    nextDueInvoice,
  ]);

  const upcomingEvents = useMemo(() => {
    const todayIso = effectiveTodayIso;
    return (calendar.data?.items ?? []).filter((item) => item.endDate >= todayIso).slice(0, 5);
  }, [calendar.data, effectiveTodayIso]);

  const latestResult = results.data?.results?.[0] ?? null;
  const latestScore = latestResult && parentResultScore(latestResult);

  // Honest state when no child is linked to this guardian account
  if (!activeChild) {
    return (
      <div className="space-y-6">
        <header className="border-border space-y-1 border-b pb-4">
          <p className="text-muted-foreground text-xs font-medium">
            {schoolName}
            {formattedToday ? ` · ${formattedToday}` : ""}
          </p>
          <h1 className="text-foreground text-[26px] leading-tight font-semibold tracking-tight sm:text-[28px]">
            {t(greetingKey)}, {guardianFirstName}
          </h1>
        </header>

        <section
          data-slot="surface"
          className="border-border bg-card max-w-2xl rounded-[10px] border p-5 sm:p-6"
        >
          <div className="flex items-start gap-3">
            <Users className="text-primary mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div className="space-y-2">
              <h2 className="text-foreground text-[17px] font-semibold">{t("No linked child")}</h2>
              <p className="text-muted-foreground text-sm">
                {t("Contact the school office to link your guardian account.")}
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <Link
                  href="/portal/account/requests"
                  className="bg-primary text-primary-foreground inline-flex min-h-9 items-center gap-1.5 rounded-md px-3.5 text-sm font-medium hover:opacity-90"
                >
                  {t("Request account linking")}
                </Link>
                <Link
                  href="/portal/parent/help"
                  className="border-border bg-card text-foreground hover:bg-muted inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3.5 text-sm font-medium"
                >
                  {t("Help & Support")}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const classLine = [activeChild.className, activeChild.sectionName].filter(Boolean).join("–");

  const quickActions = [
    activeChild.permissions.academics
      ? { label: "Timetable", href: "/portal/parent/timetable", icon: Clock }
      : null,
    activeChild.permissions.attendance
      ? { label: "Attendance", href: "/portal/parent/attendance", icon: CalendarCheck2 }
      : null,
    activeChild.permissions.academics
      ? { label: "Homework", href: "/portal/parent/homework", icon: ClipboardList }
      : null,
    activeChild.permissions.academics
      ? { label: "Exams & results", href: "/portal/parent/examinations", icon: GraduationCap }
      : null,
    activeChild.permissions.fees
      ? { label: "Fees & receipts", href: "/portal/parent/fees", icon: Wallet }
      : null,
    activeChild.permissions.documents
      ? { label: "Documents", href: "/portal/parent/documents", icon: FileText }
      : null,
  ].filter((x): x is NonNullable<typeof x> => Boolean(x));

  const feeOutstandingValue = fees.data
    ? formatParentMoney(BigInt(fees.data.totals.totalOutstandingMinor || "0"), fees.data.currency)
    : null;
  const { academics, attendance: allowAttendance, fees: allowFees } = activeChild.permissions;
  const day = timetable.data;
  const lesson = schedule.focus;
  const status = attendance.data;
  const attendanceText = status
    ? t(
        attendanceLabel(
          status.todayIsLate && status.todayStatus === "PRESENT" ? "LATE" : status.todayStatus,
        ),
      )
    : null;
  const metrics = [
    allowAttendance && {
      label: "Attendance",
      short: "Attendance",
      icon: CalendarCheck2,
      href: "/portal/parent/attendance",
      section: attendance,
      value:
        status?.overallPercentage == null ? "—" : Number(status.overallPercentage.toFixed(1)) + "%",
    },
    academics && {
      label: "Pending Homework",
      short: "Pending",
      icon: FileText,
      href: "/portal/parent/homework",
      section: homework,
      value: homework.data ? String(homeworkSummary.pending.length).padStart(2, "0") : "—",
    },
    allowFees && {
      label: "Outstanding Fees",
      short: "Fees due",
      icon: Wallet,
      href: "/portal/parent/fees",
      section: fees,
      value: feeOutstandingValue ?? "—",
    },
    !allowFees &&
      academics && {
        label: "Latest Result",
        short: "Latest Result",
        icon: GraduationCap,
        href: "/portal/parent/examinations",
        section: results,
        value: latestScore?.grade || latestScore?.percentText || "—",
      },
  ].filter((metric): metric is Exclude<typeof metric, false> => Boolean(metric));
  const incomplete = attendance.error || fees.error || homework.error || calendar.error;
  const workLabels = {
    RETURNED: "Returned",
    DRAFT: "Draft",
    OVERDUE: "Overdue",
    DUE_TODAY: "Due today",
    UPCOMING: "Pending",
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-[30px]">{t("Overview")}</h1>
          <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <ChildSwitcher inline />
            <span>
              {[
                classLine && t("Class") + " " + classLine,
                activeChild.rollNumber && t("Roll No.") + " " + activeChild.rollNumber,
                activeChild.academicSessionName,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
        </div>
        <time
          className="hidden shrink-0 items-center gap-2 text-sm sm:flex"
          dateTime={effectiveTodayIso}
        >
          <Calendar size={18} aria-hidden />
          {formattedToday}
        </time>
      </header>

      {academics && timetable.loading ? (
        <ParentSkeleton rows={3} />
      ) : (
        (day || attendanceText) && (
          <section className="parent-focus">
            <svg className="parent-campus" viewBox="0 0 480 190" aria-hidden>
              <path
                d={studentCampusPath}
                fill="none"
                stroke="#ceefd8"
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
            </svg>
            <div className="relative flex w-[68%] flex-col items-start gap-2 sm:w-[62%]">
              <p className="flex items-center gap-2 text-[11px] font-bold tracking-widest uppercase sm:text-xs">
                <span
                  className={
                    status?.todayStatus === "ABSENT"
                      ? "size-2 rounded-full bg-red-300"
                      : "size-2 rounded-full bg-emerald-200"
                  }
                />
                {lesson ? t(schedule.label) : t("Today")}
                {attendanceText && day ? " · " + attendanceText : null}
              </p>
              <h2 className="text-[22px] leading-tight font-bold tracking-tight [overflow-wrap:anywhere] sm:text-[30px]">
                {!day
                  ? attendanceText
                  : day.isHoliday
                    ? day.holidayTitle || t("Holiday")
                    : day.isWeekend
                      ? t("Weekend")
                      : (lesson?.subjectName ??
                        t(schedule.periods ? schedule.label : "No classes today"))}
              </h2>
              {lesson && (
                <div className="flex flex-col flex-wrap gap-x-4 gap-y-1 text-[13px] sm:flex-row sm:text-[15px]">
                  <span className="flex items-center gap-1.5">
                    <Clock size={16} />
                    {lesson.startTime} – {lesson.endTime}
                  </span>
                  {lesson.roomName && (
                    <span className="flex items-center gap-1.5">
                      <MapPin size={16} />
                      {lesson.roomName}
                    </span>
                  )}
                  {lesson.teacherName && (
                    <span className="hidden items-center gap-1.5 sm:flex">
                      <User size={16} />
                      {lesson.teacherName}
                    </span>
                  )}
                </div>
              )}
              <Link
                className="mt-1 inline-flex min-h-9 items-center gap-1.5 rounded-md bg-white px-3 text-xs font-semibold text-[#064c3c] hover:bg-emerald-50 sm:text-sm"
                href={day ? "/portal/parent/timetable" : "/portal/parent/attendance"}
              >
                {t(day ? "View timetable" : "View attendance")} <ArrowUpRight size={16} />
              </Link>
            </div>
          </section>
        )
      )}

      {metrics.length > 0 && (
        <section
          data-slot="surface"
          className="divide-border flex divide-x py-2.5"
          aria-label={t("Overview")}
        >
          {metrics.map(({ label, short, icon: Icon, section, href, value }) => {
            const body = (
              <>
                <Icon
                  className="hidden size-[18px] shrink-0 min-[380px]:block sm:size-7"
                  strokeWidth={1.6}
                  aria-hidden
                />
                <span className="flex min-w-0 flex-col-reverse sm:flex-col">
                  <span className="text-[11px] sm:hidden">{t(short)}</span>
                  <span className="hidden text-sm sm:inline">{t(label)}</span>
                  <strong className="text-base leading-tight tracking-tight [overflow-wrap:anywhere] tabular-nums sm:text-[26px]">
                    {section.loading ? "…" : section.error ? t("Retry") : value}
                  </strong>
                </span>
              </>
            );
            const cls =
              "flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1 px-1 text-left hover:bg-accent sm:gap-3";
            return section.error ? (
              <button type="button" key={href} onClick={retryAll} className={cls}>
                {body}
              </button>
            ) : (
              <Link href={href} key={href} className={cls}>
                {body}
              </Link>
            );
          })}
        </section>
      )}

      <div className="grid gap-3 sm:gap-4 md:grid-cols-2 [&>*]:min-w-0">
        {academics && (
          <ParentSection
            title={t("Today's Schedule")}
            actionLabel={t("View all")}
            actionHref="/portal/parent/timetable"
          >
            {timetable.loading ? (
              <ParentSkeleton rows={3} />
            ) : timetable.error ? (
              <ParentErrorState message={t("Unavailable")} onRetry={retryAll} />
            ) : !schedule.visible.length ? (
              <ParentEmptyState title={t("No classes today")} />
            ) : (
              <ol className="divide-border -mx-1 divide-y">
                {schedule.visible.map((slot) => (
                  <li
                    key={slot.id}
                    aria-current={slot.isCurrentPeriod ? "time" : undefined}
                    className={
                      "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-2 py-2.5 text-sm " +
                      (slot.isCurrentPeriod
                        ? "bg-accent text-accent-foreground rounded-md border-transparent font-semibold"
                        : "")
                    }
                  >
                    <span className="tabular-nums">{slot.startTime}</span>
                    <span className="font-semibold">
                      {slot.subjectName}
                      <span className="text-muted-foreground block text-xs font-normal">
                        {slot.teacherName}
                      </span>
                    </span>
                    <span className="max-w-24 text-right text-xs font-normal [overflow-wrap:anywhere]">
                      {slot.roomName}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </ParentSection>
        )}
        {academics && (
          <ParentSection
            title={t("Assignments")}
            actionLabel={t("View all")}
            actionHref="/portal/parent/homework"
          >
            {homework.loading ? (
              <ParentSkeleton rows={3} />
            ) : homework.error ? (
              <ParentErrorState message={t("Unavailable")} onRetry={retryAll} />
            ) : !homeworkSummary.pending.length ? (
              <ParentEmptyState title={t("No pending homework")} />
            ) : (
              <ul className="divide-border divide-y">
                {homeworkSummary.pending.slice(0, 4).map(({ item, state }) => (
                  <li key={item.id}>
                    <Link
                      href="/portal/parent/homework"
                      className="hover:text-primary flex items-center gap-3 py-2.5 text-sm"
                    >
                      <FileText size={19} className="shrink-0" />
                      <span className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">
                        {item.title}
                        <span className="text-muted-foreground block text-xs font-normal">
                          {[
                            item.subject?.name,
                            item.dueAt &&
                              formatParentDate(studentSchoolDate(item.dueAt, timezone), locale),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                      <ParentStatusIndicator
                        label={t(workLabels[state])}
                        tone={
                          state === "OVERDUE"
                            ? "error"
                            : state === "UPCOMING"
                              ? "neutral"
                              : "warning"
                        }
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </ParentSection>
        )}
        <ParentSection title={t("Needs Your Attention")}>
          {attendance.loading || homework.loading || fees.loading || calendar.loading ? (
            <ParentSkeleton rows={3} />
          ) : !attentionItems.length && incomplete ? (
            <ParentErrorState message={t("Unavailable")} onRetry={retryAll} />
          ) : attentionItems.length === 0 ? (
            <ParentEmptyState
              title="Nothing urgent right now"
              description="Absences, overdue homework, upcoming fee dues, and meetings appear here automatically."
            />
          ) : (
            <ul className="divide-border divide-y">
              {attentionItems.map((item) => (
                <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                  <Link
                    href={item.href}
                    className="group focus-visible:ring-ring flex items-start justify-between gap-2.5 rounded-md focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      {item.tone === "error" ? (
                        <AlertTriangle
                          className="mt-0.5 size-4 shrink-0 text-[var(--destructive)]"
                          aria-hidden="true"
                        />
                      ) : item.tone === "warning" ? (
                        <Clock
                          className="mt-0.5 size-4 shrink-0 text-[var(--warning)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Calendar
                          className="text-primary mt-0.5 size-4 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-foreground group-hover:text-primary truncate text-sm font-medium">
                          {item.title}
                        </p>
                        <p className="text-muted-foreground truncate text-xs">{item.detail}</p>
                      </div>
                    </div>
                    <ArrowRight
                      className="text-muted-foreground mt-0.5 size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </ParentSection>

        <ParentSection
          title={t("Upcoming Events")}
          actionLabel={t("View Calendar")}
          actionHref="/portal/parent/calendar"
        >
          {calendar.loading ? (
            <ParentSkeleton rows={3} />
          ) : calendar.error ? (
            <ParentErrorState message="Could not load calendar events." onRetry={retryAll} />
          ) : upcomingEvents.length === 0 ? (
            <ParentEmptyState
              title="No upcoming events"
              description="School holidays, examinations, and meetings will appear here."
            />
          ) : (
            <ul className="divide-border divide-y">
              {upcomingEvents.map((ev) => (
                <li
                  key={ev.id}
                  className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="text-foreground truncate text-sm font-medium">{ev.title}</p>
                    <p className="text-muted-foreground truncate text-xs">
                      {formatParentDate(ev.startDate, locale)}
                      {ev.subtitle ? ` · ${ev.subtitle}` : ""}
                    </p>
                  </div>
                  <ParentStatusIndicator
                    label={
                      ev.kind === "PTM"
                        ? "PTM"
                        : ev.kind === "EXAMINATION"
                          ? "Exam"
                          : ev.kind === "HOLIDAY"
                            ? "Holiday"
                            : "Event"
                    }
                    tone={
                      ev.kind === "EXAMINATION"
                        ? "warning"
                        : ev.kind === "PTM"
                          ? "accent"
                          : ev.kind === "HOLIDAY"
                            ? "success"
                            : "neutral"
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </ParentSection>

        {activeChild.permissions.academics ? (
          <ParentSection
            title={t("Academic Performance")}
            meta={latestResult?.examination.name}
            actionLabel={t("View results")}
            actionHref="/portal/parent/examinations"
          >
            {results.loading ? (
              <ParentSkeleton rows={4} />
            ) : results.error ? (
              <ParentErrorState message="Could not load published results." onRetry={retryAll} />
            ) : !latestResult ? (
              <ParentEmptyState
                title="No published results yet"
                description="Marks and report cards appear here once officially published by the school."
              />
            ) : (
              <div className="space-y-4">
                <div className="border-border flex flex-wrap items-baseline justify-between gap-2 border-b pb-3">
                  <div>
                    <p className="text-foreground text-sm font-medium">
                      {latestResult.examination.name}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {latestResult.subjectResults.length} subjects published
                    </p>
                  </div>
                  <div className="text-right">
                    {latestScore ? (
                      <p className="text-foreground text-xl font-semibold tabular-nums">
                        {latestScore.percentText}
                      </p>
                    ) : null}
                    {latestScore?.grade ? (
                      <p className="text-muted-foreground text-xs font-medium">
                        Grade {latestScore?.grade}
                      </p>
                    ) : null}
                  </div>
                </div>
                <ul className="space-y-2.5">
                  {latestResult.subjectResults.slice(0, 6).map((sr) => {
                    const score = studentScore(sr);
                    const pct = score.progress === null ? null : score.progress * 100;
                    return (
                      <li key={sr.id} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-foreground truncate font-medium">
                            {sr.subject.name}
                          </span>
                          <span className="text-muted-foreground shrink-0 tabular-nums">
                            {score.marks ?? score.label} {score.grade ? " · " + score.grade : ""}
                          </span>
                        </div>
                        {pct !== null ? (
                          <div
                            className="bg-muted h-1.5 w-full overflow-hidden rounded-full"
                            role="progressbar"
                            aria-label={`${sr.subject.name} score`}
                            aria-valuenow={Math.round(pct)}
                            aria-valuemin={0}
                            aria-valuemax={100}
                          >
                            <div
                              className="bg-primary h-full rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </ParentSection>
        ) : null}
        {quickActions.length > 0 && (
          <ParentSection title={t("Quick Actions")}>
            <div className="grid grid-cols-2 gap-2">
              {quickActions.map((qa) => {
                const Icon = qa.icon;
                return (
                  <Link
                    key={qa.href}
                    href={qa.href}
                    className="border-border bg-background text-foreground hover:border-primary/40 hover:bg-accent/50 focus-visible:ring-ring inline-flex min-h-10 min-w-0 items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <Icon className="text-primary size-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t(qa.label)}</span>
                  </Link>
                );
              })}
            </div>
          </ParentSection>
        )}
      </div>
    </div>
  );
}
