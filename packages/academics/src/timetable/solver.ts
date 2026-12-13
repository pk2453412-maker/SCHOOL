import {
  intervalsOverlap,
  type SolverBottleneck,
  type SolverSlotDefinition,
  type SolverTeachingRequirement,
  type TimetableSolverInput,
  type TimetableSolverResult,
  type TimetableValidationEntry,
} from "../types/index";
import { validateTimetableVersion } from "./conflicts";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface SolverTask {
  taskId: string;
  req: SolverTeachingRequirement;
  blockLength: number;
  domainCandidates: CandidatePlacement[];
}

interface CandidatePlacement {
  slotBlock: SolverSlotDefinition[]; // 1 slot for single period, N consecutive slots for lab block
  classroomId: string | null;
  roomPolicy: "FIXED_HOMEROOM" | "SHARED_CLASSROOM" | "SPECIALIZED_LAB" | "COMBINED_GROUP";
  preferenceWeight: number;
}

function createEntryId(): string {
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  const suffix = Math.random().toString(16).slice(2, 10).padEnd(8, "0");
  return `tt-${Date.now().toString(36)}-${suffix}`;
}

function groupsOverlap(a: TimetableValidationEntry, b: TimetableValidationEntry): boolean {
  if (a.sectionId && b.sectionId && a.sectionId === b.sectionId) return true;
  if (a.teachingGroupId && b.teachingGroupId && a.teachingGroupId === b.teachingGroupId) return true;
  const aM = new Set(a.memberSectionIds ?? []);
  const bM = new Set(b.memberSectionIds ?? []);
  if (b.sectionId && aM.has(b.sectionId)) return true;
  if (a.sectionId && bM.has(a.sectionId)) return true;
  for (const s of aM) if (bM.has(s)) return true;
  return false;
}

export function analyzeTimetableFeasibility(input: TimetableSolverInput): SolverBottleneck[] {
  const bottlenecks: SolverBottleneck[] = [];
  const openTeachingSlots = input.slots.filter((s) => s.slotType === "TEACHING" && s.isSchedulableTeaching);

  // 1. Validate locked baseline entries first
  if (input.lockedEntries.length > 0) {
    const lockedCheck = validateTimetableVersion({
      entries: input.lockedEntries,
      slots: input.slots,
      rooms: input.rooms,
      teachers: input.teachers,
      availabilities: input.availabilities,
      requirements: [],
      enforceCompleteness: false,
    });
    for (const conflict of lockedCheck.conflicts) {
      if (conflict.severity === "HARD") {
        bottlenecks.push({
          code: conflict.category,
          severity: "HARD",
          message: `Locked schedule conflict: ${conflict.message}`,
          remediationHint: conflict.remediationHint,
          entityType: "GLOBAL",
        });
      }
    }
  }

  if (input.requirements.length > 0 && openTeachingSlots.length === 0) {
    bottlenecks.push({
      code: "NO_TEACHING_SLOTS",
      severity: "HARD",
      message: "No open TEACHING period slots exist across active working days.",
      remediationHint: "Configure at least one period template with TEACHING slots before generating.",
      entityType: "PERIOD_TEMPLATE",
    });
    return bottlenecks;
  }

  // 2. Section total required periods vs total open teaching periods in branch
  const reqBySection = new Map<string, number>();
  for (const req of input.requirements) {
    if (!req.sectionId) continue;
    reqBySection.set(req.sectionId, (reqBySection.get(req.sectionId) ?? 0) + req.requiredWeeklyPeriods);
  }
  for (const [sectionId, needed] of reqBySection.entries()) {
    const sample = input.requirements.find((r) => r.sectionId === sectionId);
    const branchSlots = openTeachingSlots.filter((s) => s.branchId === sample?.branchId);
    if (needed > branchSlots.length) {
      bottlenecks.push({
        code: "SECTION_SLOT_SHORTAGE",
        severity: "HARD",
        message: `Section requires ${needed} weekly periods, exceeding ${branchSlots.length} available teaching slots.`,
        remediationHint: "Increase daily teaching periods/working days or reduce curriculum weekly period targets.",
        entityType: "SECTION",
        entityId: sectionId,
      });
    }
  }

  // 3. Teacher demand vs contractual cap & non-blocked availability slots
  const reqByTeacher = new Map<string, number>();
  for (const req of input.requirements) {
    reqByTeacher.set(req.primaryTeacherEmployeeId, (reqByTeacher.get(req.primaryTeacherEmployeeId) ?? 0) + req.requiredWeeklyPeriods);
  }
  const teacherMap = new Map(input.teachers.map((t) => [t.employeeId, t]));
  for (const [empId, needed] of reqByTeacher.entries()) {
    const rule = teacherMap.get(empId);
    if (!rule || !rule.isActive) {
      bottlenecks.push({
        code: "INACTIVE_TEACHER",
        severity: "HARD",
        message: `Assigned teacher (${empId}) is inactive or missing profile.`,
        remediationHint: "Reassign subjects to an active teacher.",
        entityType: "TEACHER",
        entityId: empId,
      });
      continue;
    }
    if (needed > rule.contractualMaxWeeklyPeriods) {
      bottlenecks.push({
        code: "TEACHER_OVER_CONTRACTUAL_CAP",
        severity: "HARD",
        message: `${rule.displayName} is assigned ${needed} weekly periods, exceeding contractual maximum ${rule.contractualMaxWeeklyPeriods}.`,
        remediationHint: "Reassign one or more sections to another qualified teacher or increase contractual weekly cap.",
        entityType: "TEACHER",
        entityId: empId,
      });
    }
    const availableCount = openTeachingSlots.filter((slot) => {
      const blocked = input.availabilities.some(
        (w) =>
          w.employeeId === empId &&
          w.availabilityType === "UNAVAILABLE" &&
          w.isHardConstraint &&
          w.weekday === slot.weekday &&
          (!w.branchId || w.branchId === slot.branchId) &&
          intervalsOverlap(slot.startMinute, slot.endMinute, w.startMinute, w.endMinute),
      );
      return !blocked;
    }).length;
    if (needed > availableCount) {
      bottlenecks.push({
        code: "TEACHER_AVAILABILITY_SHORTAGE",
        severity: "HARD",
        message: `${rule.displayName} needs ${needed} periods/week but only ${availableCount} open non-blocked periods remain.`,
        remediationHint: "Relax teacher unavailability windows or split teaching load.",
        entityType: "TEACHER",
        entityId: empId,
      });
    }
  }

  // 4. Room capacity & specialized room availability check
  for (const req of input.requirements) {
    const matchingRooms = input.rooms.filter(
      (r) =>
        r.isActive &&
        r.branchId === req.branchId &&
        r.capacity >= req.studentCount &&
        (!req.requiredRoomType || r.roomType === req.requiredRoomType),
    );
    if (input.rooms.length > 0 && matchingRooms.length === 0) {
      bottlenecks.push({
        code: "SUITABLE_ROOM_MISSING",
        severity: "HARD",
        message: `No active room in branch satisfies capacity >= ${req.studentCount}${req.requiredRoomType ? ` and type ${req.requiredRoomType}` : ""}.`,
        remediationHint: "Add a suitably sized classroom/lab or reduce section capacity.",
        entityType: "ROOM",
        entityId: req.subjectId,
      });
    }
  }

  return bottlenecks;
}

export interface SolverRuntimeCallbacks {
  shouldCancel?: () => boolean;
}

export function solveTimetableSchedule(
  input: TimetableSolverInput,
  callbacks?: SolverRuntimeCallbacks,
): TimetableSolverResult {
  const startedAt = Date.now();
  const rng = mulberry32(input.options.seed || 1);
  const openSlots = input.slots
    .filter((s) => s.slotType === "TEACHING" && s.isSchedulableTeaching)
    .sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute);
  const teacherMap = new Map(input.teachers.map((t) => [t.employeeId, t]));

  const requiredSlotsTotal = input.requirements.reduce((sum, r) => sum + r.requiredWeeklyPeriods, 0);
  const bottlenecks = analyzeTimetableFeasibility(input);

  if (bottlenecks.some((b) => b.severity === "HARD")) {
    const validation = validateTimetableVersion({
      entries: input.lockedEntries,
      slots: input.slots,
      rooms: input.rooms,
      teachers: input.teachers,
      availabilities: input.availabilities,
      requirements: input.requirements,
      enforceCompleteness: true,
    });
    return {
      status: "INFEASIBLE",
      entries: [...input.lockedEntries],
      validation,
      bottlenecks,
      stats: {
        seed: input.options.seed,
        iterations: 0,
        durationMs: Date.now() - startedAt,
        requiredSlots: requiredSlotsTotal,
        scheduledSlots: input.lockedEntries.length,
        lockedSlotsPreserved: input.lockedEntries.length,
        softScore: validation.softScore,
      },
    };
  }

  // Group open slots by branchId+templateId+weekday for consecutive block matching
  const slotsByDayTemplate = new Map<string, SolverSlotDefinition[]>();
  for (const s of openSlots) {
    const key = `${s.branchId}:${s.periodTemplateId}:${s.weekday}`;
    const arr = slotsByDayTemplate.get(key) ?? [];
    arr.push(s);
    slotsByDayTemplate.set(key, arr);
  }
  for (const arr of slotsByDayTemplate.values()) {
    arr.sort((a, b) => a.periodOrder - b.periodOrder);
  }

  // Build tasks subtracting locked baseline placements
  const tasks: SolverTask[] = [];
  for (const req of input.requirements) {
    const existingLocked = input.lockedEntries.filter(
      (e) =>
        e.subjectId === req.subjectId &&
        (req.sectionId ? e.sectionId === req.sectionId : e.teachingGroupId === req.teachingGroupId),
    ).length;
    let remaining = Math.max(0, req.requiredWeeklyPeriods - existingLocked);
    const blockLen = Math.max(1, req.consecutivePeriodsRequired);

    const reqTasks: SolverTask[] = [];
    while (remaining > 0) {
      const len = blockLen > 1 && remaining >= blockLen ? blockLen : 1;
      remaining -= len;

      const candidateRooms = input.rooms.filter(
        (r) =>
          r.isActive &&
          r.branchId === req.branchId &&
          r.capacity >= req.studentCount &&
          (!req.requiredRoomType || r.roomType === req.requiredRoomType),
      );
      // Order homeroom first if compatible, else general shared classrooms
      const preferredRooms = [...candidateRooms].sort((a, b) => {
        if (a.id === req.homeroomClassroomId) return -1;
        if (b.id === req.homeroomClassroomId) return 1;
        return a.capacity - b.capacity;
      });
      const roomPool: Array<{ id: string | null; policy: CandidatePlacement["roomPolicy"] }> =
        preferredRooms.length > 0
          ? preferredRooms.slice(0, 6).map((r) => ({
              id: r.id,
              policy: req.requiredRoomType && req.requiredRoomType !== "STANDARD_CLASSROOM"
                ? "SPECIALIZED_LAB"
                : r.id === req.homeroomClassroomId
                ? "FIXED_HOMEROOM"
                : "SHARED_CLASSROOM",
            }))
          : [{ id: req.homeroomClassroomId ?? null, policy: "FIXED_HOMEROOM" }];

      const candidates: CandidatePlacement[] = [];
      for (const [, daySlots] of slotsByDayTemplate.entries()) {
        if (daySlots[0]!.branchId !== req.branchId) continue;
        for (let idx = 0; idx <= daySlots.length - len; idx += 1) {
          const block = daySlots.slice(idx, idx + len);
          // Must be adjacent periods with no non-teaching break gap larger than 10m inside double lab
          let validAdjacent = true;
          for (let b = 1; b < block.length; b += 1) {
            if (block[b]!.periodOrder !== block[b - 1]!.periodOrder + 1 && block[b]!.startMinute - block[b - 1]!.endMinute > 20) {
              validAdjacent = false;
              break;
            }
          }
          if (!validAdjacent) continue;

          // Static teacher unavailability check
          const teacherBlocked = block.some((sl) =>
            input.availabilities.some(
              (w) =>
                w.employeeId === req.primaryTeacherEmployeeId &&
                w.availabilityType === "UNAVAILABLE" &&
                w.isHardConstraint &&
                w.weekday === sl.weekday &&
                (!w.branchId || w.branchId === sl.branchId) &&
                intervalsOverlap(sl.startMinute, sl.endMinute, w.startMinute, w.endMinute),
            ),
          );
          if (teacherBlocked) continue;

          for (const roomOpt of roomPool) {
            // Static room block & locked collision pre-filter
            const collidesStatic = block.some((sl) =>
              input.lockedEntries.some(
                (lk) =>
                  lk.weekday === sl.weekday &&
                  intervalsOverlap(sl.startMinute, sl.endMinute, lk.startMinute, lk.endMinute) &&
                  (lk.primaryTeacherEmployeeId === req.primaryTeacherEmployeeId ||
                    (lk.sectionId && lk.sectionId === req.sectionId) ||
                    (lk.teachingGroupId && lk.teachingGroupId === req.teachingGroupId) ||
                    (roomOpt.id && lk.classroomId === roomOpt.id)),
              ),
            );
            if (collidesStatic) continue;

            let prefWeight = Math.round(rng() * 5);
            const preferredWindow = block.some((sl) =>
              input.availabilities.some(
                (w) =>
                  w.employeeId === req.primaryTeacherEmployeeId &&
                  w.availabilityType === "PREFERRED" &&
                  w.weekday === sl.weekday &&
                  intervalsOverlap(sl.startMinute, sl.endMinute, w.startMinute, w.endMinute),
              ),
            );
            if (preferredWindow && input.options.respectPreferredTeacherWindows !== false) prefWeight += 25;
            if (
              req.preferredPeriodOrders?.length &&
              block.every((sl) => req.preferredPeriodOrders!.includes(sl.periodOrder)) &&
              input.options.respectPreferredSubjectPeriods !== false
            ) {
              prefWeight += 15;
            }
            candidates.push({
              slotBlock: block,
              classroomId: roomOpt.id,
              roomPolicy: roomOpt.policy,
              preferenceWeight: prefWeight,
            });
          }
        }
      }

      reqTasks.push({
        taskId: `${req.assignmentId}:${reqTasks.length}`,
        req,
        blockLength: len,
        domainCandidates: candidates.sort((a, b) => b.preferenceWeight - a.preferenceWeight),
      });
    }
    tasks.push(...reqTasks);
  }

  for (const t of tasks) {
    if (t.domainCandidates.length === 0) {
      bottlenecks.push({
        code: "ZERO_DOMAIN_TASK",
        severity: "HARD",
        message: `Subject ${t.req.subjectCode} (${t.blockLength}-period block) has zero conflict-free candidate slots against locked entries and teacher unavailability.`,
        remediationHint: "Unlock conflicting manual entries, switch consecutive period requirement, or free teacher availability.",
        entityType: "SECTION",
        entityId: t.req.sectionId ?? t.req.teachingGroupId ?? t.req.academicClassId,
      });
    }
  }
  if (bottlenecks.length > 0) {
    const validation = validateTimetableVersion({
      entries: input.lockedEntries,
      slots: input.slots,
      rooms: input.rooms,
      teachers: input.teachers,
      availabilities: input.availabilities,
      requirements: input.requirements,
      enforceCompleteness: true,
    });
    return {
      status: "INFEASIBLE",
      entries: [...input.lockedEntries],
      validation,
      bottlenecks,
      stats: {
        seed: input.options.seed,
        iterations: 0,
        durationMs: Date.now() - startedAt,
        requiredSlots: requiredSlotsTotal,
        scheduledSlots: input.lockedEntries.length,
        lockedSlotsPreserved: input.lockedEntries.length,
        softScore: validation.softScore,
      },
    };
  }

  // Active entries array seeded with locked entries
  const workingEntries: TimetableValidationEntry[] = [...input.lockedEntries];
  let bestPartial: TimetableValidationEntry[] = [...input.lockedEntries];
  let iterations = 0;
  let timedOut = false;
  let cancelled = false;
  const assignedTaskIndices = new Set<number>();

  function buildEntriesForPlacement(task: SolverTask, cand: CandidatePlacement): TimetableValidationEntry[] {
    return cand.slotBlock.map((slot) => ({
      id: createEntryId(),
      branchId: task.req.branchId,
      shiftId: slot.shiftId,
      periodTemplateId: slot.periodTemplateId,
      periodSlotId: slot.periodSlotId,
      weekday: slot.weekday,
      startTime: slot.startTime,
      endTime: slot.endTime,
      startMinute: slot.startMinute,
      endMinute: slot.endMinute,
      academicClassId: task.req.academicClassId,
      sectionId: task.req.sectionId ?? null,
      teachingGroupId: task.req.teachingGroupId ?? null,
      memberSectionIds: task.req.memberSectionIds ?? [],
      subjectId: task.req.subjectId,
      subjectCode: task.req.subjectCode,
      subjectName: task.req.subjectName,
      primaryTeacherEmployeeId: task.req.primaryTeacherEmployeeId,
      coTeacherEmployeeIds: task.req.coTeacherEmployeeIds ?? [],
      classroomId: cand.classroomId,
      roomPolicy: cand.roomPolicy,
      activityType: task.blockLength > 1 ? "PRACTICAL" : "THEORY",
      effectiveFrom: input.effectiveFrom,
      effectiveTo: input.effectiveTo,
      isLocked: false,
      periodOrder: slot.periodOrder,
      slotType: slot.slotType,
      isSchedulableTeaching: slot.isSchedulableTeaching,
      studentCount: task.req.studentCount,
      requiredRoomType: task.req.requiredRoomType ?? null,
    }));
  }

  function isPlacementValid(task: SolverTask, cand: CandidatePlacement): boolean {
    const teacherRule = teacherMap.get(task.req.primaryTeacherEmployeeId);
    const minTravel = teacherRule?.minBranchTravelMinutes ?? 30;
    const maxDaily = teacherRule?.maxDailyPeriods ?? 8;
    const maxConsec = teacherRule?.maxConsecutivePeriods ?? 4;
    const firstSlot = cand.slotBlock[0]!;

    // Teacher daily cap & consecutive cap check + direct resource overlap checks
    let teacherDayCount = 0;
    const teacherDayMinutes: Array<{ start: number; end: number }> = [];
    for (const sl of cand.slotBlock) {
      teacherDayMinutes.push({ start: sl.startMinute, end: sl.endMinute });
    }

    for (const existing of workingEntries) {
      if (existing.weekday === firstSlot.weekday && existing.primaryTeacherEmployeeId === task.req.primaryTeacherEmployeeId) {
        teacherDayCount += 1;
        teacherDayMinutes.push({ start: existing.startMinute, end: existing.endMinute });
      }
      if (existing.weekday !== firstSlot.weekday) continue;

      for (const sl of cand.slotBlock) {
        const overlaps = intervalsOverlap(sl.startMinute, sl.endMinute, existing.startMinute, existing.endMinute);
        if (overlaps) {
          if (existing.primaryTeacherEmployeeId === task.req.primaryTeacherEmployeeId) return false;
          if (cand.classroomId && existing.classroomId === cand.classroomId) return false;
          const probeEntry: TimetableValidationEntry = {
            ...existing,
            sectionId: task.req.sectionId ?? null,
            teachingGroupId: task.req.teachingGroupId ?? null,
            memberSectionIds: task.req.memberSectionIds ?? [],
          };
          if (groupsOverlap(probeEntry, existing)) return false;
        } else if (existing.primaryTeacherEmployeeId === task.req.primaryTeacherEmployeeId && existing.branchId !== task.req.branchId) {
          const gap = existing.endMinute <= sl.startMinute ? sl.startMinute - existing.endMinute : sl.startMinute - existing.endMinute;
          if (gap < minTravel) return false;
        }
      }
    }

    if (teacherDayCount + cand.slotBlock.length > maxDaily) return false;
    teacherDayMinutes.sort((a, b) => a.start - b.start);
    let streak = 1;
    for (let k = 1; k < teacherDayMinutes.length; k += 1) {
      const gap = teacherDayMinutes[k]!.start - teacherDayMinutes[k - 1]!.end;
      streak = gap <= 20 ? streak + 1 : 1;
      if (streak > maxConsec) return false;
    }
    return true;
  }

  function pickNextTaskMrv(): { taskIdx: number; legal: CandidatePlacement[] } | null {
    let chosenIdx = -1;
    let chosenLegal: CandidatePlacement[] = [];
    for (let i = 0; i < tasks.length; i += 1) {
      if (assignedTaskIndices.has(i)) continue;
      const task = tasks[i]!;
      const legal = task.domainCandidates.filter((c) => isPlacementValid(task, c));
      if (legal.length === 0) return { taskIdx: i, legal: [] }; // Forward-checking fail-fast!
      if (
        chosenIdx === -1 ||
        legal.length < chosenLegal.length ||
        (legal.length === chosenLegal.length && task.req.priority > tasks[chosenIdx]!.req.priority)
      ) {
        chosenIdx = i;
        chosenLegal = legal;
      }
    }
    if (chosenIdx === -1) return null;
    return { taskIdx: chosenIdx, legal: chosenLegal };
  }

  function backtrack(): boolean {
    if (callbacks?.shouldCancel?.()) {
      cancelled = true;
      return false;
    }
    iterations += 1;
    if (iterations >= input.options.maxIterations || Date.now() - startedAt >= input.options.maxDurationMs) {
      timedOut = true;
      return false;
    }

    if (workingEntries.length > bestPartial.length) {
      bestPartial = [...workingEntries];
    }

    const next = pickNextTaskMrv();
    if (!next) return true; // All tasks assigned!
    if (next.legal.length === 0) return false;

    const task = tasks[next.taskIdx]!;
    // Order candidates preferring days where same subject is not already scheduled (spread!)
    const dayCounts = new Map<number, number>();
    for (const e of workingEntries) {
      if (e.subjectId === task.req.subjectId && e.sectionId === task.req.sectionId) {
        dayCounts.set(e.weekday, (dayCounts.get(e.weekday) ?? 0) + 1);
      }
    }
    const orderedLegal = [...next.legal].sort((a, b) => {
      const aDayLoad = dayCounts.get(a.slotBlock[0]!.weekday) ?? 0;
      const bDayLoad = dayCounts.get(b.slotBlock[0]!.weekday) ?? 0;
      if (input.options.preferEvenDailySpread !== false && aDayLoad !== bDayLoad) {
        return aDayLoad - bDayLoad;
      }
      return b.preferenceWeight - a.preferenceWeight;
    });

    assignedTaskIndices.add(next.taskIdx);
    for (const cand of orderedLegal) {
      const created = buildEntriesForPlacement(task, cand);
      workingEntries.push(...created);
      const solved = backtrack();
      if (solved) return true;
      workingEntries.length -= created.length;
      if (timedOut || cancelled) break;
    }
    assignedTaskIndices.delete(next.taskIdx);
    return false;
  }

  const solved = backtrack();

  if (cancelled) {
    const validation = validateTimetableVersion({
      entries: bestPartial,
      slots: input.slots,
      rooms: input.rooms,
      teachers: input.teachers,
      availabilities: input.availabilities,
      requirements: input.requirements,
      enforceCompleteness: true,
    });
    return {
      status: "CANCELLED",
      entries: bestPartial,
      validation,
      bottlenecks: [
        {
          code: "SOLVER_CANCELLED",
          severity: "WARNING",
          message: "Timetable solver was cancelled before completion.",
          remediationHint: "Re-run solver or inspect partial placements.",
          entityType: "GLOBAL",
        },
      ],
      stats: {
        seed: input.options.seed,
        iterations,
        durationMs: Date.now() - startedAt,
        requiredSlots: requiredSlotsTotal,
        scheduledSlots: bestPartial.length,
        lockedSlotsPreserved: input.lockedEntries.length,
        softScore: validation.softScore,
      },
    };
  }

  if (!solved) {
    const partial = bestPartial.length > input.lockedEntries.length;
    const status = timedOut ? (partial ? "PARTIAL" : "TIMED_OUT") : "INFEASIBLE";
    const validation = validateTimetableVersion({
      entries: bestPartial,
      slots: input.slots,
      rooms: input.rooms,
      teachers: input.teachers,
      availabilities: input.availabilities,
      requirements: input.requirements,
      enforceCompleteness: true,
    });
    return {
      status,
      entries: bestPartial,
      validation,
      bottlenecks: [
        {
          code: status === "INFEASIBLE" ? "SEARCH_EXHAUSTED_INFEASIBLE" : "SOLVER_BUDGET_REACHED",
          severity: "HARD",
          message:
            status === "INFEASIBLE"
              ? "No complete valid assignment exists under current hard constraints."
              : `Solver hit time/iteration limit (${iterations} iterations, ${Date.now() - startedAt}ms).`,
          remediationHint:
            status === "INFEASIBLE"
              ? "Check teacher availability overlaps, lab double-period room contention, or section slot tightness."
              : "Increase maxDurationMs/maxIterations or lock critical periods before re-running.",
          entityType: "GLOBAL",
        },
      ],
      stats: {
        seed: input.options.seed,
        iterations,
        durationMs: Date.now() - startedAt,
        requiredSlots: requiredSlotsTotal,
        scheduledSlots: bestPartial.length,
        lockedSlotsPreserved: input.lockedEntries.length,
        softScore: validation.softScore,
      },
    };
  }

  const finalValidation = validateTimetableVersion({
    entries: workingEntries,
    slots: input.slots,
    rooms: input.rooms,
    teachers: input.teachers,
    availabilities: input.availabilities,
    requirements: input.requirements,
    enforceCompleteness: true,
  });

  return {
    status: finalValidation.validForPublication ? "COMPLETED" : "PARTIAL",
    entries: workingEntries,
    validation: finalValidation,
    bottlenecks: [],
    stats: {
      seed: input.options.seed,
      iterations,
      durationMs: Date.now() - startedAt,
      requiredSlots: requiredSlotsTotal,
      scheduledSlots: workingEntries.length,
      lockedSlotsPreserved: input.lockedEntries.length,
      softScore: finalValidation.softScore,
    },
  };
}
