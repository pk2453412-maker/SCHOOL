"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, BookOpen, CalendarDays, CalendarRange, ChevronRight,
  ClipboardList, GraduationCap, Megaphone, Users, Wallet, type LucideIcon,
} from "lucide-react";
import { DashboardGrid } from "@/features/dashboard-widgets/DashboardGrid";
import { QuickActionGrid } from "@/features/dashboard-widgets/QuickActionGrid";
import type { ClientSchoolWorkspaceData } from "@/features/workspace/workspace-types";
import type { DashboardPayload } from "@/server/dashboard/dashboard.service";
import { ApprovalMenu, usePrincipalView } from "./PrincipalWebsite";
import styles from "./principal-website.module.css";

const shortcuts = [
  ["/portal/timetable", "Timetable", CalendarDays],
  ["/portal/announcements", "Notices", Megaphone],
  ["/portal/examinations", "Exams", ClipboardList],
  ["/portal/calendar", "Calendar", CalendarRange],
  ["/portal/lms/syllabus", "Syllabus", BookOpen],
  ["/portal/finance", "Finance", Wallet],
] as const;

function AttendanceRing({ rate, caption }: { rate?: number; caption: string }) {
  return (
    <div className={styles.ring}>
      <svg viewBox="0 0 180 180" aria-hidden="true">
        <g fill="none" strokeWidth="16" transform="rotate(-90 90 90)">
          <circle cx="90" cy="90" r="79" stroke={rate == null ? "#ffffff30" : "#ffb692"} />
          {rate != null && (
            <circle cx="90" cy="90" r="79" pathLength="100" stroke="#caf786" strokeDasharray={`${rate} 100`} />
          )}
        </g>
      </svg>
      <strong>{rate == null ? "—" : <>{rate}<span>%</span></>}</strong>
      <small>{caption}</small>
    </div>
  );
}

function Metric({ icon: Icon, title, children, href, note }: {
  icon: LucideIcon; title: string; children: ReactNode; href: string; note: string;
}) {
  return (
    <Link href={href} className={styles.metric}>
      <span><Icon size={18} aria-hidden />{title}<ArrowUpRight size={16} aria-hidden /></span>
      {children}
      <small>{note}</small>
    </Link>
  );
}

function Task({ count, title, note, tone }: {
  count?: number; title: string; note: string; tone: string;
}) {
  return (
    <>
      <span className={tone}>{count ?? "—"}</span>
      <span><strong>{title}</strong><small>{note}</small></span>
      <ChevronRight size={16} aria-hidden />
    </>
  );
}

export function PrincipalDashboard({ workspace, payload, controls, loading }: {
  workspace: ClientSchoolWorkspaceData;
  payload: DashboardPayload;
  controls: ReactNode;
  loading: boolean;
}) {
  const view = usePrincipalView();
  if (!view) return null;
  const { routes, openMenu, overview, collection } = view;
  const widget = (key: string) => payload.widgets.find((w) => w.visible && w.widgetKey === key);
  const metric = (key: string) => {
    const result = widget(key)?.metric;
    return result?.status === "AVAILABLE" ? result : undefined;
  };
  const attendance = widget("attendance.student_today");
  const student = overview?.attendanceSummary?.studentAttendance;
  const daily = student?.percentage;
  const rate = daily ? daily.percentage : metric("attendance.student_today")?.value;
  const today = new Intl.DateTimeFormat("en-IN", {
    weekday: view.compact ? "short" : "long", day: "numeric", month: view.compact ? "short" : "long",
    year: view.compact ? undefined : "numeric", timeZone: payload.dateRange.timezone,
  }).format(new Date());
  const fmt = (n?: number) => n == null ? "—" : n.toLocaleString("en-IN");
  const slots = overview?.uncoveredSlotsCount;
  const schedule = routes.has("/portal/academics/timetables/daily") ? "/portal/academics/timetables/daily" : "/portal/timetable";
  const staff = routes.has("/portal/teacher-attendance") ? "/portal/teacher-attendance" : "/portal/staff-attendance";
  const hasAbsence = workspace.context.permissions.includes("attendance.view") && routes.has(staff);
  const plans = routes.has("/portal/lms/lesson-plans");
  const teachers = metric("hr.teacher_count");
  const students = metric("students.active_total");
  const links = shortcuts.filter(([href]) => href === "/portal/lms/syllabus"
    ? routes.has("/portal/lms") && workspace.context.permissions.some((key) => key === "school.lms.view" || key === "curriculum.view")
    : routes.has(href)).slice(0, view.compact ? 4 : shortcuts.length);
  const showToday = !workspace.isHistoricalSessionViewing && workspace.context.schoolStatus !== "SUSPENDED";

  return (
    <div className={styles.dashboard}>
      <div className={styles.heading}>
        <h1>{showToday ? "Today at school" : "School dashboard"}</h1>
        <span><CalendarDays size={17} aria-hidden />{today}</span>
      </div>

      {showToday && (
        <>
          <div className={styles.lead} aria-busy={view.loading}>
            {attendance && (
              <section className={styles.attendance} aria-label="Student attendance">
                <div className={styles.heading}>
                  <h2>Student attendance</h2>
                  {routes.has("/portal/attendance") && (
                    <Link href="/portal/attendance" className={styles.jump} aria-label="Open attendance">
                      <ArrowUpRight size={18} aria-hidden />
                    </Link>
                  )}
                </div>
                <div className={styles.attendanceBody}>
                  <AttendanceRing rate={rate} caption={daily?.markedDays != null
                    ? `${fmt(daily.markedDays)} marked` : rate == null ? "Unavailable" : "Attendance"} />
                  <div className={styles.figures}>
                    {student ? (
                      <>
                        <div>Present<b>{fmt(student.presentCount)}</b></div>
                        <div>Absent<b>{fmt(student.absentCount)}</b></div>
                        <div>Unmarked<b>{fmt(daily?.unmarkedDays)}</b></div>
                      </>
                    ) : (
                      <p>{attendance.metric.status === "AVAILABLE" ? attendance.metric.subtitle : attendance.metric.reason}</p>
                    )}
                    {students && <div className={styles.total}>Total students<b>{fmt(students.value)}</b></div>}
                  </div>
                </div>
              </section>
            )}
            <section className={styles.tasks}>
              <div className={styles.heading}>
                <h2>Action centre</h2>
                {routes.has("/portal/tasks") && <Link href="/portal/tasks">My tasks <ArrowUpRight size={15} aria-hidden /></Link>}
              </div>
              <ApprovalMenu className={styles.task}>
                <Task title="Pending approvals" tone={styles.amber} count={overview?.pendingApprovalsCount} note="Review requests" />
              </ApprovalMenu>
              {hasAbsence && (
                <Link className={styles.task} href={routes.has(schedule) ? schedule : staff}>
                  <Task title="Absent teachers" tone={styles.rose} count={overview?.absentTeachersCount}
                    note={slots != null && routes.has(schedule) ? `${slots} ${slots === 1 ? "period" : "periods"} uncovered` : "View attendance"} />
                </Link>
              )}
              {plans && (
                <Link className={styles.task} href="/portal/lms/lesson-plans">
                  <Task title="Lesson plans" tone={styles.violet} count={overview?.pendingLessonPlansCount} note="Waiting for review" />
                </Link>
              )}
              {!plans && routes.has("/portal/attendance") && widget("attendance.pending_submissions") && (
                <Link className={styles.task} href="/portal/attendance">
                  <Task title="Attendance submissions" tone={styles.violet} count={metric("attendance.pending_submissions")?.value} note="Draft registers" />
                </Link>
              )}
            </section>
          </div>
          <div className={styles.metrics}>
            {routes.has("/portal/finance") && (
              <Metric icon={Wallet} title="Fees collected" href="/portal/finance" note="View finance">
                <strong>{collection == null ? "—" : `${collection}%`}</strong>
                {collection != null && <div className={styles.track}><div style={{ width: `${collection}%` }} /></div>}
              </Metric>
            )}
            {routes.has(schedule) && (
              <Metric icon={CalendarDays} title="Classes today" href={schedule} note="View timetable">
                <strong>{fmt(overview?.scheduledClassesToday)} <span>periods</span></strong>
              </Metric>
            )}
            {teachers && routes.has("/portal/teachers") && (
              <Metric icon={Users} title="Teachers" href="/portal/teachers"
                note={hasAbsence && overview ? `${overview.absentTeachersCount} absent or on leave` : "View teachers"}>
                <strong>{fmt(teachers.value)}</strong>
              </Metric>
            )}
            {!routes.has("/portal/finance") && students && routes.has("/portal/students") && (
              <Metric icon={GraduationCap} title="Students" href="/portal/students" note="View student directory">
                <strong>{fmt(students.value)}</strong>
              </Metric>
            )}
          </div>
        </>
      )}
      {links.length > 0 && (
        <section>
          <div className={styles.heading}>
            <h2>Quick access</h2>
            <button type="button" onClick={openMenu}>View all <ArrowRight size={15} aria-hidden /></button>
          </div>
          <div className={styles.shortcuts}>
            {links.map(([href, label, Icon]) => <Link key={href} href={href}><Icon size={18} aria-hidden />{label}</Link>)}
          </div>
        </section>
      )}
      <section className={styles.details}>
        <div className={styles.heading}><h2>School overview</h2>{controls}</div>
        {loading && <p role="status">Refreshing authorized metrics…</p>}
        <DashboardGrid widgets={payload.widgets} dateLabel={payload.dateRange.label} />
        <QuickActionGrid actions={payload.quickActions} />
      </section>
    </div>
  );
}
