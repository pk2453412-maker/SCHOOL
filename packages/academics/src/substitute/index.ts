import {
  intervalsOverlap,
  type SolverTeacherAvailabilityWindow,
  type SolverTeacherRule,
  type SubstituteCandidateRecommendation,
  type TimetableValidationEntry,
} from "../types/index";

export interface SubstituteRecommendationInput {
  targetEntry: TimetableValidationEntry;
  gradeLevelId?: string | null;
  teachers: SolverTeacherRule[];
  availabilities: SolverTeacherAvailabilityWindow[];
  activeDayEntries: TimetableValidationEntry[];
  weeklyScheduledCounts: Record<string, number>;
}

/**
 * Evaluates and ranks eligible free teachers for a date-specific substitute slot.
 * Strictly blocks teachers who are inactive, unavailable, overlapping, or exceeding limits.
 */
export function recommendSubstituteTeachers(
  input: SubstituteRecommendationInput,
): SubstituteCandidateRecommendation[] {
  const { targetEntry, gradeLevelId, teachers, availabilities, activeDayEntries, weeklyScheduledCounts } = input;
  const recommendations: SubstituteCandidateRecommendation[] = [];

  for (const teacher of teachers) {
    if (teacher.employeeId === targetEntry.primaryTeacherEmployeeId) continue;

    const currentWeekly = weeklyScheduledCounts[teacher.employeeId] ?? 0;
    const teacherDayEntries = activeDayEntries.filter(
      (e) =>
        e.weekday === targetEntry.weekday &&
        (e.primaryTeacherEmployeeId === teacher.employeeId ||
          (e.coTeacherEmployeeIds ?? []).includes(teacher.employeeId)),
    );
    const currentDaily = teacherDayEntries.length;

    const unavailableBlock = availabilities.find(
      (w) =>
        w.employeeId === teacher.employeeId &&
        w.weekday === targetEntry.weekday &&
        w.availabilityType === "UNAVAILABLE" &&
        w.isHardConstraint &&
        (!w.branchId || w.branchId === targetEntry.branchId) &&
        intervalsOverlap(targetEntry.startMinute, targetEntry.endMinute, w.startMinute, w.endMinute),
    );

    const overlappingEntry = teacherDayEntries.find((e) =>
      intervalsOverlap(targetEntry.startMinute, targetEntry.endMinute, e.startMinute, e.endMinute),
    );

    let respectsBranchTravel = true;
    for (const e of teacherDayEntries) {
      if (e.branchId !== targetEntry.branchId) {
        const gap =
          e.endMinute <= targetEntry.startMinute
            ? targetEntry.startMinute - e.endMinute
            : targetEntry.endMinute <= e.startMinute
            ? e.startMinute - targetEntry.endMinute
            : -1;
        if (gap < teacher.minBranchTravelMinutes) {
          respectsBranchTravel = false;
          break;
        }
      }
    }

    const isFreeAtSlot = !unavailableBlock && !overlappingEntry;
    const isQualifiedForSubject = teacher.qualifiedSubjectIds.includes(targetEntry.subjectId);
    const isEligibleForGrade = !gradeLevelId || teacher.eligibleGradeIds.length === 0 || teacher.eligibleGradeIds.includes(gradeLevelId);

    let rejectionReason: string | null = null;
    if (!teacher.isActive) rejectionReason = "Teacher record is inactive.";
    else if (unavailableBlock) rejectionReason = "Teacher marked unavailable during this time range.";
    else if (overlappingEntry) rejectionReason = "Teacher has an active timetable conflict during this slot.";
    else if (!respectsBranchTravel) rejectionReason = `Cross-branch travel buffer (${teacher.minBranchTravelMinutes}m) violated.`;
    else if (currentDaily + 1 > teacher.maxDailyPeriods) rejectionReason = "Exceeds teacher maximum daily periods.";
    else if (currentWeekly + 1 > teacher.contractualMaxWeeklyPeriods) rejectionReason = "Exceeds contractual weekly periods.";

    const reasons: string[] = [];
    let score = 0;
    if (!rejectionReason) {
      score = 40;
      if (isQualifiedForSubject) {
        score += 35;
        reasons.push("Qualified for subject");
      }
      if (isEligibleForGrade) {
        score += 15;
        reasons.push("Eligible for grade level");
      }
      const headroom = Math.max(0, teacher.maxDailyPeriods - currentDaily);
      score += Math.min(10, headroom * 2);
      reasons.push(`Free at ${targetEntry.startTime}-${targetEntry.endTime}`);
    }

    recommendations.push({
      employeeId: teacher.employeeId,
      displayName: teacher.displayName,
      score,
      isQualifiedForSubject,
      isEligibleForGrade,
      isFreeAtSlot,
      respectsBranchTravel,
      currentDailyPeriods: currentDaily,
      maxDailyPeriods: teacher.maxDailyPeriods,
      currentWeeklyPeriods: currentWeekly,
      contractualMaxWeeklyPeriods: teacher.contractualMaxWeeklyPeriods,
      rejectionReason,
      reasons,
    });
  }

  return recommendations.sort((a, b) => {
    if ((a.rejectionReason === null) !== (b.rejectionReason === null)) {
      return a.rejectionReason === null ? -1 : 1;
    }
    return b.score - a.score;
  });
}
