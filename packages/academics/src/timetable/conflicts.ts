import {
  intervalsOverlap,
  isoDateRangesOverlap,
  type DetectedTimetableConflict,
  type SolverRoomDefinition,
  type SolverSlotDefinition,
  type SolverTeacherAvailabilityWindow,
  type SolverTeacherRule,
  type SolverTeachingRequirement,
  type TimetableValidationEntry,
  type TimetableValidationReport,
} from "../types/index";

export interface ValidateTimetableInput {
  entries: TimetableValidationEntry[];
  slots?: SolverSlotDefinition[];
  rooms?: SolverRoomDefinition[];
  teachers?: SolverTeacherRule[];
  availabilities?: SolverTeacherAvailabilityWindow[];
  requirements?: SolverTeachingRequirement[];
  enforceCompleteness?: boolean;
}

function entryTeacherSet(entry: TimetableValidationEntry): string[] {
  const set = new Set<string>([entry.primaryTeacherEmployeeId]);
  for (const co of entry.coTeacherEmployeeIds ?? []) set.add(co);
  return [...set];
}

function entryStudentGroupsOverlap(a: TimetableValidationEntry, b: TimetableValidationEntry): boolean {
  if (a.sectionId && b.sectionId && a.sectionId === b.sectionId) return true;
  if (a.teachingGroupId && b.teachingGroupId && a.teachingGroupId === b.teachingGroupId) return true;
  const aMembers = new Set(a.memberSectionIds ?? []);
  const bMembers = new Set(b.memberSectionIds ?? []);
  if (b.sectionId && aMembers.has(b.sectionId)) return true;
  if (a.sectionId && bMembers.has(a.sectionId)) return true;
  for (const sec of aMembers) {
    if (bMembers.has(sec)) return true;
  }
  return false;
}

export function validateTimetableVersion(input: ValidateTimetableInput): TimetableValidationReport {
  const conflicts: DetectedTimetableConflict[] = [];
  const slotMap = new Map((input.slots ?? []).map((s) => [s.periodSlotId, s]));
  const roomMap = new Map((input.rooms ?? []).map((r) => [r.id, r]));
  const teacherMap = new Map((input.teachers ?? []).map((t) => [t.employeeId, t]));
  const enforceCompleteness = input.enforceCompleteness ?? (input.requirements?.length ?? 0) > 0;

  // 1. Entry-level structural, slot, availability & room checks
  for (const entry of input.entries) {
    const slot = slotMap.get(entry.periodSlotId);
    const effectiveSlotType = entry.slotType ?? slot?.slotType ?? "TEACHING";
    const schedulable = entry.isSchedulableTeaching ?? slot?.isSchedulableTeaching ?? effectiveSlotType === "TEACHING";

    if (!schedulable || effectiveSlotType !== "TEACHING") {
      conflicts.push({
        severity: "HARD",
        category: "INVALID_PERIOD",
        entryId: entry.id,
        message: `Entry uses non-teaching slot (${effectiveSlotType}) from ${entry.startTime} to ${entry.endTime}.`,
        remediationHint: "Move this teaching session into an open TEACHING period slot outside assembly/breaks/lunch.",
        metadata: { periodSlotId: entry.periodSlotId, slotType: effectiveSlotType },
      });
    }

    const teacher = teacherMap.get(entry.primaryTeacherEmployeeId);
    if (teacher && !teacher.isActive) {
      conflicts.push({
        severity: "HARD",
        category: "INVALID_SUBJECT_ASSIGNMENT",
        entryId: entry.id,
        message: `Assigned teacher ${teacher.displayName} is inactive.`,
        remediationHint: "Assign an active qualified teacher to this subject entry.",
        metadata: { teacherEmployeeId: entry.primaryTeacherEmployeeId },
      });
    }

    // Teacher hard & soft availability check
    for (const empId of entryTeacherSet(entry)) {
      const windows = (input.availabilities ?? []).filter(
        (w) =>
          w.employeeId === empId &&
          w.weekday === entry.weekday &&
          (!w.branchId || w.branchId === entry.branchId),
      );
      for (const w of windows) {
        if (!intervalsOverlap(entry.startMinute, entry.endMinute, w.startMinute, w.endMinute)) continue;
        if (w.availabilityType === "UNAVAILABLE") {
          conflicts.push({
            severity: w.isHardConstraint ? "HARD" : "SOFT",
            category: "TEACHER_UNAVAILABLE",
            entryId: entry.id,
            message: `Teacher is marked unavailable on weekday ${entry.weekday} between ${entry.startTime}-${entry.endTime}.`,
            remediationHint: "Move the slot outside the teacher's blocked availability range or assign another qualified teacher.",
            metadata: { teacherEmployeeId: empId, weekday: entry.weekday },
          });
        }
      }
    }

    // Classroom existence, capacity, room type & availability check
    if (entry.classroomId) {
      const room = roomMap.get(entry.classroomId);
      if (room) {
        if (!room.isActive || room.branchId !== entry.branchId) {
          conflicts.push({
            severity: "HARD",
            category: "ROOM_UNAVAILABLE",
            entryId: entry.id,
            message: `Classroom ${room.code} is inactive or belongs to a different branch.`,
            remediationHint: "Select an active room inside the same branch.",
            metadata: { classroomId: room.id, branchId: entry.branchId },
          });
        }
        for (const u of room.unavailableWindows ?? []) {
          if (u.weekday === entry.weekday && intervalsOverlap(entry.startMinute, entry.endMinute, u.startMinute, u.endMinute)) {
            conflicts.push({
              severity: "HARD",
              category: "ROOM_UNAVAILABLE",
              entryId: entry.id,
              message: `Classroom ${room.code} is blocked during ${entry.startTime}-${entry.endTime}.`,
              remediationHint: "Choose a different room or time slot.",
              metadata: { classroomId: room.id, weekday: entry.weekday },
            });
          }
        }
        if ((entry.studentCount ?? 0) > room.capacity) {
          conflicts.push({
            severity: "HARD",
            category: "ROOM_CAPACITY_EXCEEDED",
            entryId: entry.id,
            message: `Room ${room.code} capacity (${room.capacity}) is below group count (${entry.studentCount}).`,
            remediationHint: "Assign a larger classroom or split the teaching group.",
            metadata: { classroomId: room.id, capacity: room.capacity, studentCount: entry.studentCount ?? 0 },
          });
        }
        if (entry.requiredRoomType && room.roomType !== entry.requiredRoomType) {
          conflicts.push({
            severity: "HARD",
            category: "INVALID_ROOM_TYPE",
            entryId: entry.id,
            message: `Subject requires ${entry.requiredRoomType} but room ${room.code} is ${room.roomType}.`,
            remediationHint: `Assign a room of type ${entry.requiredRoomType}.`,
            metadata: { classroomId: room.id, requiredRoomType: entry.requiredRoomType, actualRoomType: room.roomType },
          });
        }
      }
    }
  }

  // 2. Pairwise interval overlaps & cross-branch travel buffer checks
  for (let i = 0; i < input.entries.length; i += 1) {
    const a = input.entries[i]!;
    const aTeachers = entryTeacherSet(a);
    for (let j = i + 1; j < input.entries.length; j += 1) {
      const b = input.entries[j]!;
      if (a.weekday !== b.weekday) continue;
      if (!isoDateRangesOverlap(a.effectiveFrom, a.effectiveTo, b.effectiveFrom, b.effectiveTo)) continue;

      const timeOverlaps = intervalsOverlap(a.startMinute, a.endMinute, b.startMinute, b.endMinute);
      const sharedTeachers = aTeachers.filter((t) => entryTeacherSet(b).includes(t));

      if (timeOverlaps) {
        if (sharedTeachers.length > 0) {
          conflicts.push({
            severity: "HARD",
            category: "TEACHER_OVERLAP",
            entryId: a.id,
            conflictingEntryId: b.id,
            message: `Teacher double-booked on weekday ${a.weekday} (${a.startTime}-${a.endTime} vs ${b.startTime}-${b.endTime}).`,
            remediationHint: "Reschedule one of the conflicting periods or reassign a teacher.",
            metadata: { teacherEmployeeId: sharedTeachers[0]!, weekday: a.weekday },
          });
        }
        if (entryStudentGroupsOverlap(a, b)) {
          conflicts.push({
            severity: "HARD",
            category: "STUDENT_GROUP_OVERLAP",
            entryId: a.id,
            conflictingEntryId: b.id,
            message: `Class section or teaching group has overlapping sessions on weekday ${a.weekday}.`,
            remediationHint: "Ensure each section or elective teaching group attends at most one session per wall-clock window.",
            metadata: { sectionId: a.sectionId ?? b.sectionId ?? "", weekday: a.weekday },
          });
        }
        if (a.classroomId && b.classroomId && a.classroomId === b.classroomId) {
          conflicts.push({
            severity: "HARD",
            category: "ROOM_OVERLAP",
            entryId: a.id,
            conflictingEntryId: b.id,
            message: `Classroom double-booked on weekday ${a.weekday} (${a.startTime}-${a.endTime}).`,
            remediationHint: "Assign an available classroom or move one entry to a free period.",
            metadata: { classroomId: a.classroomId, weekday: a.weekday },
          });
        }
      } else if (sharedTeachers.length > 0 && a.branchId !== b.branchId) {
        const gap = a.endMinute <= b.startMinute ? b.startMinute - a.endMinute : a.startMinute - b.endMinute;
        for (const empId of sharedTeachers) {
          const minTravel = teacherMap.get(empId)?.minBranchTravelMinutes ?? 30;
          if (gap < minTravel) {
            conflicts.push({
              severity: "HARD",
              category: "CROSS_BRANCH_TRAVEL_CONFLICT",
              entryId: a.id,
              conflictingEntryId: b.id,
              message: `Cross-branch gap (${gap}m) is shorter than required travel buffer (${minTravel}m).`,
              remediationHint: `Provide at least ${minTravel} minutes between classes across different branches.`,
              metadata: { teacherEmployeeId: empId, gapMinutes: gap, requiredMinutes: minTravel },
            });
          }
        }
      }
    }
  }

  // 3. Daily/weekly/consecutive teacher workload & section subject distribution checks
  const entriesByTeacher = new Map<string, TimetableValidationEntry[]>();
  for (const entry of input.entries) {
    for (const empId of entryTeacherSet(entry)) {
      const list = entriesByTeacher.get(empId) ?? [];
      list.push(entry);
      entriesByTeacher.set(empId, list);
    }
  }

  for (const [empId, list] of entriesByTeacher.entries()) {
    const rule = teacherMap.get(empId);
    const contractualMax = rule?.contractualMaxWeeklyPeriods ?? 36;
    const preferredMax = rule?.preferredMaxWeeklyPeriods ?? contractualMax;
    const maxDaily = rule?.maxDailyPeriods ?? 8;
    const maxConsec = rule?.maxConsecutivePeriods ?? 4;

    if (list.length > contractualMax) {
      conflicts.push({
        severity: "HARD",
        category: "WORKLOAD_EXCEEDED",
        message: `Teacher scheduled for ${list.length} periods/week, exceeding contractual limit (${contractualMax}).`,
        remediationHint: "Reduce assigned periods or redistribute sections to another teacher.",
        metadata: { teacherEmployeeId: empId, scheduled: list.length, limit: contractualMax },
      });
    } else if (list.length > preferredMax) {
      conflicts.push({
        severity: "SOFT",
        category: "WORKLOAD_EXCEEDED",
        message: `Teacher scheduled for ${list.length} periods/week above preferred cap (${preferredMax}).`,
        remediationHint: "Consider balancing classes across department teachers.",
        metadata: { teacherEmployeeId: empId, scheduled: list.length, preferredLimit: preferredMax },
      });
    }

    const byDay = new Map<number, TimetableValidationEntry[]>();
    for (const e of list) {
      const d = byDay.get(e.weekday) ?? [];
      d.push(e);
      byDay.set(e.weekday, d);
    }
    for (const [day, dayEntries] of byDay.entries()) {
      if (dayEntries.length > maxDaily) {
        conflicts.push({
          severity: "HARD",
          category: "WORKLOAD_EXCEEDED",
          message: `Teacher has ${dayEntries.length} periods on weekday ${day}, exceeding daily cap (${maxDaily}).`,
          remediationHint: "Spread classes evenly across active working days.",
          metadata: { teacherEmployeeId: empId, weekday: day, count: dayEntries.length, limit: maxDaily },
        });
      }
      const sorted = [...dayEntries].sort((x, y) => x.startMinute - y.startMinute);
      let streak = 1;
      for (let k = 1; k < sorted.length; k += 1) {
        const gap = sorted[k]!.startMinute - sorted[k - 1]!.endMinute;
        streak = gap <= 20 ? streak + 1 : 1;
        if (streak > maxConsec) {
          conflicts.push({
            severity: "HARD",
            category: "WORKLOAD_EXCEEDED",
            entryId: sorted[k]!.id,
            message: `Teacher exceeds ${maxConsec} consecutive teaching periods on weekday ${day}.`,
            remediationHint: "Insert a free preparation period to break consecutive load.",
            metadata: { teacherEmployeeId: empId, weekday: day, consecutive: streak, limit: maxConsec },
          });
          break;
        }
      }
    }
  }

  // 4. Requirement completeness & daily subject repetition check
  if (enforceCompleteness && input.requirements) {
    for (const req of input.requirements) {
      const matched = input.entries.filter(
        (e) =>
          e.subjectId === req.subjectId &&
          (req.sectionId ? e.sectionId === req.sectionId : e.teachingGroupId === req.teachingGroupId),
      );
      if (matched.length < req.requiredWeeklyPeriods) {
        conflicts.push({
          severity: "HARD",
          category: "MISSING_REQUIRED_PERIODS",
          message: `Subject ${req.subjectCode} has ${matched.length}/${req.requiredWeeklyPeriods} scheduled weekly periods.`,
          remediationHint: "Schedule the remaining weekly periods or adjust curriculum period targets.",
          metadata: {
            assignmentId: req.assignmentId,
            subjectId: req.subjectId,
            scheduled: matched.length,
            required: req.requiredWeeklyPeriods,
          },
        });
      }
      const perDayCount = new Map<number, number>();
      for (const e of matched) {
        perDayCount.set(e.weekday, (perDayCount.get(e.weekday) ?? 0) + 1);
      }
      for (const [day, count] of perDayCount.entries()) {
        if (count > req.maxPerDay) {
          conflicts.push({
            severity: "SOFT",
            category: "INVALID_SUBJECT_ASSIGNMENT",
            message: `${req.subjectCode} occurs ${count} times on weekday ${day} (maxPerDay=${req.maxPerDay}).`,
            remediationHint: "Spread subject sessions across additional weekdays.",
            metadata: { subjectId: req.subjectId, weekday: day, count, maxPerDay: req.maxPerDay },
          });
        }
      }
    }
  }

  const hardConflictCount = conflicts.filter((c) => c.severity === "HARD").length;
  const softConflictCount = conflicts.filter((c) => c.severity === "SOFT").length;

  // Soft optimization quality score (1000 baseline - penalties + preference bonuses)
  let softScore = 1000 - hardConflictCount * 200 - softConflictCount * 25;
  for (const entry of input.entries) {
    const preferred = (input.availabilities ?? []).some(
      (w) =>
        w.employeeId === entry.primaryTeacherEmployeeId &&
        w.weekday === entry.weekday &&
        w.availabilityType === "PREFERRED" &&
        intervalsOverlap(entry.startMinute, entry.endMinute, w.startMinute, w.endMinute),
    );
    if (preferred) softScore += 10;
  }

  return {
    validForPublication: hardConflictCount === 0,
    hardConflictCount,
    softConflictCount,
    softScore: Math.max(0, softScore),
    conflicts,
  };
}
