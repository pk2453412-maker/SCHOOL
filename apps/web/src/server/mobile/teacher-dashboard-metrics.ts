import { selectTeacherPeriodsAtMinute } from "@arclivo/portal-core";

export interface TeacherDashboardPeriodClock {
  startMinute: number;
  endMinute: number;
}

export function selectTeacherCurrentAndNextPeriod<Period extends TeacherDashboardPeriodClock>(
  periods: readonly Period[],
  currentMinute: number,
): { currentPeriod: Period | null; nextPeriod: Period | null } {
  const { currentPeriod, nextPeriod } = selectTeacherPeriodsAtMinute(periods, currentMinute);
  return { currentPeriod, nextPeriod };
}

export function getTeacherMarksAssignmentScopes(
  assignments: ReadonlyArray<{
    academicClassId: string;
    subjectId: string;
    sectionId: string | null;
  }>,
): Array<{
  academicClassId: string;
  subjectId: string;
  classSectionId?: string;
}> {
  return assignments.map((assignment) => ({
    academicClassId: assignment.academicClassId,
    subjectId: assignment.subjectId,
    ...(assignment.sectionId ? { classSectionId: assignment.sectionId } : {}),
  }));
}
