"use client";

import {
  studentCampusPath,
  studentScore,
  isActiveOrUpcomingExam,
  isTeachingPeriod,
  pendingStudentWork,
  studentSchoolDate,
  type StudentWorkState,
} from "@arclivo/portal-core";
export { classifyAssignmentStatus } from "@arclivo/portal-core";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Clock3,
  FileText,
  IdCard,
  MapPin,
  MessageSquareText,
  ReceiptText,
  User,
} from "lucide-react";
import { formatMinutesToTime, formatShortDate, formatStudentTime } from "./student-portal-config";
import {
  StatusIndicator,
  StudentEmptyState,
  StudentErrorState,
  StudentSection,
  StudentSkeleton,
  useStudentT,
  useStudentAccess,
} from "./StudentPrimitives";

export interface DashboardTimetableSlot {
  id: string;
  periodOrder: number;
  periodLabel: string;
  slotType: string;
  isBreak: boolean;
  startTime: string;
  endTime: string;
  startMinute: number;
  endMinute: number;
  subjectName: string;
  subjectCode: string | null;
  colorHex: string | null;
  teacherName: string | null;
  roomCode: string | null;
  roomName: string | null;
  isCurrentPeriod: boolean;
  activeOverride: {
    overrideType: string;
    reason: string;
    substituteTeacherName: string | null;
  } | null;
}

export interface DashboardTimetable {
  date: string;
  timezone: string;
  currentTime: string;
  currentMinutesOfDay: number;
  className: string | null;
  sectionName: string | null;
  isHoliday: boolean;
  holidayTitle: string | null;
  isWeekend: boolean;
  slots: DashboardTimetableSlot[];
}

export interface DashboardAssignment {
  schoolTimezone?: string;
  id: string;
  title: string;
  dueAt?: string | null;
  subject?: { name: string } | null;
  submissions?: Array<{
    id: string;
    status: string;
    grade?: {
      obtainedMarks: unknown;
      maxMarksSnapshot: unknown;
      letterGrade: string | null;
    } | null;
  }>;
}

export interface DashboardAttendance {
  overall: {
    percentage: number | null;
    recordedDays: number;
    presentDays: number;
    absentDays: number;
    leaveDays: number;
    lateDays: number;
    halfDays: number;
    unmarkedDays: number;
  };
  todayStatus: string;
}

export interface DashboardExam {
  id: string;
  name: string;
  bucket: "UPCOMING" | "ACTIVE" | "COMPLETED";
  startDate: string;
  endDate: string;
  seatHall: string | null;
  admitCard: { id: string; pdfUrl: string } | null;
  schedule: Array<{
    id: string;
    subjectName: string;
    examDate: string;
    startMinute: number;
    endMinute: number;
    roomName: string | null;
    roomCode: string | null;
  }>;
}

export interface DashboardResult {
  id: string;
  status?: string;
  obtainedMarksTotal: number;
  maxMarksTotal: number;
  percentage: number;
  overallGrade: string | null;
  examination: {
    name: string;
    startDate: string;
  };
  subjectResults: Array<{
    id: string;
    status?: string;
    isMissingAssessment?: boolean;
    subject: { name: string; colorHex?: string | null };
    obtainedMarks: number;
    maxMarks: number;
    percentage: number;
    grade: string | null;
  }>;
}

export interface DashboardNotice {
  id: string;
  source: "ANNOUNCEMENT" | "NOTICE";
  title: string;
  summary: string;
  category: string;
  priority: string;
  requiresAck: boolean;
  isAcknowledged: boolean;
  publishedAt: string;
}

export function NextClassPanel({
  timetable,
  loading,
  error,
  onRetry,
}: {
  timetable: DashboardTimetable | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const { t } = useStudentT();

  if (loading) {
    return (
      <div data-slot="surface" className="border-border bg-card rounded-[10px] border p-5">
        <div className="space-y-3" aria-busy="true">
          <div className="bg-muted h-3.5 w-24 animate-pulse rounded" />
          <div className="bg-muted h-6 w-56 animate-pulse rounded" />
          <div className="bg-muted h-4 w-72 max-w-full animate-pulse rounded" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div data-slot="surface" className="border-border bg-card rounded-[10px] border p-5">
        <StudentErrorState message={error} onRetry={onRetry} />
      </div>
    );
  }

  const teaching =
    timetable?.isHoliday || timetable?.isWeekend
      ? []
      : (timetable?.slots.filter(isTeachingPeriod) ?? []);
  const current = teaching.find((slot) => slot.isCurrentPeriod);
  const next = teaching.find((slot) => slot.startMinute > (timetable?.currentMinutesOfDay ?? 0));
  const active = timetable?.isHoliday ? null : (current ?? next);
  const status = timetable?.isHoliday
    ? "Holiday"
    : current
      ? "In session"
      : next
        ? "Next Class"
        : timetable?.isWeekend
          ? "Weekend"
          : "Today's Schedule";
  const title = timetable?.isHoliday
    ? timetable.holidayTitle || t("School closed today")
    : (active?.subjectName ??
      t(teaching.length ? "Classes finished for today" : "No classes today"));
  const room = active?.roomName || active?.roomCode;
  const teacher = active?.activeOverride?.substituteTeacherName || active?.teacherName;
  return (
    <section className="student-focus" aria-label={t(status)}>
      <svg viewBox="0 0 480 190" aria-hidden="true" className="student-campus">
        <path
          d={studentCampusPath}
          stroke="#ceefd8"
          strokeWidth="1.35"
          fill="none"
          strokeLinejoin="round"
        />
      </svg>
      <div className="relative flex w-[68%] flex-col items-start gap-2 sm:w-[62%]">
        <p className="flex items-center gap-2 text-[11px] font-bold tracking-widest uppercase sm:text-xs">
          <span
            className={
              current && active
                ? "size-2 rounded-full bg-green-400"
                : "size-2 rounded-full bg-emerald-100"
            }
          />
          {t(status)}
        </p>
        <h2 className="text-[22px] leading-tight font-bold tracking-tight [overflow-wrap:anywhere] sm:text-[30px]">
          {title}
        </h2>
        {active && (
          <div className="flex flex-col gap-x-4 gap-y-1 text-[13px] sm:flex-row sm:flex-wrap sm:text-[15px]">
            <span className="flex items-center gap-1.5 tabular-nums">
              <Clock3 size={16} aria-hidden />
              {formatStudentTime(active.startTime)} – {formatStudentTime(active.endTime)}
            </span>
            {room && (
              <span className="flex items-center gap-1.5">
                <MapPin className="shrink-0" size={16} aria-hidden />
                {room}
              </span>
            )}
            {teacher && (
              <span className="hidden items-center gap-1.5 sm:flex">
                <User size={16} aria-hidden />
                {teacher}
              </span>
            )}
          </div>
        )}
        <Link
          href="/portal/student/timetable"
          className="mt-1 inline-flex min-h-9 items-center gap-1.5 rounded-md bg-white px-3 text-xs font-semibold text-[#064c3c] hover:bg-emerald-50 focus-visible:outline-2 sm:text-sm"
        >
          {t("View timetable")} <ArrowUpRight size={16} aria-hidden />
        </Link>
      </div>
    </section>
  );
}

export function DailySchedule({
  timetable,
  loading,
  error,
  onRetry,
}: {
  timetable: DashboardTimetable | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const { t } = useStudentT();
  const slots = timetable?.isHoliday || timetable?.isWeekend ? [] : (timetable?.slots ?? []);
  const teachingCount = slots.filter(isTeachingPeriod).length;

  return (
    <StudentSection
      title={t("Today's Schedule")}
      meta={
        loading || error
          ? undefined
          : teachingCount > 0
            ? `${teachingCount} ${t(teachingCount === 1 ? "period" : "periods")}`
            : undefined
      }
      actionLabel={t("View all")}
      actionHref="/portal/student/timetable"
    >
      {loading ? (
        <StudentSkeleton rows={5} />
      ) : error ? (
        <StudentErrorState message={error} onRetry={onRetry} />
      ) : timetable?.isHoliday ? (
        <StudentEmptyState
          title={timetable.holidayTitle ?? "School holiday"}
          description="Regular classes resume on the next working day."
        />
      ) : slots.length === 0 ? (
        <StudentEmptyState
          title={t("No classes today")}
          description="No published classes are scheduled for this date."
        />
      ) : (
        <ol aria-label={t("Today's Schedule")} className="divide-border -mx-1 divide-y">
          {slots.map((slot) => {
            const cancelled = slot.activeOverride?.overrideType === "CANCELLED";
            const live = slot.isCurrentPeriod && !cancelled;
            const teacher = slot.activeOverride?.substituteTeacherName || slot.teacherName;
            return (
              <li
                key={slot.id}
                aria-current={live ? "time" : undefined}
                className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-2 py-2.5 text-[13px] sm:text-sm ${live ? "bg-accent text-accent-foreground rounded-md border-transparent font-semibold" : ""}`}
              >
                <span className="tabular-nums">
                  {formatStudentTime(slot.startTime)}
                  <span className="sr-only"> – {formatStudentTime(slot.endTime)}</span>
                </span>
                <span
                  className={
                    cancelled
                      ? "line-through"
                      : slot.isBreak
                        ? "text-muted-foreground"
                        : "font-semibold"
                  }
                >
                  {slot.subjectName}
                  {teacher && !slot.isBreak && (
                    <span className="text-muted-foreground block truncate text-xs font-normal">
                      {teacher}
                    </span>
                  )}
                </span>
                <span className="max-w-24 text-right text-xs font-normal [overflow-wrap:anywhere]">
                  {cancelled ? t("Cancelled") : slot.roomName || slot.roomCode || "—"}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </StudentSection>
  );
}

export function AssignmentList({
  assignments,
  todayIso,
  loading,
  error,
  onRetry,
}: {
  assignments: DashboardAssignment[];
  todayIso: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const { t, locale } = useStudentT();

  const bucketed = pendingStudentWork(assignments, todayIso);

  const toneForState = (state: StudentWorkState) => {
    if (state === "OVERDUE") return "error" as const;
    if (state === "RETURNED") return "warning" as const;
    if (state === "DUE_TODAY") return "warning" as const;
    return "neutral" as const;
  };

  const labelForState = (state: StudentWorkState) => {
    if (state === "DRAFT") return t("Draft");
    if (state === "OVERDUE") return t("Overdue");
    if (state === "RETURNED") return t("Returned");
    if (state === "DUE_TODAY") return t("Due today");
    return t("Upcoming");
  };

  return (
    <StudentSection
      title={t("Assignments")}
      meta={
        loading || error
          ? undefined
          : bucketed.length > 0
            ? `${bucketed.length} ${t("Pending")}`
            : t("All caught up")
      }
      actionLabel={t("View all")}
      actionHref="/portal/student/homework"
    >
      {loading ? (
        <StudentSkeleton rows={4} />
      ) : error ? (
        <StudentErrorState message={error} onRetry={onRetry} />
      ) : bucketed.length === 0 ? (
        <StudentEmptyState
          title={t("No pending homework")}
          description="Submitted and reviewed assignments remain available in Homework."
        />
      ) : (
        <ul className="divide-border divide-y" aria-label={t("Assignments")}>
          {bucketed.slice(0, 6).map(({ item, state }) => (
            <li
              key={item.id}
              className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <FileText className="mt-1 size-5 shrink-0" strokeWidth={1.6} aria-hidden />
              <div className="min-w-0 flex-1">
                <Link
                  href={`/portal/student/homework#assignment-${item.id}`}
                  className="text-foreground hover:text-primary focus-visible:ring-ring block truncate rounded-sm text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
                >
                  {item.title}
                </Link>
                <p className="text-muted-foreground mt-0.5 truncate text-xs">
                  {[
                    item.subject?.name,
                    item.dueAt
                      ? `Due ${formatShortDate(studentSchoolDate(item.dueAt, item.schoolTimezone), locale)}`
                      : "No due date",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <StatusIndicator label={labelForState(state)} tone={toneForState(state)} />
            </li>
          ))}
        </ul>
      )}
    </StudentSection>
  );
}

export function AttendanceSummary({
  attendance,
  loading,
  error,
  onRetry,
}: {
  attendance: DashboardAttendance | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const { t } = useStudentT();
  const overall = attendance?.overall;
  const pct = overall?.percentage ?? null;

  return (
    <StudentSection
      title={t("Attendance Summary")}
      actionLabel={t("View attendance")}
      actionHref="/portal/student/attendance"
    >
      {loading ? (
        <StudentSkeleton rows={3} />
      ) : error ? (
        <StudentErrorState message={error} onRetry={onRetry} />
      ) : !overall || overall.recordedDays === 0 ? (
        <StudentEmptyState
          title="No attendance recorded yet"
          description="Daily attendance totals will appear once your school marks attendance."
        />
      ) : (
        <div className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-foreground text-[30px] leading-none font-semibold tracking-tight tabular-nums">
                {pct === null ? "—" : `${pct.toFixed(1)}%`}
              </p>
              <p className="text-muted-foreground mt-1 text-xs">
                {overall.recordedDays} recorded days
              </p>
            </div>
            {attendance?.todayStatus && attendance.todayStatus !== "NOT_MARKED" ? (
              <StatusIndicator
                label={`Today: ${attendance.todayStatus.replaceAll("_", " ").toLowerCase()}`}
                tone={
                  attendance.todayStatus === "PRESENT"
                    ? "success"
                    : attendance.todayStatus === "ABSENT"
                      ? "error"
                      : "warning"
                }
              />
            ) : null}
          </div>

          {pct !== null ? (
            <div
              role="progressbar"
              aria-valuenow={Math.round(pct)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Overall attendance ${pct.toFixed(1)} percent`}
              className="bg-muted h-2 w-full overflow-hidden rounded-full"
            >
              <div
                className="h-full rounded-full transition-[width]"
                style={{
                  width: `${Math.min(100, Math.max(0, pct))}%`,
                  backgroundColor:
                    pct >= 85
                      ? "var(--success)"
                      : pct >= 75
                        ? "var(--warning)"
                        : "var(--destructive)",
                }}
              />
            </div>
          ) : null}

          <dl className="border-border grid grid-cols-2 gap-x-4 gap-y-2 border-t pt-3 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">{t("Present days")}</dt>
              <dd className="text-foreground mt-0.5 text-sm font-semibold tabular-nums">
                {overall.presentDays}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("Absent days")}</dt>
              <dd className="text-foreground mt-0.5 text-sm font-semibold tabular-nums">
                {overall.absentDays}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("Approved leave")}</dt>
              <dd className="text-foreground mt-0.5 text-sm font-semibold tabular-nums">
                {overall.leaveDays}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("Late days")}</dt>
              <dd className="text-foreground mt-0.5 text-sm font-semibold tabular-nums">
                {overall.lateDays}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </StudentSection>
  );
}

export function UpcomingExamList({
  exams,
  todayIso,
  loading,
  error,
  onRetry,
}: {
  exams: DashboardExam[];
  todayIso: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const { t, locale } = useStudentT();
  const upcoming = exams.filter(isActiveOrUpcomingExam);

  const daysUntil = (dateIso: string) => {
    const a = new Date(`${todayIso}T12:00:00Z`).getTime();
    const b = new Date(`${dateIso.slice(0, 10)}T12:00:00Z`).getTime();
    if (Number.isNaN(a) || Number.isNaN(b)) return null;
    return Math.round((b - a) / 86_400_000);
  };

  return (
    <StudentSection
      title={t("Upcoming Examinations")}
      actionLabel={t("View exams")}
      actionHref="/portal/student/examinations"
    >
      {loading ? (
        <StudentSkeleton rows={3} />
      ) : error ? (
        <StudentErrorState message={error} onRetry={onRetry} />
      ) : upcoming.length === 0 ? (
        <StudentEmptyState
          title={t("No upcoming examinations")}
          description="Published examination dates and admit cards will appear here."
        />
      ) : (
        <ul className="divide-border divide-y" aria-label={t("Upcoming Examinations")}>
          {upcoming.slice(0, 4).map((exam) => {
            const firstPaper =
              exam.schedule.find((s) => s.examDate >= todayIso) ?? exam.schedule[0];
            const remaining = daysUntil(firstPaper?.examDate ?? exam.startDate);
            return (
              <li key={exam.id} className="space-y-1.5 py-3 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-foreground truncate text-sm font-medium">{exam.name}</p>
                    <p className="text-muted-foreground truncate text-xs">
                      {firstPaper
                        ? `${firstPaper.subjectName} · ${formatShortDate(firstPaper.examDate, locale)} · ${formatMinutesToTime(firstPaper.startMinute)}`
                        : `${formatShortDate(exam.startDate, locale)} – ${formatShortDate(exam.endDate, locale)}`}
                    </p>
                  </div>
                  <StatusIndicator
                    label={
                      exam.bucket === "ACTIVE"
                        ? "In progress"
                        : remaining === 0
                          ? "Today"
                          : remaining === 1
                            ? "Tomorrow"
                            : remaining != null && remaining > 1
                              ? `${remaining}d left`
                              : "Scheduled"
                    }
                    tone={exam.bucket === "ACTIVE" ? "warning" : "accent"}
                  />
                </div>
                {exam.admitCard ? (
                  <a
                    href={exam.admitCard.pdfUrl}
                    className="text-primary inline-flex items-center gap-1 text-xs font-medium hover:underline"
                  >
                    Download admit card
                    <ArrowRight className="size-3" aria-hidden="true" />
                  </a>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </StudentSection>
  );
}

export function AcademicPerformanceSummary({
  results,
  loading,
  error,
  onRetry,
}: {
  results: DashboardResult[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const { t, locale } = useStudentT();
  const latest = results[0] ?? null;
  const score = latest ? studentScore(latest) : null;

  return (
    <StudentSection
      title={t("Academic Performance")}
      meta={latest ? latest.examination.name : undefined}
      actionLabel={t("View results")}
      actionHref="/portal/student/results"
    >
      {loading ? (
        <StudentSkeleton rows={4} />
      ) : error ? (
        <StudentErrorState message={error} onRetry={onRetry} />
      ) : !latest ? (
        <StudentEmptyState
          title={t("No published results yet")}
          description="Published marks and report cards will appear after evaluation release."
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-foreground text-[28px] leading-none font-semibold tracking-tight tabular-nums">
                {score?.marks ? score.percentText : t(score?.label ?? "Pending Marks")}
              </p>
              <p className="text-muted-foreground mt-1 text-xs">
                {score?.marks ? `${score.marks} · ` : ""}
                {formatShortDate(latest.examination.startDate, locale)}
              </p>
            </div>
            {score?.grade ? (
              <StatusIndicator label={`${t("Grade")} ${score.grade}`} tone="accent" />
            ) : null}
          </div>

          {latest.subjectResults.length > 0 ? (
            <ul
              className="border-border space-y-2.5 border-t pt-3"
              aria-label={`Subject scores for ${latest.examination.name}`}
            >
              {latest.subjectResults.slice(0, 6).map((sr) => {
                const subjectScore = studentScore(sr);
                return (
                <li key={sr.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-foreground truncate font-medium">{sr.subject.name}</span>
                    <span className="text-muted-foreground shrink-0 tabular-nums">
                      {subjectScore.marks ?? t(subjectScore.label)}
                      {subjectScore.grade ? ` · ${subjectScore.grade}` : ""}
                    </span>
                  </div>
                  {subjectScore.progress !== null && (
                    <div className="bg-muted h-1.5 w-full overflow-hidden rounded-full" aria-hidden="true">
                      <div className="h-full rounded-full bg-primary" style={{width: `${subjectScore.progress*100}%`}} />
                    </div>
                  )}
                </li>
              );})}
            </ul>
          ) : null}
        </div>
      )}
    </StudentSection>
  );
}

export function AnnouncementList({
  notices,
  loading,
  error,
  onRetry,
}: {
  notices: DashboardNotice[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const { t, locale } = useStudentT();

  return (
    <StudentSection
      title={t("Notices & Updates")}
      actionLabel="View all"
      actionHref="/portal/account/notifications"
    >
      {loading ? (
        <StudentSkeleton rows={3} />
      ) : error ? (
        <StudentErrorState message={error} onRetry={onRetry} />
      ) : notices.length === 0 ? (
        <StudentEmptyState
          title={t("No notices right now")}
          description="School announcements and class notices will appear here."
        />
      ) : (
        <ul className="divide-border divide-y" aria-label={t("Notices & Updates")}>
          {notices.slice(0, 5).map((notice) => {
            const urgent =
              notice.priority.toUpperCase() === "HIGH" ||
              notice.priority.toUpperCase() === "URGENT";
            return (
              <li key={`${notice.source}-${notice.id}`} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-foreground truncate text-sm font-medium">{notice.title}</p>
                  {urgent ? <StatusIndicator label="Important" tone="warning" /> : null}
                </div>
                {notice.summary ? (
                  <p className="text-muted-foreground mt-0.5 line-clamp-2 text-xs">
                    {notice.summary}
                  </p>
                ) : null}
                <p className="text-muted-foreground mt-1 text-[11px]">
                  {formatShortDate(notice.publishedAt, locale)}
                  {notice.requiresAck && !notice.isAcknowledged
                    ? " · Acknowledgement requested"
                    : ""}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </StudentSection>
  );
}

export function StudentQuickActions() {
  const { canViewHomework, canViewExams, canViewResults } = useStudentAccess();
  const { t } = useStudentT();
  const actions = [
    { label: t("Digital ID"), href: "/portal/student/documents?tab=id-card", icon: IdCard },
    { label: t("Timetable"), href: "/portal/student/timetable", icon: CalendarDays },
    {
      visible: canViewHomework,
      label: t("Homework"),
      href: "/portal/student/homework",
      icon: ClipboardList,
    },
    { label: t("My Subjects"), href: "/portal/student/subjects", icon: BookOpen },
    {
      visible: canViewResults,
      label: t("Report Cards"),
      href: "/portal/student/results",
      icon: ReceiptText,
    },
    { label: t("My Documents"), href: "/portal/student/documents", icon: FileText },
    { label: t("Leave Request"), href: "/portal/account/requests", icon: MessageSquareText },
    {
      visible: canViewExams,
      label: t("Examinations"),
      href: "/portal/student/examinations",
      icon: Award,
    },
  ];

  return (
    <StudentSection title={t("Quick Access")}>
      <div className="flex flex-wrap gap-2">
        {actions
          .filter((action) => action.visible !== false)
          .map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href + action.label}
                href={action.href}
                className="border-border bg-background text-foreground hover:border-primary/40 focus-visible:ring-ring inline-flex min-h-9 items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors hover:bg-[var(--accent)]/60 focus-visible:ring-2 focus-visible:outline-none"
              >
                <Icon className="text-muted-foreground size-3.5" aria-hidden="true" />
                <span>{action.label}</span>
              </Link>
            );
          })}
      </div>
    </StudentSection>
  );
}
