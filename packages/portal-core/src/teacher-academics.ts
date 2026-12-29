import {
  resolveCurrentTeacherClock,
  selectTeacherPeriodsAtMinute,
  type TeacherScheduleState,
} from "./teacher-dashboard";

export function parseTeacherClassRouteParam(
  classParam: string,
  sectionParam?: string | null,
): { academicClassId: string; sectionId: string | null } {
  const cleanClass = classParam.trim();
  const cleanSection = sectionParam?.trim() || null;
  if (cleanSection) {
    const colonIdx = cleanClass.indexOf(":");
    return {
      academicClassId: colonIdx > 0 ? cleanClass.slice(0, colonIdx) : cleanClass,
      sectionId: cleanSection,
    };
  }
  const sepIdx = cleanClass.indexOf(":");
  if (sepIdx > 0) {
    const base = cleanClass.slice(0, sepIdx).trim();
    const sec = cleanClass.slice(sepIdx + 1).trim();
    return {
      academicClassId: base,
      sectionId: sec && sec !== "all" ? sec : null,
    };
  }
  const dashSep = cleanClass.indexOf("--");
  if (dashSep > 0) {
    const base = cleanClass.slice(0, dashSep).trim();
    const sec = cleanClass.slice(dashSep + 2).trim();
    return {
      academicClassId: base,
      sectionId: sec && sec !== "all" ? sec : null,
    };
  }
  return { academicClassId: cleanClass, sectionId: null };
}

export function buildTeacherClassDetailHref(
  academicClassId: string,
  sectionId?: string | null,
): string {
  const encodedClass = encodeURIComponent(academicClassId);
  return sectionId
    ? `/portal/teacher/classes/${encodedClass}?sectionId=${encodeURIComponent(sectionId)}`
    : `/portal/teacher/classes/${encodedClass}`;
}

export function selectAuthorizedTeacherClass<
  T extends { academicClassId: string; sectionId: string | null },
>(
  classes: readonly T[],
  requestedClassId: string,
  requestedSectionId?: string | null,
): { match: T | null; ambiguousSections: T[] } {
  const { academicClassId, sectionId: parsedSection } = parseTeacherClassRouteParam(
    requestedClassId,
    requestedSectionId,
  );
  const targetSectionId = requestedSectionId?.trim() || parsedSection;
  const candidates = classes.filter((c) => c.academicClassId === academicClassId);
  if (candidates.length === 0) {
    return { match: null, ambiguousSections: [] };
  }
  if (targetSectionId) {
    const exact = candidates.find((c) => c.sectionId === targetSectionId) ?? null;
    return { match: exact, ambiguousSections: [] };
  }
  const classWide = candidates.find((c) => c.sectionId === null);
  if (classWide) {
    return { match: classWide, ambiguousSections: [] };
  }
  if (candidates.length === 1) {
    return { match: candidates[0]!, ambiguousSections: [] };
  }
  // Multiple authorized sections exist and none was specified: never silently pick classes[0]
  return { match: null, ambiguousSections: candidates };
}

export function summarizeTeacherClasses(
  classes: ReadonlyArray<{
    academicClassId: string;
    sectionId: string | null;
    branchId?: string | null;
    academicSessionId?: string | null;
    isClassTeacher: boolean;
    studentCount: number;
    subjects: ReadonlyArray<{ subjectId: string }>;
  }>,
): {
  assignedClassesCount: number;
  totalStudentsCount: number;
  assignedSubjectsCount: number;
  homeroomClassesCount: number;
} {
  const classKeys = new Set<string>();
  const subjectIds = new Set<string>();
  let totalStudentsCount = 0;
  let homeroomClassesCount = 0;

  for (const cls of classes) {
    const key = `${cls.branchId ?? ""}:${cls.academicSessionId ?? ""}:${cls.academicClassId}:${cls.sectionId ?? "ALL"}`;
    if (classKeys.has(key)) continue;
    classKeys.add(key);
    totalStudentsCount += cls.studentCount;
    if (cls.isClassTeacher) homeroomClassesCount += 1;
    for (const s of cls.subjects) {
      if (s.subjectId) subjectIds.add(s.subjectId);
    }
  }

  return {
    assignedClassesCount: classKeys.size,
    totalStudentsCount,
    assignedSubjectsCount: subjectIds.size,
    homeroomClassesCount,
  };
}

export function naturalCompareRollNumber(a?: string | null, b?: string | null): number {
  const left = (a ?? "").trim();
  const right = (b ?? "").trim();
  if (!left && !right) return 0;
  if (!left) return 1;
  if (!right) return -1;
  return left.localeCompare(right, undefined, { numeric: true, sensitivity: "base" });
}

export function formatStudentAttendancePercent(percentage: number | null | undefined): string {
  if (percentage === null || percentage === undefined || !Number.isFinite(percentage)) {
    return "—";
  }
  const rounded = Math.round(percentage * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

export function isValidIsoCalendarDate(dateIso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return false;
  const parsed = new Date(`${dateIso}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === dateIso;
}

export function shiftIsoCalendarDate(dateIso: string, deltaDays: number): string {
  if (!isValidIsoCalendarDate(dateIso)) return dateIso;
  const dt = new Date(`${dateIso}T12:00:00.000Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

export function getIsoWeekBounds(dateIso: string): {
  weekStartIso: string;
  weekEndIso: string;
  weekDates: string[];
} {
  if (!isValidIsoCalendarDate(dateIso)) {
    throw new RangeError(`Invalid calendar date: ${dateIso}`);
  }
  const dt = new Date(`${dateIso}T00:00:00.000Z`);
  const dow = dt.getUTCDay();
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  const start = new Date(dt);
  start.setUTCDate(dt.getUTCDate() + diffToMon);
  const weekDates: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    const cur = new Date(start);
    cur.setUTCDate(start.getUTCDate() + i);
    weekDates.push(cur.toISOString().slice(0, 10));
  }
  return {
    weekStartIso: weekDates[0]!,
    weekEndIso: weekDates[6]!,
    weekDates,
  };
}

export interface ScheduleHeroPeriodInput {
  id: string;
  startTime: string;
  endTime: string;
  startMinute: number;
  endMinute: number;
  kind: string;
  isSubstitute?: boolean;
  subjectName: string;
  className: string;
  sectionName: string | null;
  roomCode: string | null;
}

export function resolveScheduleHeroState<P extends ScheduleHeroPeriodInput>(input: {
  selectedDateIso: string;
  actualTodayIso: string;
  schoolTimezone: string;
  isHoliday: boolean;
  holidayTitle: string | null;
  isWeekend: boolean;
  hasTeachingAssignment: boolean;
  periods: readonly P[];
  now?: Date;
}): {
  scheduleState: TeacherScheduleState;
  currentPeriod: P | null;
  nextPeriod: P | null;
  currentMinutesOfDay: number;
} {
  const clock = resolveCurrentTeacherClock(input.schoolTimezone, input.now);
  const activePeriods = input.periods.filter(
    (p) => p.kind !== "CANCELLED" && p.kind !== "REASSIGNED",
  );
  const isViewingActualToday = input.selectedDateIso === input.actualTodayIso;
  const selectionMinute = isViewingActualToday ? clock.currentMinute : -1;
  const { currentPeriod, nextPeriod } = selectTeacherPeriodsAtMinute(
    activePeriods,
    selectionMinute,
  );

  let scheduleState: TeacherScheduleState;
  if (isViewingActualToday && currentPeriod) {
    scheduleState = "CURRENT";
  } else if (isViewingActualToday && nextPeriod) {
    scheduleState = "NEXT";
  } else if (input.isHoliday) {
    scheduleState = "HOLIDAY";
  } else if (activePeriods.length > 0 && isViewingActualToday) {
    scheduleState = "COMPLETE";
  } else if (activePeriods.length > 0) {
    scheduleState = "NEXT";
  } else if (!input.hasTeachingAssignment) {
    scheduleState = "NO_ASSIGNMENT";
  } else {
    scheduleState = "NO_CLASSES";
  }

  return {
    scheduleState,
    currentPeriod: isViewingActualToday ? currentPeriod : null,
    nextPeriod: isViewingActualToday ? nextPeriod : (activePeriods[0] ?? null),
    currentMinutesOfDay: clock.currentMinute,
  };
}
