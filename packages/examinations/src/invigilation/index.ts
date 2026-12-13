export interface InvigilatorDutyInput {
  employeeId: string;
  employeeBranchId: string | null;
  scheduleBranchId: string;
  examDateIso: string;
  startMinute: number;
  endMinute: number;
  approvedLeaveDates: ReadonlySet<string>;
  existingDuties: ReadonlyArray<{
    examDateIso: string;
    startMinute: number;
    endMinute: number;
    roomId: string;
  }>;
  regularTeachingOverlap?: boolean;
  targetRoomId: string;
}

/** Validates invigilator assignment against Phase 20 approved leave, duty overlaps, and branch rules. */
export function validateInvigilatorAssignment(input: InvigilatorDutyInput): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (input.employeeBranchId && input.employeeBranchId !== input.scheduleBranchId) {
    reasons.push("Employee primary branch differs from examination room branch");
  }
  if (input.approvedLeaveDates.has(input.examDateIso)) {
    reasons.push(`Employee has approved leave on ${input.examDateIso} and cannot be assigned invigilation`);
  }
  if (input.regularTeachingOverlap) {
    reasons.push("Employee has a conflicting regular timetable teaching commitment");
  }
  for (const existing of input.existingDuties) {
    if (
      existing.examDateIso === input.examDateIso &&
      existing.startMinute < input.endMinute &&
      input.startMinute < existing.endMinute
    ) {
      reasons.push(`Overlapping invigilation duty already assigned on ${input.examDateIso} (room ${existing.roomId})`);
    }
  }
  return { ok: reasons.length === 0, reasons };
}
