export interface StudentAttendanceResponse {
  academicSessionId: string | null;
  isArchivedSession: boolean;
  availableSessions: Array<{ id: string; name: string; isArchived: boolean }>;
  firstMonth: string;
  lastMonth: string;
  yearMonth: string;
  todayDate: string;
  todayStatus: string;
  policyName: string;
  correctionWindowDays: number;
  canStudentApplyLeave: boolean;
  overall: {
    percentage: number | null;
    recordedDays: number;
    presentDays: number;
    absentDays: number;
    leaveDays: number;
    lateDays: number;
    excusedDays: number;
    halfDays: number;
    unmarkedDays: number;
  };
  monthly: {
    percentage: number | null;
    calendarDays: Array<{
      date: string;
      weekday: number;
      status: string;
      recordId: string | null;
      isLate: boolean;
      lateMinutes: number;
      remarks: string | null;
      holidayTitle: string | null;
      correctionPending: boolean;
      canRequestCorrection: boolean;
    }>;
  };
  recent: Array<{
    id: string;
    date: string;
    status: string;
    isLate: boolean;
    lateMinutes: number;
    remarks: string | null;
  }>;
  corrections: Array<{
    id: string;
    attendanceDate: string;
    previousStatus: string;
    requestedStatus: string;
    reason: string;
    status: string;
    reviewNotes: string | null;
    createdAt: string;
  }>;
  leaves: Array<{
    id: string;
    leaveTypeName: string;
    startDate: string;
    endDate: string;
    unitDuration: string;
    reason: string | null;
    status: string;
    createdAt: string;
  }>;
}
export type StudentCalendarDay = StudentAttendanceResponse["monthly"]["calendarDays"][number];

export const correctionStatuses = ["PRESENT", "LATE", "HALF_DAY", "EXCUSED_ABSENCE"] as const;
export type StudentCorrectionStatus = (typeof correctionStatuses)[number];

const statuses = {
  PRESENT: { code: "P", label: "Present", tone: "success" },
  ABSENT: { code: "A", label: "Absent", tone: "error" },
  LATE: { code: "L", label: "Late", tone: "warning" },
  HALF_DAY: { code: "½", label: "Half day", tone: "warning" },
  APPROVED_LEAVE: { code: "LV", label: "Approved leave", tone: "info" },
  EXCUSED_ABSENCE: { code: "E", label: "Excused absence", tone: "info" },
  HOLIDAY: { code: "H", label: "Holiday", tone: "neutral" },
  WEEKEND: { code: "–", label: "Weekend", tone: "neutral" },
  NOT_REQUIRED: { code: "N", label: "Not required", tone: "neutral" },
  NOT_MARKED: { code: "·", label: "Not Marked", tone: "neutral" },
  UPCOMING: { code: "", label: "Upcoming", tone: "neutral" },
} as const;

export function attendanceStatus(status: string, late = false) {
  if (late && status === "PRESENT") return statuses.LATE;
  if (status === "EXCUSED_LEAVE" || status === "LEAVE") return statuses.APPROVED_LEAVE;
  return Object.hasOwn(statuses, status)
    ? statuses[status as keyof typeof statuses]
    : statuses.NOT_MARKED;
}

export function attendanceLegend(days: StudentCalendarDay[]) {
  const codes = new Set(days.map((day) => attendanceStatus(day.status, day.isLate).label));
  return Object.values(statuses).filter((item) => item.code && codes.has(item.label));
}

export function attendancePercent(value: number | null) {
  return value == null || !Number.isFinite(value) ? "—" : Number(value.toFixed(2)) + "%";
}

export function attendanceMonthLabel(ym: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(ym + "-01T00:00:00Z"));
}
export function attendanceWeekdays(locale: string) {
  const formatter = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  return Array.from({ length: 7 }, (_, i) => formatter.format(new Date(Date.UTC(2023, 0, 1 + i))));
}

export function shiftAttendanceMonth(ym: string, delta: number) {
  const date = new Date(ym + "-01T00:00:00Z");
  date.setUTCMonth(date.getUTCMonth() + delta);
  return date.toISOString().slice(0, 7);
}
export function attendanceRange(
  start: string,
  end: string,
  today: string,
  requested?: string | null,
) {
  const firstMonth = start.slice(0, 7);
  const lastMonth = end.slice(0, 7);
  const candidate = requested ?? today.slice(0, 7);
  return {
    firstMonth,
    lastMonth,
    yearMonth: candidate < firstMonth ? firstMonth : candidate > lastMonth ? lastMonth : candidate,
  };
}

export function attendanceCorrectionAllowed(input: {
  today: string;
  date: string;
  windowDays: number;
  archived: boolean;
  status: string;
  pending: boolean;
  locked: boolean;
}) {
  const age = (Date.parse(input.today) - Date.parse(input.date)) / 86400000;
  return (
    !input.archived &&
    !input.locked &&
    !input.pending &&
    age >= 0 &&
    age <= input.windowDays &&
    !["NOT_REQUIRED", "NOT_MARKED"].includes(input.status)
  );
}

export function attendanceBreakdown(overall: StudentAttendanceResponse["overall"]) {
  return [
    ["Present", overall.presentDays],
    ["Absent", overall.absentDays],
    ["Late", overall.lateDays],
    ["Approved leave", overall.leaveDays],
    ["Half day", overall.halfDays],
    ["Excused absence", overall.excusedDays],
  ] as const;
}
