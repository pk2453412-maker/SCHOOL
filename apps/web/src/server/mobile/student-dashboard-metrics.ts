export interface StudentSchedulePeriodClock {
  startMinute: number;
  endMinute: number;
}

export type StudentScheduleState =
  | "HOLIDAY"
  | "WEEKEND"
  | "EXAM_PERIOD"
  | "BEFORE_SCHOOL"
  | "IN_SCHOOL"
  | "AFTER_SCHOOL"
  | "NO_CLASSES";

export function getStudentScheduleState(input: {
  currentMinutesOfDay: number;
  isHoliday: boolean;
  isWeekend: boolean;
  hasExam: boolean;
  teachingPeriods: readonly StudentSchedulePeriodClock[];
}): StudentScheduleState {
  if (input.isHoliday) return "HOLIDAY";
  if (input.isWeekend) return "WEEKEND";
  if (input.hasExam) return "EXAM_PERIOD";

  const validPeriods = input.teachingPeriods.filter(
    (period) =>
      Number.isFinite(period.startMinute) &&
      Number.isFinite(period.endMinute) &&
      period.startMinute < period.endMinute,
  );
  if (validPeriods.length === 0) return "NO_CLASSES";

  const firstStart = Math.min(...validPeriods.map((period) => period.startMinute));
  const lastEnd = Math.max(...validPeriods.map((period) => period.endMinute));
  if (input.currentMinutesOfDay < firstStart) return "BEFORE_SCHOOL";
  return input.currentMinutesOfDay < lastEnd ? "IN_SCHOOL" : "AFTER_SCHOOL";
}

export async function resolveStudentDashboardSection<T, Section extends string>(
  promise: Promise<T>,
  section: Section,
  unavailableSections: Set<Section>,
  fallback: T,
): Promise<T> {
  try {
    return await promise;
  } catch {
    unavailableSections.add(section);
    return fallback;
  }
}
