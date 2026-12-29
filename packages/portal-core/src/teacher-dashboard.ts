export const teacherRoleKeys = ["TEACHER", "CLASS_TEACHER", "SUBJECT_TEACHER"] as const;

export type TeacherScheduleState =
  | "CURRENT"
  | "NEXT"
  | "COMPLETE"
  | "NO_CLASSES"
  | "HOLIDAY"
  | "UNAVAILABLE"
  | "NO_ASSIGNMENT";

export function hasTeacherRole(roles: readonly string[]) {
  return roles.some((role) => teacherRoleKeys.some((key) => key === role.toUpperCase()));
}

export function teacherDashboardAccess(permissions: readonly string[], features: readonly string[]) {
  const grants = new Set(permissions);
  const has = (...keys: string[]) => keys.some((key) => grants.has(key));
  const hasLmsFeature = features.length === 0 || features.includes("lms");
  return {
    attendance: has("attendance.view", "attendance.mark", "attendance.submit"),
    homework:
      features.includes("homework") &&
      has(
        "homework.create",
        "homework.view",
        "school.lms.homework.create",
        "school.lms.assignments.create",
      ),
    reviews: has("homework.review", "school.lms.assignments.review", "school.lms.assignments.grade"),
    marks:
      features.includes("examinations") &&
      has("marks.enter", "marks.view", "school.exams.marks.enter", "school.exams.marks.view"),
    exams:
      features.includes("examinations") &&
      has("school.exams.view", "school.exams.marks.enter", "marks.enter"),
    meetings: has("school.parent_teacher_meetings.view"),
    lessons: has("school.lms.lesson_plans.manage"),
    quizzes:
      hasLmsFeature &&
      has(
        "school.lms.quizzes.create",
        "school.lms.quizzes.publish",
        "school.lms.quizzes.review",
        "school.lms.questions.manage",
      ),
    materials:
      hasLmsFeature &&
      has(
        "study_materials.view",
        "study_materials.create",
        "school.lms.materials.manage",
        "school.lms.lessons.create",
      ),
    syllabus:
      hasLmsFeature &&
      has("curriculum.view", "curriculum.manage", "school.lms.view", "school.lms.lesson_plans.manage"),
  };
}

export interface TeacherDashboardPeriod {
  id: string;
  startTime: string;
  endTime: string;
  startMinute?: number;
  endMinute?: number;
  subjectName: string;
  className: string;
  sectionName: string | null;
  roomCode: string | null;
  isSubstitute?: boolean;
  branchId?: string | null;
  academicClassId?: string | null;
  sectionId?: string | null;
  subjectId?: string | null;
  status?: "CURRENT" | "NEXT" | "COMPLETED" | "UPCOMING";
}

export interface TeacherDashboardPayload {
  todayDate: string;
  isClassTeacher: boolean;
  currentPeriod?: TeacherDashboardPeriod | null;
  nextPeriod: TeacherDashboardPeriod | null;
  todayPeriods: TeacherDashboardPeriod[];
  access?: ReturnType<typeof teacherDashboardAccess>;
  unavailableSections?: string[];
  holiday?: string | null;
  isWeekend?: boolean;
  hasTeachingAssignment?: boolean;
  scheduleState?: TeacherScheduleState;
  schoolName?: string | null;
  schoolLogoUrl?: string | null;
  schoolTimezone?: string | null;
  branchId?: string | null;
  branchName?: string | null;
  academicSessionId?: string | null;
  academicSessionName?: string | null;
  employeeName?: string | null;
  unreadNotificationsCount?: number;
  assignedClasses: Array<{
    id: string;
    branchId: string;
    academicClassId: string;
    className: string;
    sectionId: string | null;
    sectionName: string | null;
    subjectId: string | null;
    subjectName: string;
  }>;
  digitalClassroomsCount: number | null;
  pendingAttendanceDrafts: number | null;
  pendingHomeworkReviews: number | null;
  pendingMarksCount: number | null;
  upcomingExams: Array<{
    id: string;
    name: string;
    status: string;
    startDate: string;
    endDate?: string;
  }>;
  assignmentsCount: number | null;
  lessonPlansCount: number | null;
  meetingRequestsCount: number | null;
  announcements: Array<{
    id: string;
    title: string;
    content?: string;
    publishedAt?: string;
    priority?: string;
  }>;
}

export function parseTeacherClockMinute(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }
  return hour * 60 + minute;
}

export function resolveCurrentTeacherClock(timeZone: string, now = new Date()): {
  dateIso: string;
  weekday: number;
  currentMinute: number;
} {
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      weekday: "short",
    });
  } catch {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      weekday: "short",
    });
  }
  const parts = formatter.formatToParts(now);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const year = pick("year");
  const month = pick("month");
  const day = pick("day");
  const rawHour = Number(pick("hour"));
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(pick("minute"));
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    dateIso: `${year}-${month}-${day}`,
    weekday: weekdayMap[pick("weekday")] ?? now.getUTCDay(),
    currentMinute: hour * 60 + minute,
  };
}

export function selectTeacherPeriodsAtMinute<Period extends { startMinute: number; endMinute: number }>(
  periods: readonly Period[],
  currentMinute: number,
): { currentPeriod: Period | null; nextPeriod: Period | null; ordered: Period[] } {
  const ordered = [...periods].sort(
    (left, right) => left.startMinute - right.startMinute || left.endMinute - right.endMinute,
  );
  const currentPeriod =
    ordered.find((period) => period.startMinute <= currentMinute && currentMinute < period.endMinute) ?? null;
  const nextPeriod = ordered.find((period) => period.startMinute > currentMinute) ?? null;
  return { currentPeriod, nextPeriod, ordered };
}

export function resolveLiveTeacherSchedule(
  data: TeacherDashboardPayload,
  now = new Date(),
): TeacherDashboardPayload {
  if (!data.schoolTimezone || data.unavailableSections?.includes("timetable")) {
    return data;
  }
  const clock = resolveCurrentTeacherClock(data.schoolTimezone, now);
  if (clock.dateIso !== data.todayDate) {
    return data;
  }
  const withMinutes = data.todayPeriods
    .map((period) => ({
      ...period,
      startMinute: period.startMinute ?? parseTeacherClockMinute(period.startTime) ?? 0,
      endMinute: period.endMinute ?? parseTeacherClockMinute(period.endTime) ?? 0,
    }))
    .filter((period) => period.endMinute > period.startMinute);
  if (!withMinutes.length) {
    return data;
  }
  const { currentPeriod, nextPeriod, ordered } = selectTeacherPeriodsAtMinute(withMinutes, clock.currentMinute);
  const updatedPeriods: TeacherDashboardPeriod[] = ordered.map((period) => ({
    ...period,
    status:
      currentPeriod?.id === period.id
        ? "CURRENT"
        : nextPeriod?.id === period.id
          ? "NEXT"
          : period.endMinute <= clock.currentMinute
            ? "COMPLETED"
            : "UPCOMING",
  }));
  return {
    ...data,
    currentPeriod: updatedPeriods.find((period) => period.id === currentPeriod?.id) ?? null,
    nextPeriod: updatedPeriods.find((period) => period.id === nextPeriod?.id) ?? null,
    todayPeriods: updatedPeriods,
  };
}

export function teacherOverview(data: TeacherDashboardPayload) {
  const unavailable = data.unavailableSections ?? [];
  const isTimetableUnavailable = unavailable.includes("timetable");
  const current = isTimetableUnavailable ? null : (data.currentPeriod ?? null);
  const focus = isTimetableUnavailable ? null : (current ?? data.nextPeriod);
  const access = data.access;
  const metrics = [
    { key: "attendance", label: "Attendance drafts", short: "Drafts", value: data.pendingAttendanceDrafts },
    { key: "reviews", label: "Homework to review", short: "Reviews", value: data.pendingHomeworkReviews },
    { key: "marks", label: "Pending marks", short: "Marks", value: data.pendingMarksCount },
    { key: "meetings", label: "PTM requests", short: "Meetings", value: data.meetingRequestsCount },
  ] as const;
  const actions = [
    { key: "attendance", label: "Attendance" },
    { key: "homework", label: "Homework" },
    { key: "reviews", label: "Review" },
    { key: "marks", label: "Marks" },
    { key: "lessons", label: "Lesson plans" },
  ] as const;

  let heroState: TeacherScheduleState;
  let focusLabel: string;
  let title: string;

  if (isTimetableUnavailable) {
    heroState = "UNAVAILABLE";
    focusLabel = "Today's timetable";
    title = "Timetable temporarily unavailable";
  } else if (current) {
    heroState = "CURRENT";
    focusLabel = "Current Class";
    title = current.subjectName;
  } else if (focus) {
    heroState = "NEXT";
    focusLabel = "Next Class";
    title = focus.subjectName;
  } else if (data.holiday) {
    heroState = "HOLIDAY";
    focusLabel = "Holiday";
    title = data.holiday;
  } else if (data.todayPeriods.length > 0) {
    heroState = "COMPLETE";
    focusLabel = "Today's timetable";
    title = "Classes finished for today";
  } else if (data.hasTeachingAssignment === false) {
    heroState = "NO_ASSIGNMENT";
    focusLabel = "Assignment setup";
    title = "No teaching assignment";
  } else {
    heroState = "NO_CLASSES";
    focusLabel = "Today's timetable";
    title = "No classes today";
  }

  return {
    focus,
    heroState,
    isTimetableUnavailable,
    focusLabel,
    title,
    metrics: metrics.filter((metric) => access?.[metric.key] !== false),
    actions: actions.filter((action) => access?.[action.key] !== false),
    unavailable,
  };
}

export function teacherPeriodDetails(period: TeacherDashboardPeriod) {
  return [[period.className, period.sectionName].filter(Boolean).join(" "), period.startTime + " – " + period.endTime, period.roomCode]
    .filter(Boolean)
    .join(" · ");
}

export function teacherDate(iso: string, locale: string) {
  if (!iso) return "";
  const date = new Date(iso.slice(0, 10) + "T12:00:00Z");
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}
