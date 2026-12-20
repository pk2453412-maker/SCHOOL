"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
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
import { portalApi } from "@arclivo/api-client";
import { useParentContext } from "../ParentContextProvider";
import {
  formatParentDate,
  formatParentMoney,
  getParentGreetingKey,
} from "../parent-portal-config";
import {
  ParentEmptyState,
  ParentErrorState,
  ParentMetric,
  ParentSection,
  ParentSkeleton,
  ParentStatusIndicator,
  useParentT,
} from "../ParentPrimitives";

type SlotItem = {
  id: string;
  periodLabel: string;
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
    totalMarks?: string | number | null;
    maximumMarks?: string | number | null;
    percentage?: string | number | null;
    overallGrade?: string | null;
    examination: { name: string };
    subjectResults: Array<{
      id: string;
      subject: { name: string };
      marksObtained?: string | number | null;
      maximumMarks?: string | number | null;
      grade?: string | null;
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

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "")).toUpperCase() || "S";
}

function attendanceTone(status: string): "success" | "error" | "warning" | "neutral" {
  if (status === "PRESENT") return "success";
  if (status === "ABSENT") return "error";
  if (status === "LATE" || status === "HALF_DAY" || status === "APPROVED_LEAVE") return "warning";
  return "neutral";
}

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
  const [fallbackTodayIso] = useState(() => new Date().toISOString().slice(0, 10));

  const [timetable, setTimetable] = useState<SectionState<TimetablePayload>>({
    loading: false,
    error: false,
    data: null,
  });
  const [attendance, setAttendance] = useState<SectionState<AttendanceDetailPayload>>({
    loading: false,
    error: false,
    data: null,
  });
  const [homework, setHomework] = useState<SectionState<HomeworkPayload>>({
    loading: false,
    error: false,
    data: null,
  });
  const [fees, setFees] = useState<SectionState<FeeLedgerPayload>>({
    loading: false,
    error: false,
    data: null,
  });
  const [results, setResults] = useState<SectionState<ResultsPayload>>({
    loading: false,
    error: false,
    data: null,
  });
  const [calendar, setCalendar] = useState<SectionState<CalendarPayload>>({
    loading: false,
    error: false,
    data: null,
  });

  const retryAll = useCallback(() => setReloadTick((n) => n + 1), []);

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
          .get<AttendanceDetailPayload>(`/api/v1/school/self-service/parent/attendance/detail?${q}`, { signal })
          .then((data) => {
            if (!signal.aborted) setAttendance({ loading: false, error: false, data });
          })
          .catch(() => {
            if (!signal.aborted) setAttendance({ loading: false, error: true, data: null });
          });
      }

      if (canFees) {
        portalApi
          .get<FeeLedgerPayload>(`/api/v1/school/fees/students/${encodeURIComponent(activeChild.id)}/ledger`, { signal })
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

  const timezone = parentContext?.schoolTimezone ?? "Asia/Kolkata";
  const greetingKey = getParentGreetingKey(timezone);
  const guardianFirstName = (parentContext?.guardianName ?? "").trim().split(/\s+/)[0] || "Parent";
  const formattedToday = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(locale, {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: timezone,
      }).format(new Date());
    } catch {
      return "";
    }
  }, [locale, timezone]);

  const effectiveTodayIso =
    calendar.data?.todayDate ??
    attendance.data?.todayDate ??
    timetable.data?.todayDate ??
    fallbackTodayIso;

  // Derived homework stats (only when data actually loaded)
  const homeworkSummary = useMemo(() => {
    const rows = homework.data?.assignments ?? [];
    const pending = rows.filter((a) => {
      const subStatus = a.submissions?.[0]?.status;
      return !subStatus || subStatus === "DRAFT" || subStatus === "RETURNED";
    });
    const overdue = pending.filter((a) => a.dueAt && a.dueAt.slice(0, 10) < effectiveTodayIso);
    return { pending, overdue };
  }, [effectiveTodayIso, homework.data]);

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
        title: "Marked absent today",
        detail: `${activeChild?.name ?? "Your child"} was marked absent on ${formatParentDate(attendance.data.todayDate, locale)}.`,
        href: "/portal/parent/attendance",
        tone: "error",
      });
    }

    if (fees.data && BigInt(fees.data.totals.totalOverdueMinor || "0") > 0n) {
      items.push({
        id: "fee-overdue",
        title: "Overdue fee balance",
        detail: `${formatParentMoney(BigInt(fees.data.totals.totalOverdueMinor), fees.data.currency)} is past due.`,
        href: "/portal/parent/fees",
        tone: "error",
      });
    } else if (nextDueInvoice) {
      items.push({
        id: "fee-upcoming",
        title: `Upcoming fee · ${nextDueInvoice.invoiceNumber}`,
        detail: `${formatParentMoney(BigInt(nextDueInvoice.outstandingMinor), fees.data?.currency ?? "INR")} due ${formatParentDate(nextDueInvoice.dueDate, locale)}.`,
        href: "/portal/parent/fees",
        tone: "warning",
      });
    }

    if (homeworkSummary.overdue.length > 0) {
      items.push({
        id: "hw-overdue",
        title: `${homeworkSummary.overdue.length} overdue ${homeworkSummary.overdue.length === 1 ? "assignment" : "assignments"}`,
        detail: homeworkSummary.overdue[0]?.title ?? "Review pending homework.",
        href: "/portal/parent/homework",
        tone: "warning",
      });
    }

    const todayIso = calendar.data?.todayDate ?? new Date().toISOString().slice(0, 10);
    for (const ev of (calendar.data?.items ?? []).filter((e) => e.endDate >= todayIso)) {
      if (ev.kind === "PTM" || ev.kind === "EXAMINATION") {
        items.push({
          id: `cal-${ev.id}`,
          title: ev.title,
          detail: `${ev.kind === "PTM" ? "Meeting" : "Examination"} · ${formatParentDate(ev.startDate, locale)}`,
          href: ev.kind === "PTM" ? "/portal/parent/meetings" : "/portal/parent/calendar",
          tone: "accent",
        });
      }
      if (items.length >= 6) break;
    }

    return items;
  }, [activeChild?.name, attendance.data, calendar.data, fees.data, homeworkSummary.overdue, locale, nextDueInvoice]);

  const upcomingEvents = useMemo(() => {
    const todayIso = calendar.data?.todayDate ?? new Date().toISOString().slice(0, 10);
    return (calendar.data?.items ?? [])
      .filter((item) => item.endDate >= todayIso)
      .slice(0, 5);
  }, [calendar.data]);

  const latestResult = results.data?.results?.[0] ?? null;

  // Honest state when no child is linked to this guardian account
  if (!activeChild) {
    return (
      <div className="space-y-6">
        <header className="space-y-1 border-b border-border pb-4">
          <p className="text-xs font-medium text-muted-foreground">
            {schoolName}
            {formattedToday ? ` · ${formattedToday}` : ""}
          </p>
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-foreground sm:text-[28px]">
            {t(greetingKey)}, {guardianFirstName}
          </h1>
        </header>

        <section
          data-slot="surface"
          className="max-w-2xl rounded-[10px] border border-border bg-card p-5 sm:p-6"
        >
          <div className="flex items-start gap-3">
            <Users className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="space-y-2">
              <h2 className="text-[17px] font-semibold text-foreground">{t("No linked child")}</h2>
              <p className="text-sm text-muted-foreground">
                Your guardian account does not have a verified child linked yet. Ask the school
                office to verify your guardian relationship, or submit an assistance request.
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <Link
                  href="/portal/account/requests"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground hover:opacity-90"
                >
                  Request account linking
                </Link>
                <Link
                  href="/portal/parent/help"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3.5 text-sm font-medium text-foreground hover:bg-muted"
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

  const classLine = [activeChild.className, activeChild.sectionName]
    .filter(Boolean)
    .join("–");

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

  const feeOutstandingValue =
    fees.data
      ? formatParentMoney(BigInt(fees.data.totals.totalOutstandingMinor || "0"), fees.data.currency)
      : null;
  const feeOverdue = fees.data ? BigInt(fees.data.totals.totalOverdueMinor || "0") > 0n : false;

  const latestResultValue = latestResult
    ? latestResult.overallGrade ||
      (latestResult.percentage !== null && latestResult.percentage !== undefined
        ? `${Number(latestResult.percentage).toFixed(1)}%`
        : "Published")
    : results.loading || results.error
      ? null
      : "Not published";

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Compact greeting + active child identity summary */}
      <header className="flex flex-col gap-4 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="truncate text-xs font-medium text-muted-foreground">
            {schoolName}
            {formattedToday ? ` · ${formattedToday}` : ""}
          </p>
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-foreground sm:text-[28px]">
            {t(greetingKey)}, {guardianFirstName}
          </h1>
          <p className="truncate text-sm text-muted-foreground">
            {activeChild.name}
            {classLine ? ` · Class ${classLine}` : ""}
            {activeChild.academicSessionName ? ` · ${activeChild.academicSessionName}` : ""}
          </p>
        </div>

        <Link
          href="/portal/parent/children"
          data-slot="surface"
          className="inline-flex min-w-0 shrink-0 items-center gap-3 rounded-[10px] border border-border bg-card px-3 py-2 text-left transition-colors hover:border-primary/40 hover:bg-[var(--parent-surface-subtle)]"
        >
          {activeChild.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={activeChild.photoUrl}
              alt={activeChild.name}
              className="size-9 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
              {initialsFor(activeChild.name)}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">{activeChild.name}</p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>{activeChild.rollNumber ? `Roll ${activeChild.rollNumber}` : activeChild.admissionNumber}</span>
              {activeChild.permissions.attendance && attendance.data ? (
                <ParentStatusIndicator
                  label={attendanceLabel(attendance.data.todayStatus)}
                  tone={attendanceTone(attendance.data.todayStatus)}
                />
              ) : null}
            </div>
          </div>
        </Link>
      </header>

      {/* Primary KPI summary row — strictly honors per-child permissions & never shows 0 on error */}
      <section aria-label="Child summary metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {activeChild.permissions.attendance ? (
          <ParentMetric
            label={t("Attendance")}
            value={
              attendance.data?.overallPercentage !== null &&
              attendance.data?.overallPercentage !== undefined
                ? `${attendance.data.overallPercentage.toFixed(1)}%`
                : attendance.loading || attendance.error
                  ? null
                  : "Not recorded"
            }
            meta={
              attendance.data
                ? `Today: ${attendanceLabel(attendance.data.todayStatus)}`
                : "Current academic session"
            }
            href="/portal/parent/attendance"
            tone={
              attendance.data?.overallPercentage !== null &&
              attendance.data?.overallPercentage !== undefined
                ? attendance.data.overallPercentage < 75
                  ? "warning"
                  : "success"
                : "default"
            }
            loading={attendance.loading}
            error={attendance.error}
            onRetry={retryAll}
          />
        ) : null}

        {activeChild.permissions.academics ? (
          <ParentMetric
            label={t("Pending Homework")}
            value={homework.data ? homeworkSummary.pending.length : null}
            meta={
              homework.data
                ? homeworkSummary.overdue.length > 0
                  ? `${homeworkSummary.overdue.length} overdue`
                  : "All due dates on track"
                : "Assignments"
            }
            href="/portal/parent/homework"
            tone={homeworkSummary.overdue.length > 0 ? "warning" : "default"}
            loading={homework.loading}
            error={homework.error}
            onRetry={retryAll}
          />
        ) : null}

        {activeChild.permissions.fees ? (
          <ParentMetric
            label={t("Outstanding Fees")}
            value={feeOutstandingValue}
            meta={
              feeOverdue
                ? "Overdue balance"
                : nextDueInvoice
                  ? `Next due ${formatParentDate(nextDueInvoice.dueDate, locale)}`
                  : fees.data
                    ? "No dues pending"
                    : "Fee ledger"
            }
            href="/portal/parent/fees"
            tone={feeOverdue ? "error" : fees.data && BigInt(fees.data.totals.totalOutstandingMinor || "0") === 0n ? "success" : "default"}
            loading={fees.loading}
            error={fees.error}
            onRetry={retryAll}
          />
        ) : null}

        {activeChild.permissions.academics ? (
          <ParentMetric
            label={t("Latest Result")}
            value={latestResultValue}
            meta={latestResult?.examination.name ?? "Published examinations"}
            href="/portal/parent/examinations"
            loading={results.loading}
            error={results.error}
            onRetry={retryAll}
          />
        ) : null}
      </section>

      {/* Main asymmetric two-column layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left primary column */}
        <div className="min-w-0 space-y-5 lg:col-span-7">
          {activeChild.permissions.academics ? (
            <ParentSection
              title={t("Today at School")}
              meta={
                timetable.data
                  ? timetable.data.isHoliday
                    ? timetable.data.holidayTitle ?? "School holiday"
                    : timetable.data.isWeekend
                      ? "Weekend"
                      : `${timetable.data.slots.filter((s) => !s.isBreak).length} scheduled periods`
                  : undefined
              }
              actionLabel="Full timetable"
              actionHref="/portal/parent/timetable"
            >
              {timetable.loading ? (
                <ParentSkeleton rows={4} />
              ) : timetable.error ? (
                <ParentErrorState message="Could not load today's timetable." onRetry={retryAll} />
              ) : timetable.data?.isHoliday ? (
                <ParentEmptyState
                  title={timetable.data.holidayTitle ?? "School holiday"}
                  description="No regular classes are scheduled today."
                />
              ) : timetable.data?.isWeekend ? (
                <ParentEmptyState
                  title="Weekend"
                  description="No regular classes are scheduled today."
                />
              ) : !timetable.data || timetable.data.slots.length === 0 ? (
                <ParentEmptyState
                  title="No timetable published for today"
                  description="Classes will appear here once published by the school."
                />
              ) : (
                <ol className="divide-y divide-border">
                  {timetable.data.slots.map((slot) => (
                    <li
                      key={slot.id}
                      className={`flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0 ${
                        slot.isCurrentPeriod ? "rounded-md bg-accent/50 px-2.5 -mx-2.5" : ""
                      }`}
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="tabular-nums w-14 shrink-0 pt-0.5 text-xs font-medium text-muted-foreground">
                          {slot.startTime}
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-medium ${
                              slot.isCancelled
                                ? "text-muted-foreground line-through"
                                : slot.isBreak
                                  ? "text-muted-foreground"
                                  : "text-foreground"
                            }`}
                          >
                            {slot.subjectName}
                          </p>
                          {!slot.isBreak ? (
                            <p className="truncate text-xs text-muted-foreground">
                              {[slot.teacherName, slot.roomName].filter(Boolean).join(" · ") ||
                                slot.periodLabel}
                            </p>
                          ) : (
                            <p className="text-xs text-muted-foreground">
                              {slot.startTime}–{slot.endTime}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0">
                        {slot.isCancelled ? (
                          <ParentStatusIndicator label="Cancelled" tone="error" />
                        ) : slot.isCurrentPeriod ? (
                          <ParentStatusIndicator label="In progress" tone="accent" />
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </ParentSection>
          ) : null}

          {activeChild.permissions.academics ? (
            <ParentSection
              title={t("Academic Performance")}
              meta={latestResult?.examination.name}
              actionLabel="View results"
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
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {latestResult.examination.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {latestResult.subjectResults.length} subjects published
                      </p>
                    </div>
                    <div className="text-right">
                      {latestResult.percentage !== null && latestResult.percentage !== undefined ? (
                        <p className="tabular-nums text-xl font-semibold text-foreground">
                          {Number(latestResult.percentage).toFixed(1)}%
                        </p>
                      ) : null}
                      {latestResult.overallGrade ? (
                        <p className="text-xs font-medium text-muted-foreground">
                          Grade {latestResult.overallGrade}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <ul className="space-y-2.5">
                    {latestResult.subjectResults.slice(0, 6).map((sr) => {
                      const obtained = Number(sr.marksObtained ?? 0);
                      const max = Number(sr.maximumMarks ?? 0);
                      const pct = max > 0 ? Math.min(100, Math.max(0, (obtained / max) * 100)) : null;
                      return (
                        <li key={sr.id} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-medium text-foreground">
                              {sr.subject.name}
                            </span>
                            <span className="tabular-nums shrink-0 text-muted-foreground">
                              {max > 0 ? `${obtained}/${max}` : ""}
                              {sr.grade ? ` · ${sr.grade}` : ""}
                            </span>
                          </div>
                          {pct !== null ? (
                            <div
                              className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                              role="progressbar"
                              aria-label={`${sr.subject.name} score`}
                              aria-valuenow={Math.round(pct)}
                              aria-valuemin={0}
                              aria-valuemax={100}
                            >
                              <div
                                className="h-full rounded-full bg-primary"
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
        </div>

        {/* Right secondary column */}
        <div className="min-w-0 space-y-5 lg:col-span-5">
          <ParentSection title={t("Needs Your Attention")}>
            {attendance.loading || homework.loading || fees.loading || calendar.loading ? (
              <ParentSkeleton rows={3} />
            ) : attentionItems.length === 0 ? (
              <ParentEmptyState
                title="Nothing urgent right now"
                description="Absences, overdue homework, upcoming fee dues, and meetings appear here automatically."
              />
            ) : (
              <ul className="divide-y divide-border">
                {attentionItems.map((item) => (
                  <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                    <Link
                      href={item.href}
                      className="group flex items-start justify-between gap-2.5 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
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
                            className="mt-0.5 size-4 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground group-hover:text-primary">
                            {item.title}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{item.detail}</p>
                        </div>
                      </div>
                      <ArrowRight
                        className="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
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
              <ul className="divide-y divide-border">
                {upcomingEvents.map((ev) => (
                  <li key={ev.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{ev.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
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

          <ParentSection title={t("Quick Actions")}>
            <div className="grid grid-cols-2 gap-2">
              {quickActions.map((qa) => {
                const Icon = qa.icon;
                return (
                  <Link
                    key={qa.href}
                    href={qa.href}
                    className="inline-flex min-h-10 min-w-0 items-center gap-2 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="truncate">{qa.label}</span>
                  </Link>
                );
              })}
            </div>
          </ParentSection>
        </div>
      </div>
    </div>
  );
}
