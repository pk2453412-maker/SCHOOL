"use client";

import Link from "next/link";
import {
  ArrowRight,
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
import {
  formatMinutesToTime,
  formatShortDate,
  formatStudentTime,
} from "./student-portal-config";
import {
  StatusIndicator,
  StudentEmptyState,
  StudentErrorState,
  StudentSection,
  StudentSkeleton,
  useStudentT,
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
      <div data-slot="surface" className="rounded-[10px] border border-border bg-card p-5">
        <div className="space-y-3" aria-busy="true">
          <div className="h-3.5 w-24 animate-pulse rounded bg-muted" />
          <div className="h-6 w-56 animate-pulse rounded bg-muted" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded bg-muted" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div data-slot="surface" className="rounded-[10px] border border-border bg-card p-5">
        <StudentErrorState message={error} onRetry={onRetry} />
      </div>
    );
  }

  const teachingSlots = (timetable?.slots ?? []).filter(
    (s) => !s.isBreak && s.activeOverride?.overrideType !== "CANCELLED",
  );
  const currentSlot = teachingSlots.find((s) => s.isCurrentPeriod);
  const nowMinutes = timetable?.currentMinutesOfDay ?? 0;
  const nextSlot = teachingSlots.find((s) => s.startMinute > nowMinutes);
  const activeSlot = currentSlot ?? nextSlot ?? null;

  const isHoliday = Boolean(timetable?.isHoliday);
  const isWeekend = Boolean(timetable?.isWeekend);

  let statusText = t("Next Class");
  if (isHoliday) statusText = "Holiday";
  else if (isWeekend) statusText = "Weekend";
  else if (currentSlot) statusText = t("Current period");
  else if (teachingSlots.length > 0 && !nextSlot) statusText = "Day complete";

  return (
    <section
      aria-label={t("Next Class")}
      data-slot="surface"
      className="rounded-[10px] border border-border bg-card p-4 sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusIndicator
              label={statusText}
              tone={currentSlot ? "success" : nextSlot ? "accent" : "neutral"}
            />
            {activeSlot ? (
              <span className="tabular-nums text-xs font-medium text-muted-foreground">
                {formatStudentTime(activeSlot.startTime)} – {formatStudentTime(activeSlot.endTime)}
              </span>
            ) : null}
          </div>

          {activeSlot ? (
            <>
              <h2 className="truncate text-xl font-semibold tracking-tight text-foreground sm:text-[22px]">
                {activeSlot.subjectName}
              </h2>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground sm:text-[13px]">
                {activeSlot.teacherName ? (
                  <span className="inline-flex items-center gap-1.5">
                    <User className="size-3.5 shrink-0" aria-hidden="true" />
                    {activeSlot.teacherName}
                  </span>
                ) : null}
                {activeSlot.roomName || activeSlot.roomCode ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                    {activeSlot.roomName ?? activeSlot.roomCode}
                  </span>
                ) : null}
                {activeSlot.activeOverride?.overrideType === "SUBSTITUTE" ? (
                  <span className="font-medium text-[var(--warning)]">Substitute teacher</span>
                ) : null}
              </div>
            </>
          ) : isHoliday ? (
            <>
              <h2 className="text-lg font-semibold text-foreground">
                {timetable?.holidayTitle ?? "School closed today"}
              </h2>
              <p className="text-sm text-muted-foreground">
                No regular classes scheduled today.
              </p>
            </>
          ) : isWeekend ? (
            <>
              <h2 className="text-lg font-semibold text-foreground">No classes scheduled today</h2>
              <p className="text-sm text-muted-foreground">
                Review upcoming homework or check next week’s timetable.
              </p>
            </>
          ) : teachingSlots.length > 0 ? (
            <>
              <h2 className="text-lg font-semibold text-foreground">Classes finished for today</h2>
              <p className="text-sm text-muted-foreground">
                {teachingSlots.length} {teachingSlots.length === 1 ? "class" : "classes"} completed on today’s schedule.
              </p>
            </>
          ) : (
            <>
              <h2 className="text-lg font-semibold text-foreground">{t("No classes today")}</h2>
              <p className="text-sm text-muted-foreground">
                Your school has not published a class schedule for today.
              </p>
            </>
          )}
        </div>

        <Link
          href="/portal/student/timetable"
          className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:text-sm"
        >
          <Clock3 className="size-4 text-muted-foreground" aria-hidden="true" />
          {t("View full timetable")}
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
  const slots = timetable?.slots ?? [];
  const teachingCount = slots.filter((s) => !s.isBreak).length;

  return (
    <StudentSection
      title={t("Today's Schedule")}
      meta={
        loading || error
          ? undefined
          : teachingCount > 0
            ? `${teachingCount} ${teachingCount === 1 ? "period" : "periods"}`
            : undefined
      }
      actionLabel={t("View full timetable")}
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
        <ol className="divide-y divide-border" aria-label={t("Today's Schedule")}>
          {slots.map((slot) => {
            const cancelled = slot.activeOverride?.overrideType === "CANCELLED";
            if (slot.isBreak) {
              return (
                <li
                  key={slot.id}
                  className="flex items-center justify-between gap-3 py-2 text-xs text-muted-foreground"
                >
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums w-28 shrink-0 font-medium">
                      {formatStudentTime(slot.startTime)}
                    </span>
                    <span className="italic">{slot.subjectName}</span>
                  </div>
                  <span className="tabular-nums shrink-0">{formatStudentTime(slot.endTime)}</span>
                </li>
              );
            }
            return (
              <li
                key={slot.id}
                className={`flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0 ${
                  slot.isCurrentPeriod ? "-mx-2 rounded-md bg-[var(--accent)]/60 px-2" : ""
                }`}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="tabular-nums w-20 shrink-0 pt-0.5 text-xs">
                    <p className="font-semibold text-foreground">{formatStudentTime(slot.startTime)}</p>
                    <p className="text-muted-foreground">{formatStudentTime(slot.endTime)}</p>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: slot.colorHex || "var(--primary)" }}
                      />
                      <p
                        className={`truncate text-sm font-medium ${
                          cancelled ? "text-muted-foreground line-through" : "text-foreground"
                        }`}
                      >
                        {slot.subjectName}
                      </p>
                    </div>
                    <p className="mt-0.5 truncate pl-4 text-xs text-muted-foreground">
                      {[slot.teacherName, slot.roomName ?? slot.roomCode].filter(Boolean).join(" · ") ||
                        slot.periodLabel}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 pt-0.5">
                  {cancelled ? (
                    <StatusIndicator label="Cancelled" tone="error" />
                  ) : slot.isCurrentPeriod ? (
                    <StatusIndicator label="Now" tone="success" />
                  ) : slot.activeOverride?.overrideType === "SUBSTITUTE" ? (
                    <StatusIndicator label="Sub" tone="warning" />
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </StudentSection>
  );
}

export function classifyAssignmentStatus(
  assignment: DashboardAssignment,
  todayIso: string,
): "OVERDUE" | "DUE_TODAY" | "UPCOMING" | "SUBMITTED" | "REVIEWED" | "RETURNED" {
  const latest = assignment.submissions?.[0];
  if (latest) {
    const st = latest.status.toUpperCase();
    if (st === "RETURNED" || st === "RESUBMISSION_REQUIRED") return "RETURNED";
    if (st === "GRADED" || st === "REVIEWED" || latest.grade) return "REVIEWED";
    if (st === "SUBMITTED" || st === "LATE_SUBMITTED") return "SUBMITTED";
  }
  if (assignment.dueAt) {
    const dueDate = assignment.dueAt.slice(0, 10);
    if (dueDate < todayIso) return "OVERDUE";
    if (dueDate === todayIso) return "DUE_TODAY";
  }
  return "UPCOMING";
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

  const bucketed = assignments
    .map((item) => ({ item, state: classifyAssignmentStatus(item, todayIso) }))
    .filter(({ state }) => state === "OVERDUE" || state === "DUE_TODAY" || state === "UPCOMING" || state === "RETURNED")
    .sort((a, b) => {
      const rank = { OVERDUE: 0, RETURNED: 1, DUE_TODAY: 2, UPCOMING: 3 } as const;
      const diff = (rank[a.state as keyof typeof rank] ?? 9) - (rank[b.state as keyof typeof rank] ?? 9);
      if (diff !== 0) return diff;
      return (a.item.dueAt ?? "9999").localeCompare(b.item.dueAt ?? "9999");
    });

  const toneForState = (state: ReturnType<typeof classifyAssignmentStatus>) => {
    if (state === "OVERDUE") return "error" as const;
    if (state === "RETURNED") return "warning" as const;
    if (state === "DUE_TODAY") return "warning" as const;
    return "neutral" as const;
  };

  const labelForState = (state: ReturnType<typeof classifyAssignmentStatus>) => {
    if (state === "OVERDUE") return t("Overdue");
    if (state === "RETURNED") return t("Returned");
    if (state === "DUE_TODAY") return t("Due today");
    return t("Upcoming");
  };

  return (
    <StudentSection
      title={t("Homework Due")}
      meta={
        loading || error
          ? undefined
          : bucketed.length > 0
            ? `${bucketed.length} pending`
            : t("All caught up")
      }
      actionLabel={t("View all homework")}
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
        <ul className="divide-y divide-border" aria-label={t("Homework Due")}>
          {bucketed.slice(0, 6).map(({ item, state }) => (
            <li key={item.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <Link
                  href="/portal/student/homework"
                  className="block truncate text-sm font-medium text-foreground hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none rounded-sm"
                >
                  {item.title}
                </Link>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {[
                    item.subject?.name,
                    item.dueAt ? `Due ${formatShortDate(item.dueAt, locale)}` : "No due date",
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
              <p className="tabular-nums text-[30px] leading-none font-semibold tracking-tight text-foreground">
                {pct === null ? "—" : `${pct.toFixed(1)}%`}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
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
              className="h-2 w-full overflow-hidden rounded-full bg-muted"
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

          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border pt-3 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">{t("Present days")}</dt>
              <dd className="tabular-nums mt-0.5 text-sm font-semibold text-foreground">
                {overall.presentDays}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("Absent days")}</dt>
              <dd className="tabular-nums mt-0.5 text-sm font-semibold text-foreground">
                {overall.absentDays}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("Approved leave")}</dt>
              <dd className="tabular-nums mt-0.5 text-sm font-semibold text-foreground">
                {overall.leaveDays}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("Late days")}</dt>
              <dd className="tabular-nums mt-0.5 text-sm font-semibold text-foreground">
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
  const upcoming = exams.filter((e) => e.bucket === "ACTIVE" || e.bucket === "UPCOMING");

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
        <ul className="divide-y divide-border" aria-label={t("Upcoming Examinations")}>
          {upcoming.slice(0, 4).map((exam) => {
            const firstPaper = exam.schedule.find((s) => s.examDate >= todayIso) ?? exam.schedule[0];
            const remaining = daysUntil(firstPaper?.examDate ?? exam.startDate);
            return (
              <li key={exam.id} className="space-y-1.5 py-3 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{exam.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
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
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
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
              <p className="tabular-nums text-[28px] leading-none font-semibold tracking-tight text-foreground">
                {latest.percentage.toFixed(1)}%
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {latest.obtainedMarksTotal} / {latest.maxMarksTotal} marks ·{" "}
                {formatShortDate(latest.examination.startDate, locale)}
              </p>
            </div>
            {latest.overallGrade ? (
              <StatusIndicator label={`Grade ${latest.overallGrade}`} tone="success" />
            ) : null}
          </div>

          {latest.subjectResults.length > 0 ? (
            <ul
              className="space-y-2.5 border-t border-border pt-3"
              aria-label={`Subject scores for ${latest.examination.name}`}
            >
              {latest.subjectResults.slice(0, 6).map((sr) => (
                <li key={sr.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-foreground">{sr.subject.name}</span>
                    <span className="tabular-nums shrink-0 text-muted-foreground">
                      {sr.obtainedMarks}/{sr.maxMarks}
                      {sr.grade ? ` · ${sr.grade}` : ""}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.max(0, sr.percentage))}%`,
                        backgroundColor: sr.subject.colorHex || "var(--primary)",
                      }}
                    />
                  </div>
                </li>
              ))}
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
        <ul className="divide-y divide-border" aria-label={t("Notices & Updates")}>
          {notices.slice(0, 5).map((notice) => {
            const urgent =
              notice.priority.toUpperCase() === "HIGH" ||
              notice.priority.toUpperCase() === "URGENT";
            return (
              <li key={`${notice.source}-${notice.id}`} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate text-sm font-medium text-foreground">{notice.title}</p>
                  {urgent ? (
                    <StatusIndicator label="Important" tone="warning" />
                  ) : null}
                </div>
                {notice.summary ? (
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                    {notice.summary}
                  </p>
                ) : null}
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {formatShortDate(notice.publishedAt, locale)}
                  {notice.requiresAck && !notice.isAcknowledged ? " · Acknowledgement requested" : ""}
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
  const { t } = useStudentT();
  const actions = [
    { label: t("Digital ID"), href: "/portal/student/documents?tab=id-card", icon: IdCard },
    { label: t("Timetable"), href: "/portal/student/timetable", icon: CalendarDays },
    { label: t("Homework"), href: "/portal/student/homework", icon: ClipboardList },
    { label: t("My Subjects"), href: "/portal/student/subjects", icon: BookOpen },
    { label: t("Report Cards"), href: "/portal/student/results", icon: ReceiptText },
    { label: t("My Documents"), href: "/portal/student/documents", icon: FileText },
    { label: t("Leave Request"), href: "/portal/account/requests", icon: MessageSquareText },
    { label: t("Examinations"), href: "/portal/student/examinations", icon: Award },
  ];

  return (
    <StudentSection title={t("Quick Access")}>
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href + action.label}
              href={action.href}
              className="inline-flex min-h-9 items-center gap-2 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-[var(--accent)]/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>{action.label}</span>
            </Link>
          );
        })}
      </div>
    </StudentSection>
  );
}
