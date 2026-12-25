import type { QueryClient } from "@tanstack/react-query";
import type { MobileBootstrapPayload } from "@arclivo/api-client";
import { getSchoolDateIso } from "@arclivo/operations/front-office";

export function getSchoolTodayIso(timeZone?: string | null, referenceDate = new Date()): string {
  const tz = timeZone?.trim() || "Asia/Kolkata";
  return getSchoolDateIso(referenceDate, tz) || referenceDate.toISOString().slice(0, 10);
}

export function getSchoolMinutesOfDay(timeZone?: string | null, referenceDate = new Date()): number {
  const tz = timeZone?.trim() || "Asia/Kolkata";
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(referenceDate);
    const map = new Map(parts.map((p) => [p.type, p.value]));
    const hour = Number.parseInt(map.get("hour") ?? "", 10);
    const minute = Number.parseInt(map.get("minute") ?? "", 10);
    if (Number.isFinite(hour) && Number.isFinite(minute)) return hour * 60 + minute;
  } catch {
    // Fallback below if timezone identifier is invalid
  }
  return referenceDate.getHours() * 60 + referenceDate.getMinutes();
}

export interface CoordinatorDashboardPayload {
  timezone?: string;
  todayIso?: string;
  currentTimeMinutes?: number;
  counts?: {
    totalClasses?: number;
    activeSections?: number;
    totalSubjects?: number;
    teacherAllocations?: number;
    assignedTeachers?: number;
    overloadedTeachers?: number;
    syllabusesCount?: number;
    avgSyllabusCompletionPercent?: number | null;
    behindSyllabusCount?: number;
    pendingLessonPlans?: number;
    revisionRequestedPlans?: number;
    publishedTimetables?: number;
    draftTimetables?: number;
    scheduledClassesToday?: number;
    activeSubstitutionsToday?: number;
    assignmentsCount?: number;
    quizzesCount?: number;
    materialsCount?: number;
    pendingGradingCount?: number;
    upcomingExamsCount?: number;
    upcomingEventsCount?: number;
    pendingTasksCount?: number;
  };
  pendingLessonPlans?: Array<{
    id: string;
    title?: string;
    status: string;
    plannedDate?: string;
    subject?: { name?: string; code?: string } | null;
    academicClass?: { name?: string } | null;
  }>;
  dailySlots?: CoordinatorDailySlot[];
  upcomingExams?: Array<{
    id: string;
    name: string;
    status: string;
    startDate?: string | null;
  }>;
  pendingTasks?: Array<{
    id: string;
    category: string;
    title: string;
    description: string;
    priority: string;
  }>;
  lmsAnalytics?: {
    studentCompletion?: {
      completionPercent?: number;
      completedLessonsCount?: number;
      totalLessonsCount?: number;
    };
    cohort?: {
      totalEligibleStudents?: number;
      submittedCount?: number;
      pendingGradingCount?: number;
      gradedCount?: number;
      lowEngagementStudentCount?: number;
    };
    syllabusChaptersTracked?: number;
    assignmentCount?: number;
  } | null;
}

export interface CoordinatorDailySlot {
  id: string;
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
    substitute_teacher_name: string | null;
    reason: string;
  } | null;
}

export interface ReviewQueueItem {
  id: string;
  title: string;
  subtitle: string;
  tone: "error" | "warning" | "accent";
  route: string;
}

export interface CoordinatorSyllabusItem {
  id: string;
  code?: string;
  title: string;
  status: string;
  subject?: { id: string; name: string; code?: string } | null;
  academicClass?: { id: string; name: string } | null;
  completionSummary?: {
    completionPercent?: number;
    completedChaptersCount?: number;
    totalChaptersCount?: number;
  } | null;
  versions?: Array<{
    id: string;
    chapters?: Array<{
      id: string;
      chapterNumber: number;
      title: string;
      topics?: Array<{
        id: string;
        topicOrder: number;
        title: string;
        learningOutcome?: string | null;
      }>;
      progressRecords?: Array<{
        status: string;
        completedTopics: number;
      }>;
    }>;
  }>;
}

export function isAcademicCoordinatorAuthorized(
  bootstrap: MobileBootstrapPayload | null | undefined,
): boolean {
  if (!bootstrap) return false;
  if (!bootstrap.workspaces.availableRoles.includes("ADMIN")) return false;
  const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
  const roleNames = new Set(
    (bootstrap.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()),
  );
  return (
    roleKeys.has("ACADEMIC_COORDINATOR") ||
    roleNames.has("ACADEMIC COORDINATOR") ||
    roleKeys.has("PRINCIPAL") ||
    roleNames.has("PRINCIPAL") ||
    roleKeys.has("VICE_PRINCIPAL") ||
    roleNames.has("VICE PRINCIPAL") ||
    roleKeys.has("SCHOOL_OWNER") ||
    roleNames.has("SCHOOL OWNER") ||
    roleKeys.has("SCHOOL_ADMIN") ||
    roleNames.has("SCHOOL ADMIN")
  );
}

export function isPureAcademicCoordinatorRole(
  bootstrap: MobileBootstrapPayload | null | undefined,
): boolean {
  if (!bootstrap) return false;
  const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
  const roleNames = new Set(
    (bootstrap.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()),
  );
  const hasBroader =
    roleKeys.has("SCHOOL_OWNER") ||
    roleNames.has("SCHOOL OWNER") ||
    roleKeys.has("SCHOOL_ADMIN") ||
    roleNames.has("SCHOOL ADMIN") ||
    roleKeys.has("BRANCH_ADMIN") ||
    roleNames.has("BRANCH ADMIN") ||
    roleKeys.has("PRINCIPAL") ||
    roleNames.has("PRINCIPAL") ||
    roleKeys.has("VICE_PRINCIPAL") ||
    roleNames.has("VICE PRINCIPAL");
  if (hasBroader) return false;
  return roleKeys.has("ACADEMIC_COORDINATOR") || roleNames.has("ACADEMIC COORDINATOR");
}

export function hasCoordPermission(
  bootstrap: MobileBootstrapPayload | null | undefined,
  ...perms: string[]
): boolean {
  if (!bootstrap) return false;
  const set = new Set(bootstrap.capabilities.permissions ?? []);
  return perms.some((p) => set.has(p));
}

export function invalidateCoordinator(queryClient: QueryClient): void {
  const prefixes = [
    "coord-dashboard",
    "coord-lesson-plans",
    "coord-syllabuses",
    "coord-timetables",
    "coord-timetable-detail",
    "coord-curriculums",
    "coord-lms-submissions",
    "coord-lms-courses",
    "coord-lms-materials",
    "coord-question-bank",
    "coord-quizzes",
    "coord-lms-analytics",
    "coord-daily-schedule",
  ];
  for (const key of prefixes) {
    void queryClient.invalidateQueries({ queryKey: [key] });
  }
}

export function parseHhmmMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":");
  const hours = Number.parseInt(h ?? "0", 10);
  const mins = Number.parseInt(m ?? "0", 10);
  if (!Number.isFinite(hours) || !Number.isFinite(mins)) return -1;
  return hours * 60 + mins;
}

export function classifyScheduleSlots(
  slots: CoordinatorDailySlot[],
  nowMinutes: number,
): { current: CoordinatorDailySlot[]; upcoming: CoordinatorDailySlot[]; completed: CoordinatorDailySlot[] } {
  const current: CoordinatorDailySlot[] = [];
  const upcoming: CoordinatorDailySlot[] = [];
  const completed: CoordinatorDailySlot[] = [];
  for (const slot of slots) {
    const start = parseHhmmMinutes(slot.start_time);
    const end = parseHhmmMinutes(slot.end_time);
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

export function buildCoordinatorReviewQueue(
  data: CoordinatorDashboardPayload | undefined,
  opts: {
    canReviewLessonPlans: boolean;
    canViewSyllabus: boolean;
    canViewTimetable: boolean;
    canReviewSubmissions: boolean;
    canViewWorkload: boolean;
    canManageSubstitutes: boolean;
    canViewExams: boolean;
  },
): ReviewQueueItem[] {
  const c = data?.counts;
  if (!c) return [];
  const items: ReviewQueueItem[] = [];

  if ((c.pendingLessonPlans ?? 0) > 0 && opts.canReviewLessonPlans) {
    items.push({
      id: "pending-lesson-plans",
      title: `${c.pendingLessonPlans} pending lesson plan(s)`,
      subtitle: "Review objectives, approve or request revisions",
      tone: "warning",
      route: "/(academic-coordinator)/lesson-plans",
    });
  }

  if ((c.behindSyllabusCount ?? 0) > 0 && opts.canViewSyllabus) {
    items.push({
      id: "delayed-syllabus",
      title: `${c.behindSyllabusCount} syllabus track(s) below 50%`,
      subtitle: "Inspect chapter progress and teaching notes",
      tone: "warning",
      route: "/(academic-coordinator)/syllabus",
    });
  }

  if ((c.draftTimetables ?? 0) > 0 && opts.canViewTimetable) {
    items.push({
      id: "draft-timetables",
      title: `${c.draftTimetables} draft timetable(s) awaiting publish`,
      subtitle: "Validate conflicts & publish master timetable",
      tone: "accent",
      route: "/(academic-coordinator)/timetables",
    });
  }

  if ((c.pendingGradingCount ?? 0) > 0 && opts.canReviewSubmissions) {
    items.push({
      id: "pending-grading",
      title: `${c.pendingGradingCount} submission(s) awaiting evaluation`,
      subtitle: "Monitor assignment grading & feedback",
      tone: "warning",
      route: "/(academic-coordinator)/lms-resources",
    });
  }

  if ((c.overloadedTeachers ?? 0) > 0 && opts.canViewWorkload) {
    items.push({
      id: "overloaded-teachers",
      title: `${c.overloadedTeachers} overloaded teacher(s)`,
      subtitle: "Rebalance weekly subject period allocations",
      tone: "warning",
      route: "/(leadership)/academics/workload",
    });
  }

  if ((c.activeSubstitutionsToday ?? 0) > 0 && opts.canManageSubstitutes) {
    items.push({
      id: "active-substitutions",
      title: `${c.activeSubstitutionsToday} substitution cover(s) active today`,
      subtitle: "Coordinate substitute faculty schedule",
      tone: "accent",
      route: "/(leadership)/academics/substitutes",
    });
  }

  if ((c.upcomingExamsCount ?? 0) > 0 && opts.canViewExams) {
    items.push({
      id: "upcoming-exams",
      title: `${c.upcomingExamsCount} upcoming exam(s)`,
      subtitle: "Check exam timetable & preparation",
      tone: "accent",
      route: "/(leadership)/examinations",
    });
  }

  return items;
}

export function computeSyllabusCompletionDisplay(item: CoordinatorSyllabusItem): number {
  if (typeof item.completionSummary?.completionPercent === "number") {
    return Math.round(item.completionSummary.completionPercent);
  }
  const chapters = item.versions?.[0]?.chapters ?? [];
  if (chapters.length === 0) return 0;
  let totalTopics = 0;
  let completedTopics = 0;
  for (const ch of chapters) {
    const chTotal = Math.max(1, ch.topics?.length ?? 0);
    const chDone = Math.min(chTotal, ch.progressRecords?.[0]?.completedTopics ?? 0);
    totalTopics += chTotal;
    completedTopics += chDone;
  }
  return totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;
}
