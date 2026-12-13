export type SubjectCategory =
  | "CORE"
  | "ELECTIVE"
  | "OPTIONAL"
  | "PRACTICAL"
  | "LANGUAGE"
  | "CO_CURRICULAR"
  | "ACTIVITY";

export type ClassroomType =
  | "STANDARD_CLASSROOM"
  | "SCIENCE_LAB"
  | "COMPUTER_LAB"
  | "LIBRARY"
  | "MUSIC_ROOM"
  | "ART_ROOM"
  | "AUDITORIUM"
  | "SPORTS_FACILITY"
  | "EXAMINATION_HALL"
  | "OTHER";

export type PeriodSlotType =
  | "TEACHING"
  | "ASSEMBLY"
  | "SHORT_BREAK"
  | "LUNCH"
  | "ACTIVITY"
  | "LIBRARY"
  | "SPORTS"
  | "OTHER";

export type TimetableLifecycleStatus =
  | "DRAFT"
  | "IN_REVIEW"
  | "APPROVED"
  | "PUBLISHED"
  | "SUPERSEDED"
  | "ARCHIVED";

export type TimetableGenerationStatus =
  | "QUEUED"
  | "VALIDATING_INPUT"
  | "GENERATING"
  | "VALIDATING_RESULT"
  | "COMPLETED"
  | "PARTIAL"
  | "INFEASIBLE"
  | "TIMED_OUT"
  | "FAILED"
  | "CANCELLED";

export type TimetableConflictSeverity = "HARD" | "SOFT";

export type TimetableConflictCategory =
  | "TEACHER_OVERLAP"
  | "STUDENT_GROUP_OVERLAP"
  | "ROOM_OVERLAP"
  | "TEACHER_UNAVAILABLE"
  | "ROOM_UNAVAILABLE"
  | "INVALID_PERIOD"
  | "ROOM_CAPACITY_EXCEEDED"
  | "INVALID_ROOM_TYPE"
  | "WORKLOAD_EXCEEDED"
  | "MISSING_REQUIRED_PERIODS"
  | "INVALID_SUBJECT_ASSIGNMENT"
  | "CROSS_BRANCH_TRAVEL_CONFLICT"
  | "LOCKED_ENTRY_CONFLICT";

export type RoomAllocationPolicy =
  | "FIXED_HOMEROOM"
  | "SHARED_CLASSROOM"
  | "SPECIALIZED_LAB"
  | "COMBINED_GROUP";

export type TimetableOverrideType =
  | "CANCELLED"
  | "RESCHEDULED"
  | "ROOM_CHANGED"
  | "SUBSTITUTE_TEACHER"
  | "EXTRA_CLASS";

export interface SolverSlotDefinition {
  periodSlotId: string;
  periodTemplateId: string;
  shiftId: string;
  branchId: string;
  weekday: number;
  periodOrder: number;
  code: string;
  label: string;
  startTime: string;
  endTime: string;
  startMinute: number;
  endMinute: number;
  slotType: PeriodSlotType;
  isSchedulableTeaching: boolean;
}

export interface SolverTeacherRule {
  employeeId: string;
  displayName: string;
  qualifiedSubjectIds: string[];
  eligibleGradeIds: string[];
  contractualMaxWeeklyPeriods: number;
  preferredMaxWeeklyPeriods: number;
  maxDailyPeriods: number;
  maxConsecutivePeriods: number;
  minBranchTravelMinutes: number;
  isActive: boolean;
}

export interface SolverTeacherAvailabilityWindow {
  employeeId: string;
  branchId?: string | null;
  weekday: number;
  startMinute: number;
  endMinute: number;
  availabilityType: "AVAILABLE" | "UNAVAILABLE" | "PREFERRED";
  isHardConstraint: boolean;
}

export interface SolverRoomDefinition {
  id: string;
  branchId: string;
  code: string;
  name: string;
  capacity: number;
  roomType: ClassroomType;
  isShared: boolean;
  isActive: boolean;
  unavailableWindows?: Array<{ weekday: number; startMinute: number; endMinute: number }>;
}

export interface SolverTeachingRequirement {
  assignmentId: string;
  branchId: string;
  academicClassId: string;
  gradeLevelId?: string | null;
  sectionId?: string | null;
  teachingGroupId?: string | null;
  memberSectionIds?: string[];
  studentCount: number;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  primaryTeacherEmployeeId: string;
  coTeacherEmployeeIds?: string[];
  requiredWeeklyPeriods: number;
  consecutivePeriodsRequired: number;
  maxPerDay: number;
  requiredRoomType?: ClassroomType | null;
  homeroomClassroomId?: string | null;
  preferredPeriodOrders?: number[];
  priority: number;
}

export interface TimetableValidationEntry {
  id: string;
  branchId: string;
  shiftId: string;
  periodTemplateId: string;
  periodSlotId: string;
  weekday: number;
  startTime: string;
  endTime: string;
  startMinute: number;
  endMinute: number;
  academicClassId: string;
  sectionId?: string | null;
  teachingGroupId?: string | null;
  memberSectionIds?: string[];
  subjectId: string;
  subjectCode?: string;
  subjectName?: string;
  primaryTeacherEmployeeId: string;
  coTeacherEmployeeIds?: string[];
  classroomId?: string | null;
  roomPolicy: RoomAllocationPolicy;
  activityType: string;
  effectiveFrom: string;
  effectiveTo: string;
  isLocked: boolean;
  periodOrder?: number;
  slotType?: PeriodSlotType;
  isSchedulableTeaching?: boolean;
  studentCount?: number;
  requiredRoomType?: ClassroomType | null;
}

export interface DetectedTimetableConflict {
  severity: TimetableConflictSeverity;
  category: TimetableConflictCategory;
  entryId?: string | null;
  conflictingEntryId?: string | null;
  message: string;
  remediationHint: string;
  metadata: Record<string, string | number | boolean>;
}

export interface TimetableValidationReport {
  validForPublication: boolean;
  hardConflictCount: number;
  softConflictCount: number;
  softScore: number;
  conflicts: DetectedTimetableConflict[];
}

export interface SolverGenerationOptions {
  seed: number;
  maxDurationMs: number;
  maxIterations: number;
  avoidSameSubjectBackToBack?: boolean;
  preferEvenDailySpread?: boolean;
  respectPreferredTeacherWindows?: boolean;
  respectPreferredSubjectPeriods?: boolean;
}

export interface SolverBottleneck {
  code: string;
  severity: "HARD" | "WARNING";
  message: string;
  remediationHint: string;
  entityType: "TEACHER" | "SECTION" | "TEACHING_GROUP" | "ROOM" | "PERIOD_TEMPLATE" | "GLOBAL";
  entityId?: string;
}

export interface TimetableSolverInput {
  schoolId: string;
  effectiveFrom: string;
  effectiveTo: string;
  slots: SolverSlotDefinition[];
  rooms: SolverRoomDefinition[];
  teachers: SolverTeacherRule[];
  availabilities: SolverTeacherAvailabilityWindow[];
  requirements: SolverTeachingRequirement[];
  lockedEntries: TimetableValidationEntry[];
  options: SolverGenerationOptions;
}

export interface TimetableSolverResult {
  status: Extract<
    TimetableGenerationStatus,
    "COMPLETED" | "PARTIAL" | "INFEASIBLE" | "TIMED_OUT" | "CANCELLED"
  >;
  entries: TimetableValidationEntry[];
  validation: TimetableValidationReport;
  bottlenecks: SolverBottleneck[];
  stats: {
    seed: number;
    iterations: number;
    durationMs: number;
    requiredSlots: number;
    scheduledSlots: number;
    lockedSlotsPreserved: number;
    softScore: number;
  };
}

export interface TeacherWorkloadMetric {
  employeeId: string;
  displayName?: string;
  requiredWeeklyPeriods: number;
  scheduledWeeklyPeriods: number;
  scheduledTeachingMinutes: number;
  dailyPeriods: Record<number, number>;
  maxConsecutiveObserved: number;
  freePeriodsCount: number;
  assignedClassesCount: number;
  assignedSubjectsCount: number;
  crossBranchCount: number;
  contractualMaxWeeklyPeriods: number;
  preferredMaxWeeklyPeriods: number;
  maxDailyPeriods: number;
  maxConsecutivePeriods: number;
  exceedsContractualLimit: boolean;
  exceedsPreferredLimit: boolean;
  exceedsDailyLimit: boolean;
  exceedsConsecutiveLimit: boolean;
}

export interface SubstituteCandidateRecommendation {
  employeeId: string;
  displayName: string;
  score: number;
  isQualifiedForSubject: boolean;
  isEligibleForGrade: boolean;
  isFreeAtSlot: boolean;
  respectsBranchTravel: boolean;
  currentDailyPeriods: number;
  maxDailyPeriods: number;
  currentWeeklyPeriods: number;
  contractualMaxWeeklyPeriods: number;
  rejectionReason: string | null;
  reasons: string[];
}

export interface AcademicFutureIntegrationContract {
  module: "ATTENDANCE" | "EXAMINATIONS" | "HOMEWORK" | "FEES" | "SELF_SERVICE";
  targetPhase: string;
  status: "CONTRACT_READY";
  providedContextKeys: string[];
  notes: string;
}

export function parseTimeToMinutes(hhmm: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) throw new Error(`Invalid HH:MM time value: ${hhmm}`);
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    throw new Error(`Out-of-range HH:MM time value: ${hhmm}`);
  }
  return hours * 60 + minutes;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.floor(totalMinutes)));
  const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mm = String(clamped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function isoDateRangesOverlap(aFrom: string, aTo: string, bFrom: string, bTo: string): boolean {
  return aFrom <= bTo && bFrom <= aTo;
}
