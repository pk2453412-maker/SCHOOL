import { getLocalClockInTimezone } from "@/server/workspace/portal-time";

const UPCOMING_EXAM_STATUSES = new Set([
  "CONFIGURED",
  "SCHEDULED",
  "SCHEDULE_PUBLISHED",
  "IN_PROGRESS",
]);

export function getSchoolDashboardDateIso(
  timezone: string,
  referenceDate = new Date(),
): string {
  return getLocalClockInTimezone(timezone, referenceDate).dateIso;
}

export const getPrincipalDashboardDateIso = getSchoolDashboardDateIso;

function getExamDateIso(value: Date | string | null | undefined): string | null {
  if (value instanceof Date) {
    return Number.isNaN(value.valueOf()) ? null : value.toISOString().slice(0, 10);
  }
  if (typeof value !== "string") return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match?.[1] ?? null;
}

export function selectUpcomingSchoolExams<Exam extends {
  status: string;
  startDate: Date | string | null;
}>(exams: readonly Exam[], todayIso: string, limit = 6): Exam[] {
  return exams
    .filter((exam) => {
      const dateIso = getExamDateIso(exam.startDate);
      return Boolean(
        dateIso &&
          dateIso >= todayIso &&
          UPCOMING_EXAM_STATUSES.has(exam.status.toUpperCase()),
      );
    })
    .sort((left, right) =>
      (getExamDateIso(left.startDate) ?? "").localeCompare(getExamDateIso(right.startDate) ?? ""),
    )
    .slice(0, Math.max(0, Math.trunc(limit)));
}

export const selectUpcomingPrincipalExams = selectUpcomingSchoolExams;
