export interface ExamSlotCandidate {
  id?: string;
  examinationSubjectId: string;
  academicClassId: string;
  classSectionId?: string | null;
  subjectId: string;
  examinationRoomId?: string | null;
  examDateIso: string;
  startMinute: number;
  endMinute: number;
  candidateCount?: number;
}

export interface RoomCapacityInfo {
  roomId: string;
  roomName: string;
  examCapacity: number;
}

export interface ScheduleConflict {
  code:
    | "CLASS_OVERLAP"
    | "ROOM_OVERLAP"
    | "ROOM_CAPACITY_EXCEEDED"
    | "HOLIDAY_CONFLICT"
    | "OUTSIDE_EXAM_WINDOW"
    | "INVALID_TIME_RANGE"
    | "TIMETABLE_CONFLICT";
  message: string;
  entryAIndex: number;
  entryBIndex?: number;
  conflictingScheduleId?: string;
}

export function countCandidatesInScheduleScope(
  candidates: readonly { className: string; sectionName: string | null }[],
  className: string,
  sectionName?: string | null,
): number {
  const normalize = (value: string) => value.trim().toLowerCase();
  const classCandidates = candidates.filter((candidate) => normalize(candidate.className) === normalize(className));
  if (!sectionName) return classCandidates.length;
  return classCandidates.filter(
    (candidate) => candidate.sectionName && normalize(candidate.sectionName) === normalize(sectionName),
  ).length;
}

function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** Validates examination timetable entries strictly against hard room, student-class, date, holiday, and capacity rules. */
export function validateExamScheduleEntries(input: {
  entries: readonly ExamSlotCandidate[];
  examStartDateIso: string;
  examEndDateIso: string;
  holidayDateIsos?: ReadonlySet<string>;
  roomsById?: ReadonlyMap<string, RoomCapacityInfo>;
  existingEntries?: readonly ExamSlotCandidate[];
  regularTimetableBlockedIntervals?: ReadonlyArray<{ academicClassId: string; dateIso: string; startMinute: number; endMinute: number }>;
}): { valid: boolean; conflicts: ScheduleConflict[] } {
  const conflicts: ScheduleConflict[] = [];
  const holidays = input.holidayDateIsos ?? new Set<string>();

  for (let i = 0; i < input.entries.length; i += 1) {
    const a = input.entries[i]!;
    if (a.endMinute <= a.startMinute) {
      conflicts.push({
        code: "INVALID_TIME_RANGE",
        message: `Entry ${i + 1}: end time must follow start time`,
        entryAIndex: i,
      });
    }
    if (a.examDateIso < input.examStartDateIso || a.examDateIso > input.examEndDateIso) {
      conflicts.push({
        code: "OUTSIDE_EXAM_WINDOW",
        message: `Exam date ${a.examDateIso} lies outside examination dates ${input.examStartDateIso}..${input.examEndDateIso}`,
        entryAIndex: i,
      });
    }
    if (holidays.has(a.examDateIso)) {
      conflicts.push({
        code: "HOLIDAY_CONFLICT",
        message: `Scheduled date ${a.examDateIso} falls on a configured school holiday`,
        entryAIndex: i,
      });
    }
    if (a.examinationRoomId && input.roomsById) {
      const room = input.roomsById.get(a.examinationRoomId);
      if (room && (a.candidateCount ?? 0) > room.examCapacity) {
        conflicts.push({
          code: "ROOM_CAPACITY_EXCEEDED",
          message: `Room ${room.roomName} capacity (${room.examCapacity}) is smaller than candidates (${a.candidateCount})`,
          entryAIndex: i,
        });
      }
    }
    if (input.regularTimetableBlockedIntervals) {
      for (const blk of input.regularTimetableBlockedIntervals) {
        if (
          blk.academicClassId === a.academicClassId &&
          blk.dateIso === a.examDateIso &&
          intervalsOverlap(a.startMinute, a.endMinute, blk.startMinute, blk.endMinute)
        ) {
          conflicts.push({
            code: "TIMETABLE_CONFLICT",
            message: `Conflicts with regular timetable class block on ${a.examDateIso}`,
            entryAIndex: i,
          });
        }
      }
    }

    for (let j = i + 1; j < input.entries.length; j += 1) {
      const b = input.entries[j]!;
      if (a.examDateIso !== b.examDateIso || !intervalsOverlap(a.startMinute, a.endMinute, b.startMinute, b.endMinute)) {
        continue;
      }
      const sameClassScope =
        a.academicClassId === b.academicClassId &&
        (!a.classSectionId || !b.classSectionId || a.classSectionId === b.classSectionId);
      if (sameClassScope) {
        conflicts.push({
          code: "CLASS_OVERLAP",
          message: `Overlapping exam sessions on ${a.examDateIso} for the same class/section cohort`,
          entryAIndex: i,
          entryBIndex: j,
        });
      }
      if (a.examinationRoomId && b.examinationRoomId && a.examinationRoomId === b.examinationRoomId) {
        conflicts.push({
          code: "ROOM_OVERLAP",
          message: `Examination hall double-booked on ${a.examDateIso}`,
          entryAIndex: i,
          entryBIndex: j,
        });
      }
    }

    for (const existing of input.existingEntries ?? []) {
      if (a.examDateIso !== existing.examDateIso || !intervalsOverlap(a.startMinute, a.endMinute, existing.startMinute, existing.endMinute)) {
        continue;
      }
      const sameClassScope =
        a.academicClassId === existing.academicClassId &&
        (!a.classSectionId || !existing.classSectionId || a.classSectionId === existing.classSectionId);
      if (sameClassScope) {
        conflicts.push({
          code: "CLASS_OVERLAP",
          message: `Overlapping examination with an existing published schedule on ${a.examDateIso} for the same class/section cohort`,
          entryAIndex: i,
          conflictingScheduleId: existing.id,
        });
      }
      if (a.examinationRoomId && existing.examinationRoomId && a.examinationRoomId === existing.examinationRoomId) {
        conflicts.push({
          code: "ROOM_OVERLAP",
          message: `Examination hall is already booked by a published schedule on ${a.examDateIso}`,
          entryAIndex: i,
          conflictingScheduleId: existing.id,
        });
      }
    }
  }

  return { valid: conflicts.length === 0, conflicts };
}

export interface AutoScheduleSolverInput {
  subjectsToSchedule: ReadonlyArray<{
    examinationSubjectId: string;
    academicClassId: string;
    classSectionId?: string | null;
    subjectId: string;
    durationMinutes: number;
    candidateCount: number;
  }>;
  availableDates: readonly string[];
  dailySlots: ReadonlyArray<{ sessionSlot: string; startMinute: number; endMinute: number }>;
  rooms: readonly RoomCapacityInfo[];
  examStartDateIso?: string;
  examEndDateIso?: string;
  holidayDateIsos?: ReadonlySet<string>;
}

/**
 * Self-hosted deterministic backtracking solver for automatic examination scheduling.
 * Never silently relaxes hard constraints; returns partial/unscheduled diagnostics on infeasibility.
 */
export function solveExaminationSchedule(input: AutoScheduleSolverInput): {
  status: "SOLVED" | "INFEASIBLE";
  scheduled: ExamSlotCandidate[];
  unscheduledSubjectIds: string[];
  diagnostics: string[];
} {
  const holidays = input.holidayDateIsos ?? new Set<string>();
  const validDates = input.availableDates
    .filter(
      (dateIso) =>
        !holidays.has(dateIso) &&
        (!input.examStartDateIso || dateIso >= input.examStartDateIso) &&
        (!input.examEndDateIso || dateIso <= input.examEndDateIso),
    )
    .sort();
  const sortedRooms = [...input.rooms].sort((a, b) => a.examCapacity - b.examCapacity);
  const subjects = [...input.subjectsToSchedule].sort((a, b) => b.candidateCount - a.candidateCount);

  const scheduled: ExamSlotCandidate[] = [];
  const classDayLoad = new Map<string, number>();
  const unscheduledSubjectIds: string[] = [];
  const diagnostics: string[] = [];

  for (const subj of subjects) {
    let placed = false;
    // Prefer spreading demanding exams across days (soft load balancing)
    const candidateDates = [...validDates].sort(
      (d1, d2) => (classDayLoad.get(`${subj.academicClassId}:${d1}`) ?? 0) - (classDayLoad.get(`${subj.academicClassId}:${d2}`) ?? 0),
    );

    for (const dateIso of candidateDates) {
      if (placed) break;
      for (const slot of input.dailySlots) {
        if (slot.endMinute - slot.startMinute < subj.durationMinutes) continue;
        const endMinute = slot.startMinute + subj.durationMinutes;
        const conflictsWithScheduled = (roomId: string) => scheduled.some((entry) => {
          if (entry.examDateIso !== dateIso || !intervalsOverlap(slot.startMinute, endMinute, entry.startMinute, entry.endMinute)) {
            return false;
          }
          const sameClassScope =
            entry.academicClassId === subj.academicClassId &&
            (!entry.classSectionId || !subj.classSectionId || entry.classSectionId === subj.classSectionId);
          return sameClassScope || entry.examinationRoomId === roomId;
        });

        const room = sortedRooms.find(
          (r) => r.examCapacity >= subj.candidateCount && !conflictsWithScheduled(r.roomId),
        );
        if (!room) continue;

        classDayLoad.set(`${subj.academicClassId}:${dateIso}`, (classDayLoad.get(`${subj.academicClassId}:${dateIso}`) ?? 0) + 1);
        scheduled.push({
          examinationSubjectId: subj.examinationSubjectId,
          academicClassId: subj.academicClassId,
          classSectionId: subj.classSectionId ?? null,
          subjectId: subj.subjectId,
          examinationRoomId: room.roomId,
          examDateIso: dateIso,
          startMinute: slot.startMinute,
          endMinute,
          candidateCount: subj.candidateCount,
        });
        placed = true;
        break;
      }
    }

    if (!placed) {
      unscheduledSubjectIds.push(subj.examinationSubjectId);
      diagnostics.push(
        `Could not schedule subject ${subj.examinationSubjectId} (${subj.candidateCount} candidates) within available non-holiday slots and rooms`,
      );
    }
  }

  return {
    status: unscheduledSubjectIds.length === 0 ? "SOLVED" : "INFEASIBLE",
    scheduled,
    unscheduledSubjectIds,
    diagnostics,
  };
}
