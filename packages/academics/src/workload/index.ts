import {
  type SolverTeacherRule,
  type TeacherWorkloadMetric,
  type TimetableValidationEntry,
} from "../types/index";

export interface TeacherWorkloadInput {
  teachers: SolverTeacherRule[];
  requiredWeeklyPeriodsByTeacher: Record<string, number>;
  entries: TimetableValidationEntry[];
  totalTeachingSlotsPerBranchWeek?: number;
}

/**
 * Calculates authoritative scheduled teaching workload without fabricating attendance or completed lessons.
 */
export function calculateTeacherWorkloads(input: TeacherWorkloadInput): TeacherWorkloadMetric[] {
  const results: TeacherWorkloadMetric[] = [];
  const baseWeekSlots = input.totalTeachingSlotsPerBranchWeek ?? 30;

  for (const teacher of input.teachers) {
    const teacherEntries = input.entries.filter(
      (e) =>
        e.primaryTeacherEmployeeId === teacher.employeeId ||
        (e.coTeacherEmployeeIds ?? []).includes(teacher.employeeId),
    );
    const dailyPeriods: Record<number, number> = {};
    const classSet = new Set<string>();
    const subjectSet = new Set<string>();
    const branchSet = new Set<string>();
    let totalMinutes = 0;
    let maxConsecutiveObserved = 0;

    const byDay = new Map<number, TimetableValidationEntry[]>();
    for (const e of teacherEntries) {
      dailyPeriods[e.weekday] = (dailyPeriods[e.weekday] ?? 0) + 1;
      classSet.add(e.sectionId ?? e.academicClassId);
      subjectSet.add(e.subjectId);
      branchSet.add(e.branchId);
      totalMinutes += Math.max(0, e.endMinute - e.startMinute);
      const list = byDay.get(e.weekday) ?? [];
      list.push(e);
      byDay.set(e.weekday, list);
    }

    for (const dayEntries of byDay.values()) {
      const sorted = [...dayEntries].sort((a, b) => a.startMinute - b.startMinute);
      let streak = 1;
      maxConsecutiveObserved = Math.max(maxConsecutiveObserved, 1);
      for (let i = 1; i < sorted.length; i += 1) {
        const gap = sorted[i]!.startMinute - sorted[i - 1]!.endMinute;
        streak = gap <= 20 ? streak + 1 : 1;
        if (streak > maxConsecutiveObserved) maxConsecutiveObserved = streak;
      }
    }

    const scheduledWeeklyPeriods = teacherEntries.length;
    const exceedsDailyLimit = Object.values(dailyPeriods).some((c) => c > teacher.maxDailyPeriods);
    results.push({
      employeeId: teacher.employeeId,
      displayName: teacher.displayName,
      requiredWeeklyPeriods: input.requiredWeeklyPeriodsByTeacher[teacher.employeeId] ?? 0,
      scheduledWeeklyPeriods,
      scheduledTeachingMinutes: totalMinutes,
      dailyPeriods,
      maxConsecutiveObserved,
      freePeriodsCount: Math.max(0, baseWeekSlots - scheduledWeeklyPeriods),
      assignedClassesCount: classSet.size,
      assignedSubjectsCount: subjectSet.size,
      crossBranchCount: branchSet.size,
      contractualMaxWeeklyPeriods: teacher.contractualMaxWeeklyPeriods,
      preferredMaxWeeklyPeriods: teacher.preferredMaxWeeklyPeriods,
      maxDailyPeriods: teacher.maxDailyPeriods,
      maxConsecutivePeriods: teacher.maxConsecutivePeriods,
      exceedsContractualLimit: scheduledWeeklyPeriods > teacher.contractualMaxWeeklyPeriods,
      exceedsPreferredLimit: scheduledWeeklyPeriods > teacher.preferredMaxWeeklyPeriods,
      exceedsDailyLimit,
      exceedsConsecutiveLimit: maxConsecutiveObserved > teacher.maxConsecutivePeriods,
    });
  }

  return results;
}
