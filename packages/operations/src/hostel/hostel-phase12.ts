import { z } from "zod";

export const hostelBedVisualStatuses = [
  "AVAILABLE",
  "OCCUPIED",
  "RESERVED",
  "MAINTENANCE",
  "INACTIVE",
] as const;
export type HostelBedVisualStatus = (typeof hostelBedVisualStatuses)[number];

export const hostelStudentPresenceStates = [
  "PRESENT",
  "ON_LEAVE",
  "OUTPASS_ACTIVE",
  "EXCEPTION",
  "PENDING",
] as const;
export type HostelStudentPresenceState = (typeof hostelStudentPresenceStates)[number];

export const hostelAttendanceSessionTypes = [
  "MORNING",
  "AFTERNOON",
  "EVENING",
  "NIGHT",
  "STUDY",
  "MESS",
  "SPECIAL",
] as const;
export type HostelAttendanceSessionType = (typeof hostelAttendanceSessionTypes)[number];

export const hostelRoomTypes = [
  "SINGLE",
  "DOUBLE_SHARING",
  "TRIPLE_SHARING",
  "MULTI_SHARING",
  "DORMITORY",
  "SPECIAL_ACCOMMODATION",
  "STANDARD",
] as const;
export type HostelRoomType = (typeof hostelRoomTypes)[number];

export const hostelTransferCategories = [
  "BED_CHANGE",
  "ROOM_CHANGE",
  "FLOOR_CHANGE",
  "BUILDING_CHANGE",
  "TEMPORARY_ACCOMMODATION",
  "MAINTENANCE_TRANSFER",
  "SPECIAL_ACCOMMODATION",
] as const;

export const hostelLeaveCategories = [
  "HOME_LEAVE",
  "WEEKEND_LEAVE",
  "FESTIVAL_LEAVE",
  "FAMILY_FUNCTION",
  "EMERGENCY_LEAVE",
  "MEDICAL_LEAVE",
  "SCHOOL_VACATION",
  "OTHER",
] as const;

export const hostelOutpassCategories = [
  "LOCAL_OUTING",
  "WEEKEND_OUTING",
  "PARENT_PICKUP",
  "MEDICAL_APPOINTMENT",
  "ACADEMIC_ACTIVITY",
  "SPORTS_ACTIVITY",
  "EMERGENCY_DEPARTURE",
  "OTHER",
] as const;

export const hostelHandoverVerificationMethods = [
  "GUARDIAN_ID_CARD",
  "GUARDIAN_QR",
  "OTP_VERIFICATION",
  "PICKUP_PIN",
  "SCHOOL_CONFIRMATION",
] as const;

export const createHostelBuildingSchema = z
  .object({
    hostelId: z.string().uuid(),
    code: z.string().trim().min(2).max(32).regex(/^[A-Za-z0-9_-]+$/),
    name: z.string().trim().min(2).max(100),
    status: z.enum(["ACTIVE", "MAINTENANCE", "INACTIVE"]).default("ACTIVE"),
  })
  .strict();

export const createHostelFloorSchema = z
  .object({
    hostelId: z.string().uuid(),
    buildingId: z.string().uuid(),
    name: z.string().trim().min(1).max(48),
    sortOrder: z.number().int().min(-5).max(50).default(0),
    status: z.enum(["ACTIVE", "MAINTENANCE", "INACTIVE"]).default("ACTIVE"),
  })
  .strict();

export const updateHostelBedStatusSchema = z
  .object({
    bedId: z.string().uuid(),
    status: z.enum(["AVAILABLE", "RESERVED", "MAINTENANCE", "INACTIVE"]),
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

export const hostelTransferSchema = z
  .object({
    allocationId: z.string().uuid(),
    targetBedId: z.string().uuid(),
    category: z.enum(hostelTransferCategories),
    isTemporary: z.boolean().default(false),
    effectiveDate: z.string().date(),
    expectedReturnDate: z.string().date().nullable().optional(),
    reason: z.string().trim().min(3).max(400),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export const hostelCheckInSchema = z
  .object({
    allocationId: z.string().uuid(),
    guardianAccompanying: z.string().trim().max(120).optional(),
    documentsVerified: z.boolean(),
    roomConditionOk: z.boolean(),
    issuedItems: z.array(z.string().trim().min(2).max(80)).max(25).default([]),
    remarks: z.string().trim().max(400).optional(),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export const hostelCheckoutClearanceSchema = z
  .object({
    allocationId: z.string().uuid(),
    category: z.enum([
      "SESSION_COMPLETION",
      "HOSTEL_WITHDRAWAL",
      "STUDENT_TRANSFER",
      "GRADUATION",
      "ACCOMMODATION_CHANGE",
      "OTHER",
    ]),
    roomInspected: z.literal(true),
    bedConditionOk: z.boolean(),
    keysReturned: z.boolean(),
    itemsReturned: z.boolean(),
    messCleared: z.boolean(),
    accountsCleared: z.boolean().default(false),
    remarks: z.string().trim().max(400).optional(),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export const hostelSessionAttendanceBatchSchema = z
  .object({
    hostelId: z.string().uuid(),
    sessionType: z.enum(hostelAttendanceSessionTypes),
    attendanceDate: z.string().date(),
    records: z
      .array(
        z.object({
          allocationId: z.string().uuid(),
          status: z.enum(["PRESENT", "ABSENT", "ON_LEAVE", "OUTPASS_ACTIVE", "UNKNOWN"]),
          remarks: z.string().trim().max(240).optional(),
          sourceMethod: z.enum(["MANUAL", "QR_SCAN", "OFFLINE_SYNC"]).default("MANUAL"),
        }),
      )
      .min(1)
      .max(200),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export const hostelVisitorCreateSchema = z
  .object({
    hostelId: z.string().uuid(),
    studentId: z.string().uuid().optional().nullable(),
    visitorName: z.string().trim().min(2).max(120),
    category: z.enum(["PARENT", "GUARDIAN", "RELATIVE", "STAFF", "MAINTENANCE", "VENDOR", "OTHER"]),
    contactPhone: z.string().trim().max(40).optional(),
    purpose: z.string().trim().min(3).max(300),
    expectedCheckoutAt: z.string().datetime(),
    guardianRelationshipId: z.string().uuid().optional().nullable(),
    identityVerified: z.boolean().default(false),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export const hostelMessMenuSchema = z
  .object({
    hostelId: z.string().uuid(),
    menuDate: z.string().date(),
    mealType: z.enum(["BREAKFAST", "MID_MORNING", "LUNCH", "EVENING_SNACK", "DINNER", "SPECIAL"]),
    itemsText: z.string().trim().min(3).max(500),
    servingTime: z.string().trim().max(40).optional(),
    allergenInfo: z.string().trim().max(200).optional(),
    publishNow: z.boolean().default(true),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export const hostelMealAttendanceSchema = z
  .object({
    hostelId: z.string().uuid(),
    menuDate: z.string().date(),
    mealType: z.enum(["BREAKFAST", "MID_MORNING", "LUNCH", "EVENING_SNACK", "DINNER", "SPECIAL"]),
    servedCount: z.number().int().min(0).max(5000),
    wastageKg: z.number().min(0).max(1000).optional(),
    remarks: z.string().trim().max(300).optional(),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export const hostelOperationalRecordSchema = z.discriminatedUnion("recordKind", [
  z.object({
    recordKind: z.literal("INSPECTION"),
    hostelId: z.string().uuid(),
    roomId: z.string().uuid(),
    category: z.string().trim().min(2).max(60),
    passed: z.boolean(),
    observations: z.string().trim().min(3).max(500),
    followUpRequired: z.boolean().default(false),
    idempotencyKey: z.string().trim().min(8).max(128),
  }),
  z.object({
    recordKind: z.literal("HOUSEKEEPING"),
    hostelId: z.string().uuid(),
    areaLabel: z.string().trim().min(2).max(120),
    completed: z.boolean(),
    remarks: z.string().trim().max(300).optional(),
    idempotencyKey: z.string().trim().min(8).max(128),
  }),
  z.object({
    recordKind: z.literal("MAINTENANCE"),
    hostelId: z.string().uuid(),
    roomId: z.string().uuid().optional().nullable(),
    category: z.string().trim().min(2).max(60),
    priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
    description: z.string().trim().min(4).max(600),
    action: z.enum(["REPORT", "COMPLETE", "CLEAR_ROOM"]).default("REPORT"),
    clearedByAuthorizedStaff: z.boolean().default(false),
    targetTicketId: z.string().trim().max(80).optional(),
    idempotencyKey: z.string().trim().min(8).max(128),
  }),
  z.object({
    recordKind: z.literal("INVENTORY_ISSUE"),
    hostelId: z.string().uuid(),
    roomId: z.string().uuid().optional().nullable(),
    studentId: z.string().uuid().optional().nullable(),
    itemName: z.string().trim().min(2).max(120),
    quantity: z.number().int().min(1).max(500),
    movement: z.enum(["ISSUE", "RETURN", "DAMAGE_REPORT", "STOCK_REQUEST"]),
    remarks: z.string().trim().max(300).optional(),
    idempotencyKey: z.string().trim().min(8).max(128),
  }),
  z.object({
    recordKind: z.literal("COMPLAINT"),
    hostelId: z.string().uuid(),
    studentId: z.string().uuid().optional().nullable(),
    category: z.string().trim().min(2).max(60),
    priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
    confidential: z.boolean().default(true),
    concernsAssignedWarden: z.boolean().default(false),
    description: z.string().trim().min(4).max(800),
    idempotencyKey: z.string().trim().min(8).max(128),
  }),
  z.object({
    recordKind: z.literal("DISCIPLINE"),
    hostelId: z.string().uuid(),
    studentId: z.string().uuid(),
    category: z.string().trim().min(2).max(60),
    description: z.string().trim().min(4).max(600),
    recommendedAction: z.string().trim().max(240).optional(),
    idempotencyKey: z.string().trim().min(8).max(128),
  }),
  z.object({
    recordKind: z.literal("WELFARE"),
    hostelId: z.string().uuid(),
    studentId: z.string().uuid(),
    concernSummary: z.string().trim().min(4).max(400),
    referredToHealthStaff: z.boolean().default(true),
    notifyParent: z.boolean().default(true),
    idempotencyKey: z.string().trim().min(8).max(128),
  }),
  z.object({
    recordKind: z.literal("EMERGENCY"),
    hostelId: z.string().uuid(),
    category: z.string().trim().min(2).max(60),
    locationLabel: z.string().trim().min(2).max(160),
    description: z.string().trim().min(4).max(600),
    action: z.enum(["TRIGGER", "ACKNOWLEDGE", "RESOLVE"]).default("TRIGGER"),
    targetEmergencyId: z.string().trim().max(80).optional(),
    idempotencyKey: z.string().trim().min(8).max(128),
  }),
  z.object({
    recordKind: z.literal("STAFF_DUTY"),
    hostelId: z.string().uuid(),
    employeeId: z.string().uuid().optional().nullable(),
    staffName: z.string().trim().min(2).max(120),
    shift: z.enum(["MORNING", "EVENING", "NIGHT", "WEEKEND"]),
    dutyDate: z.string().date(),
    remarks: z.string().trim().max(300).optional(),
    idempotencyKey: z.string().trim().min(8).max(128),
  }),
  z.object({
    recordKind: z.literal("SHIFT_HANDOVER"),
    hostelId: z.string().uuid(),
    receivingStaffName: z.string().trim().min(2).max(120),
    remarks: z.string().trim().min(3).max(600),
    openExceptionsCount: z.number().int().min(0).max(500),
    activeOutpassesCount: z.number().int().min(0).max(500),
    pendingComplaintsCount: z.number().int().min(0).max(500),
    idempotencyKey: z.string().trim().min(8).max(128),
  }),
  z.object({
    recordKind: z.literal("NOTICE"),
    hostelId: z.string().uuid(),
    audience: z.enum(["ENTIRE_HOSTEL", "BUILDING", "FLOOR", "ROOM", "PARENTS", "STAFF"]),
    category: z.string().trim().min(2).max(60),
    title: z.string().trim().min(3).max(160),
    body: z.string().trim().min(4).max(600),
    idempotencyKey: z.string().trim().min(8).max(128),
  }),
]);

export function mapBedStatusColor(status: HostelBedVisualStatus): "success" | "info" | "warning" | "error" | "neutral" {
  switch (status) {
    case "AVAILABLE":
      return "success";
    case "OCCUPIED":
      return "info";
    case "RESERVED":
      return "warning";
    case "MAINTENANCE":
      return "error";
    default:
      return "neutral";
  }
}

export function mapStudentPresenceColor(state: HostelStudentPresenceState): "success" | "info" | "warning" | "error" | "neutral" {
  switch (state) {
    case "PRESENT":
      return "success";
    case "ON_LEAVE":
      return "info";
    case "OUTPASS_ACTIVE":
      return "warning";
    case "EXCEPTION":
      return "error";
    default:
      return "neutral";
  }
}

export function computeStudentPresenceState(input: {
  observationStatus?: string | null;
  hasActiveLeave: boolean;
  hasActiveOutpass: boolean;
  hasOverdueReturn: boolean;
}): HostelStudentPresenceState {
  if (input.hasOverdueReturn || input.observationStatus === "ABSENT") {
    return "EXCEPTION";
  }
  if (input.hasActiveOutpass || input.observationStatus === "OUTPASS_ACTIVE") {
    return "OUTPASS_ACTIVE";
  }
  if (input.hasActiveLeave || input.observationStatus === "ON_LEAVE") {
    return "ON_LEAVE";
  }
  if (input.observationStatus === "PRESENT") {
    return "PRESENT";
  }
  return "PENDING";
}

export function assertBuildingArchivable(activeAllocationsCount: number): void {
  if (activeAllocationsCount > 0) {
    throw new Error("Cannot archive an occupied building before resolving active student allocations.");
  }
}

export function validateHostelTransfer(input: {
  sourceAllocationStatus: string;
  sourceBedId: string;
  targetBedId: string;
  targetBedStatus: string;
  targetRoomStatus: string;
  isTemporary: boolean;
  expectedReturnDate?: string | null;
  effectiveDate: string;
}): { valid: boolean; error: string | null } {
  if (input.sourceAllocationStatus !== "ACTIVE") {
    return { valid: false, error: "Only an active resident allocation can be transferred." };
  }
  if (input.sourceBedId === input.targetBedId) {
    return { valid: false, error: "Target bed must differ from the student's current bed." };
  }
  if (input.targetRoomStatus !== "ACTIVE") {
    return { valid: false, error: "Target room is currently unavailable or under maintenance." };
  }
  if (input.targetBedStatus !== "AVAILABLE") {
    return { valid: false, error: "Target bed is already occupied, reserved, or under maintenance." };
  }
  if (input.isTemporary && input.expectedReturnDate && input.expectedReturnDate < input.effectiveDate) {
    return { valid: false, error: "Expected return date cannot precede the transfer effective date." };
  }
  return { valid: true, error: null };
}

export function validateOutpassEligibility(input: {
  leaveStatus: string;
  guardianAuthorizedAt: string | null;
  returnByIso: string;
  hasExistingActivePass: boolean;
  nowMs?: number;
}): { eligible: boolean; reason: string | null } {
  const now = input.nowMs ?? Date.now();
  if (input.hasExistingActivePass) {
    return { eligible: false, reason: "An active or already issued outpass exists for this resident." };
  }
  if (input.leaveStatus !== "APPROVED") {
    return { eligible: false, reason: "Leave request must be school-approved before issuing an outpass." };
  }
  if (!input.guardianAuthorizedAt) {
    return { eligible: false, reason: "Parent or verified guardian consent is required first." };
  }
  if (Date.parse(input.returnByIso) <= now) {
    return { eligible: false, reason: "The approved leave window has expired." };
  }
  return { eligible: true, reason: null };
}

export function validateGuardianHandover(input: {
  passStatus: string;
  validUntilIso: string;
  expectedPickupPersonName: string;
  verifiedPickupPersonName: string;
  verificationMethod: string;
  identityConfirmed: boolean;
  nowMs?: number;
}): { valid: boolean; reason: string | null } {
  const now = input.nowMs ?? Date.now();
  if (input.passStatus !== "APPROVED") {
    return { valid: false, reason: "Only an approved, unconsumed outpass can be released." };
  }
  if (Date.parse(input.validUntilIso) <= now) {
    return { valid: false, reason: "Outpass has expired and cannot be reused." };
  }
  if (input.verificationMethod === "PHONE_ONLY") {
    return { valid: false, reason: "Phone number matching alone is insufficient for student handover." };
  }
  if (!input.identityConfirmed) {
    return { valid: false, reason: "Physical identity verification confirmation is required." };
  }
  if (
    input.expectedPickupPersonName.trim().toLowerCase() !==
    input.verifiedPickupPersonName.trim().toLowerCase()
  ) {
    return { valid: false, reason: "Collecting person does not match the authorized guardian on the pass." };
  }
  return { valid: true, reason: null };
}

export function computeNightRollCallSummary(input: {
  rooms: Array<{ id: string; residentAllocationIds: string[] }>;
  attendanceByAllocationId: Record<string, string | undefined>;
  activeLeaveAllocationIds: Set<string>;
  activeOutpassAllocationIds: Set<string>;
}) {
  let totalExpected = 0;
  let confirmedPresent = 0;
  let approvedLeave = 0;
  let activeOutpass = 0;
  let unresolvedAbsence = 0;
  let pendingVerification = 0;
  let roomsCompleted = 0;

  for (const room of input.rooms) {
    let roomComplete = room.residentAllocationIds.length > 0;
    for (const allocId of room.residentAllocationIds) {
      totalExpected += 1;
      const marked = input.attendanceByAllocationId[allocId];
      if (marked === "PRESENT") {
        confirmedPresent += 1;
      } else if (marked === "ABSENT") {
        unresolvedAbsence += 1;
      } else if (input.activeOutpassAllocationIds.has(allocId) || marked === "OUTPASS_ACTIVE") {
        activeOutpass += 1;
      } else if (input.activeLeaveAllocationIds.has(allocId) || marked === "ON_LEAVE") {
        approvedLeave += 1;
      } else {
        pendingVerification += 1;
        roomComplete = false;
      }
    }
    if (room.residentAllocationIds.length === 0 || roomComplete) {
      roomsCompleted += 1;
    }
  }

  return {
    totalExpected,
    confirmedPresent,
    approvedLeave,
    activeOutpass,
    unresolvedAbsence,
    pendingVerification,
    roomsCompleted,
    roomsRemaining: Math.max(0, input.rooms.length - roomsCompleted),
  };
}

export function isParentConsentStaleAfterEdit(input: {
  originalDepartureIso: string;
  originalReturnIso: string;
  originalDestination: string;
  updatedDepartureIso: string;
  updatedReturnIso: string;
  updatedDestination: string;
}): boolean {
  return (
    input.originalDepartureIso !== input.updatedDepartureIso ||
    input.originalReturnIso !== input.updatedReturnIso ||
    input.originalDestination.trim().toLowerCase() !== input.updatedDestination.trim().toLowerCase()
  );
}

export function computeMessMealForecast(input: {
  totalEnrolledStudents: number;
  studentsOnApprovedLeave: number;
  studentsOnActiveOutpass: number;
  temporaryExclusions: number;
}) {
  const deducted =
    Math.max(0, input.studentsOnApprovedLeave) +
    Math.max(0, input.studentsOnActiveOutpass) +
    Math.max(0, input.temporaryExclusions);
  return {
    totalEnrolled: Math.max(0, input.totalEnrolledStudents),
    expectedMealCount: Math.max(0, input.totalEnrolledStudents - deducted),
    deductedCount: deducted,
  };
}

export function assertRoomClearanceCompleted(input: {
  action: "REPORT" | "COMPLETE" | "CLEAR_ROOM";
  clearedByAuthorizedStaff: boolean;
}): void {
  if (input.action === "CLEAR_ROOM" && !input.clearedByAuthorizedStaff) {
    throw new Error("Authorized staff clearance is required before returning a maintenance-blocked room to service.");
  }
}

export function resolveComplaintEscalationTarget(input: {
  concernsAssignedWarden: boolean;
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
}): "HOSTEL_WARDEN" | "PRINCIPAL_OR_BRANCH_ADMIN" {
  if (input.concernsAssignedWarden || input.priority === "URGENT") {
    return "PRINCIPAL_OR_BRANCH_ADMIN";
  }
  return "HOSTEL_WARDEN";
}

export function sanitizeHostelLockScreenNotification(input: {
  category: string;
  title: string;
  body: string;
}): { title: string; body: string } {
  if (input.category === "WELFARE" || input.category === "DISCIPLINE" || input.category === "MEDICAL") {
    return {
      title: "Hostel Operational Update",
      body: "An authorized student welfare or pastoral follow-up requires review inside the signed-in portal.",
    };
  }
  return {
    title: input.title.slice(0, 120),
    body: input.body.slice(0, 220),
  };
}

export function isHostelActionAllowedOffline(
  action:
    | "ATTENDANCE_OBSERVATION"
    | "INSPECTION_DRAFT"
    | "HOUSEKEEPING_UPDATE"
    | "MAINTENANCE_DRAFT"
    | "MESS_ATTENDANCE_DRAFT"
    | "SHIFT_HANDOVER_DRAFT"
    | "APPROVE_LEAVE"
    | "ISSUE_OUTPASS"
    | "RELEASE_STUDENT",
): boolean {
  return ![
    "APPROVE_LEAVE",
    "ISSUE_OUTPASS",
    "RELEASE_STUDENT",
  ].includes(action);
}

export function sanitizeCsvCell(value: unknown): string {
  const raw = String(value ?? "");
  const safe = /^[=+@-]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function buildHostelReportCsv(input: {
  headers: string[];
  rows: Array<Array<string | number | null | undefined>>;
}): string {
  return [
    input.headers.map(sanitizeCsvCell).join(","),
    ...input.rows.map((row) => row.map(sanitizeCsvCell).join(",")),
  ].join("\r\n");
}
