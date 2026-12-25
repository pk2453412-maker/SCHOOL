import type { QueryClient } from "@tanstack/react-query";
import type { MobileBootstrapPayload } from "@arclivo/api-client";

export function getVpLocalClockInTimezone(timezone: string, referenceDate = new Date()) {
  try {
    const dateParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(referenceDate);
    const datePart = (type: "year" | "month" | "day") =>
      dateParts.find((part) => part.type === type)?.value ?? "00";
    const dateIso = `${datePart("year")}-${datePart("month")}-${datePart("day")}`;
    const timeParts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(referenceDate);
    const timePart = (type: "hour" | "minute") => {
      const value = Number(timeParts.find((part) => part.type === type)?.value ?? "0");
      return type === "hour" ? value % 24 : value;
    };
    return {
      dateIso,
      minutesOfDay: timePart("hour") * 60 + timePart("minute"),
    };
  } catch {
    return {
      dateIso: referenceDate.toISOString().slice(0, 10),
      minutesOfDay: referenceDate.getUTCHours() * 60 + referenceDate.getUTCMinutes(),
    };
  }
}

export interface VicePrincipalDashboardPayload {
  timezone?: string;
  todayIso?: string;
  currentTimeMinutes?: number;
  isWorkingDay?: boolean;
  shifts?: Array<{ id: string; name: string; start_time: string; end_time: string }>;
  dashboard: {
    widgets?: Array<{
      widgetKey: string;
      metric?: { status: string; value?: number; displayValue?: string };
    }>;
  } | null;
  attendanceSummary: {
    studentAttendance?: {
      presentCount?: number;
      absentCount?: number;
      totalRecords?: number;
      percentage?: { value?: number | null };
    };
    staffAttendance?: {
      presentCount?: number;
      onLeaveCount?: number;
      totalRecords?: number;
    };
  } | null;
  totalStudentsCount?: number | null;
  totalTeachersCount?: number;
  presentTeachersCount?: number;
  scheduledClassesToday: number;
  activeSubstitutionsCount?: number;
  absentTeachersCount: number;
  uncoveredSlotsCount: number;
  absentTeachers: Array<{
    employeeId?: string;
    displayName?: string;
    employeeName?: string;
    status?: string;
  }>;
  dailySlots?: DailyTimetableSlot[];
  upcomingExams: Array<{
    id: string;
    name: string;
    status: string;
    startDate?: string | null;
  }>;
  upcomingEventsCount: number;
  upcomingEvents?: Array<{
    id: string;
    title: string;
    startAt?: string;
    category?: string;
  }>;
  homeworkCount: number;
  homeworkPendingGradingCount?: number;
  pendingLessonPlansCount: number;
  workloadSummary: {
    teacherCount?: number;
    overloadedTeachers?: number;
  } | null;
  pendingApprovalsCount: number;
  pendingApprovals: Array<{
    id: string;
    category: string;
    title: string;
    description: string;
    priority: string;
  }>;
  announcements: Array<{ id: string; title: string; summary?: string | null }>;
}

export interface DailyTimetableSlot {
  id: string;
  branch_id?: string;
  timetable_id: string;
  version_id: string;
  start_time: string;
  end_time: string;
  subject_name: string;
  class_name: string;
  section_name: string | null;
  teacher_name: string;
  room_code?: string | null;
  activeOverride?: {
    id?: string;
    override_type: string;
    substitute_teacher_name: string | null;
    reason: string;
    status?: string;
  } | null;
}

export interface SubstituteCandidate {
  employeeId: string;
  displayName: string;
  score?: number;
  subjectQualified?: boolean;
  reason?: string;
  rejectionReason?: string | null;
  dailyScheduledCount?: number;
  weeklyScheduledCount?: number;
}

export interface TeacherDirectoryRow {
  id: string;
  employee_code?: string;
  employeeCode?: string;
  display_name?: string;
  displayName?: string;
  fullName?: string;
  department_name?: string | null;
  designation_name?: string | null;
  is_teacher?: boolean;
  status?: string;
}

export interface InvigilatorDutyRow {
  id: string;
  employeeId?: string;
  employeeName?: string;
  employee?: { displayName?: string; fullName?: string } | null;
  scheduleId?: string;
  examName?: string;
  subjectName?: string;
  roomName?: string;
  roomCode?: string;
  examDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  role?: string;
  status?: string;
}

export interface DepartmentRow {
  id: string;
  name: string;
  code?: string | null;
  description?: string | null;
  isActive?: boolean;
  headName?: string | null;
  employeeCount?: number;
}

export interface NeedsAttentionItem {
  id: string;
  title: string;
  subtitle: string;
  tone: "error" | "warning" | "accent";
  route: string;
}

export function isVicePrincipalAuthorized(
  bootstrap: MobileBootstrapPayload | null | undefined,
): boolean {
  if (!bootstrap) return false;
  if (!bootstrap.workspaces.availableRoles.includes("ADMIN")) return false;
  const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
  const roleNames = new Set(
    (bootstrap.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()),
  );
  return (
    roleKeys.has("VICE_PRINCIPAL") ||
    roleNames.has("VICE PRINCIPAL") ||
    roleKeys.has("PRINCIPAL") ||
    roleNames.has("PRINCIPAL") ||
    roleKeys.has("SCHOOL_OWNER") ||
    roleNames.has("SCHOOL OWNER") ||
    roleKeys.has("SCHOOL_ADMIN") ||
    roleNames.has("SCHOOL ADMIN")
  );
}

export function isPureVicePrincipalRole(
  bootstrap: MobileBootstrapPayload | null | undefined,
): boolean {
  if (!bootstrap) return false;
  const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
  const roleNames = new Set(
    (bootstrap.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()),
  );
  const hasHigher =
    roleKeys.has("SCHOOL_OWNER") ||
    roleNames.has("SCHOOL OWNER") ||
    roleKeys.has("SCHOOL_ADMIN") ||
    roleNames.has("SCHOOL ADMIN") ||
    roleKeys.has("BRANCH_ADMIN") ||
    roleNames.has("BRANCH ADMIN") ||
    roleKeys.has("PRINCIPAL") ||
    roleNames.has("PRINCIPAL");
  if (hasHigher) return false;
  return roleKeys.has("VICE_PRINCIPAL") || roleNames.has("VICE PRINCIPAL");
}

export function hasVpPermission(
  bootstrap: MobileBootstrapPayload | null | undefined,
  ...perms: string[]
): boolean {
  if (!bootstrap) return false;
  const set = new Set(bootstrap.capabilities.permissions ?? []);
  return perms.some((p) => set.has(p));
}

export function invalidateVicePrincipal(queryClient: QueryClient): void {
  const prefixes = [
    "vp-dashboard",
    "vp-daily-timetable",
    "vp-staff-attendance",
    "vp-subs-daily",
    "vp-teachers",
    "vp-students",
    "vp-syllabus",
    "vp-exams",
    "vp-invigilators",
    "vp-departments",
  ];
  for (const key of prefixes) {
    void queryClient.invalidateQueries({ queryKey: [key] });
  }
}

export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":");
  const hours = Number.parseInt(h ?? "0", 10);
  const mins = Number.parseInt(m ?? "0", 10);
  if (!Number.isFinite(hours) || !Number.isFinite(mins)) return -1;
  return hours * 60 + mins;
}

export function classifyDailySlots(
  slots: DailyTimetableSlot[],
  nowMinutes: number,
): { current: DailyTimetableSlot[]; upcoming: DailyTimetableSlot[]; completed: DailyTimetableSlot[] } {
  const current: DailyTimetableSlot[] = [];
  const upcoming: DailyTimetableSlot[] = [];
  const completed: DailyTimetableSlot[] = [];
  for (const slot of slots) {
    const start = parseTimeToMinutes(slot.start_time);
    const end = parseTimeToMinutes(slot.end_time);
    if (start < 0 || end < 0) {
      upcoming.push(slot);
    } else if (nowMinutes >= start && nowMinutes < end) {
      current.push(slot);
    } else if (nowMinutes < start) {
      upcoming.push(slot);
    } else {
      completed.push(slot);
    }
  }
  return { current, upcoming, completed };
}

export function buildNeedsAttentionItems(
  data: VicePrincipalDashboardPayload | undefined,
  opts: {
    canManageSubstitutes: boolean;
    canViewHomeworkPlans: boolean;
    canViewApprovals: boolean;
    canViewAcademics: boolean;
    canViewExams: boolean;
  },
): NeedsAttentionItem[] {
  if (!data) return [];
  const items: NeedsAttentionItem[] = [];

  if (data.uncoveredSlotsCount > 0 && opts.canManageSubstitutes) {
    items.push({
      id: "uncovered-slots",
      title: `${data.uncoveredSlotsCount} uncovered period(s)`,
      subtitle: "Absent teacher slots need substitute assignment",
      tone: "error",
      route: "/(vice-principal)/substitutions",
    });
  }

  if (data.absentTeachersCount > 0) {
    items.push({
      id: "absent-teachers",
      title: `${data.absentTeachersCount} absent teacher(s)`,
      subtitle: data.absentTeachers
        .slice(0, 2)
        .map((t) => t.displayName ?? t.employeeName ?? "Teacher")
        .join(", "),
      tone: "warning",
      route: opts.canManageSubstitutes
        ? "/(vice-principal)/substitutions"
        : "/(vice-principal)/teachers",
    });
  }

  if (data.pendingLessonPlansCount > 0 && opts.canViewHomeworkPlans) {
    items.push({
      id: "pending-lesson-plans",
      title: `${data.pendingLessonPlansCount} pending lesson plan(s)`,
      subtitle: "Review teacher submissions or request revision",
      tone: "warning",
      route: "/(leadership)/academics/homework-plans",
    });
  }

  if ((data.homeworkPendingGradingCount ?? 0) > 0 && opts.canViewHomeworkPlans) {
    items.push({
      id: "homework-grading",
      title: `${data.homeworkPendingGradingCount} homework submission(s) awaiting review`,
      subtitle: "Check pending teacher evaluations",
      tone: "accent",
      route: "/(leadership)/academics/homework-plans",
    });
  }

  const overloaded = data.workloadSummary?.overloadedTeachers ?? 0;
  if (overloaded > 0 && opts.canViewAcademics) {
    items.push({
      id: "overloaded-teachers",
      title: `${overloaded} overloaded teacher(s)`,
      subtitle: "Review weekly teaching load balance",
      tone: "warning",
      route: "/(leadership)/academics/workload",
    });
  }

  if (data.pendingApprovalsCount > 0 && opts.canViewApprovals) {
    items.push({
      id: "pending-approvals",
      title: `${data.pendingApprovalsCount} pending approval(s)`,
      subtitle: "Leave, attendance corrections & tasks",
      tone: "accent",
      route: "/(vice-principal)/approvals",
    });
  }

  if (data.upcomingExams.length > 0 && opts.canViewExams) {
    items.push({
      id: "upcoming-exams",
      title: `${data.upcomingExams.length} upcoming exam(s)`,
      subtitle: "Monitor preparation & invigilation duties",
      tone: "accent",
      route: "/(vice-principal)/exams",
    });
  }

  return items;
}

export function offsetDateIso(baseIso: string, daysDelta: number): string {
  const dt = new Date(`${baseIso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + daysDelta);
  return dt.toISOString().slice(0, 10);
}

export function splitSubstituteCandidates(raw: SubstituteCandidate[]): {
  eligible: SubstituteCandidate[];
  unavailable: SubstituteCandidate[];
} {
  const eligible: SubstituteCandidate[] = [];
  const unavailable: SubstituteCandidate[] = [];
  for (const c of raw) {
    if (c.rejectionReason) {
      unavailable.push(c);
    } else {
      eligible.push(c);
    }
  }
  return { eligible, unavailable };
}

export function formatAttendanceMetric(
  stuAtt:
    | {
        presentCount?: number;
        totalRecords?: number;
        percentage?: { value?: number | null };
      }
    | undefined,
): string {
  if (typeof stuAtt?.percentage?.value === "number") {
    return `${Math.round(stuAtt.percentage.value)}%`;
  }
  if (stuAtt?.totalRecords && stuAtt.totalRecords > 0) {
    return `${stuAtt.presentCount ?? 0}/${stuAtt.totalRecords}`;
  }
  return "—";
}
