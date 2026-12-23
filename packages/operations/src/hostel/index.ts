import { z } from "zod";

export const createHostelSchema = z.object({
  branchId: z.string().uuid().nullable().optional(),
  code: z.string().trim().min(2).max(32).regex(/^[A-Za-z0-9_-]+$/),
  name: z.string().trim().min(2).max(120),
  accommodationCategory: z.string().trim().min(2).max(32).default("GENERAL"),
  genderPolicy: z.enum(["BOYS", "GIRLS", "MIXED"]).default("MIXED"),
  approvedCapacity: z.number().int().min(1).max(5000),
}).strict();

export const listHostelQuerySchema = z.object({
  hostelId: z.string().uuid().optional(),
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export const listHostelLeaveQuerySchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "CANCELLED"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export const listHostelGatePassQuerySchema = z.object({
  status: z.enum(["APPROVED", "RELEASED", "RETURNED", "EXPIRED", "CANCELLED"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export const createHostelRoomSchema = z.object({
  branchId: z.string().uuid().nullable().optional(),
  hostelId: z.string().uuid(),
  buildingId: z.string().uuid().optional(),
  floorId: z.string().uuid().optional(),
  buildingName: z.string().trim().min(2).max(100).default("Main Building"),
  code: z.string().trim().min(1).max(32),
  floor: z.string().trim().max(32).optional(),
  roomType: z.string().trim().min(2).max(32).default("STANDARD"),
  facilities: z.array(z.string().trim().min(1).max(60)).max(25).default([]),
  capacity: z.number().int().min(1).max(100),
  bedCodes: z.array(z.string().trim().min(1).max(32)).min(1).max(100),
}).strict().superRefine((room, context) => {
  if (room.bedCodes.length !== room.capacity) context.addIssue({ code: "custom", path: ["bedCodes"], message: "Bed count must match the approved room capacity." });
  if (new Set(room.bedCodes.map((code) => code.toLowerCase())).size !== room.bedCodes.length) context.addIssue({ code: "custom", path: ["bedCodes"], message: "Bed codes must be unique within the room." });
});

export const hostelAllocationSchema = z.object({
  studentId: z.string().uuid(),
  bedId: z.string().uuid(),
  academicSessionId: z.string().uuid(),
  effectiveFrom: z.string().date(),
  effectiveUntil: z.string().date().nullable().optional(),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict().superRefine((allocation, context) => {
  if (allocation.effectiveUntil && allocation.effectiveUntil < allocation.effectiveFrom) context.addIssue({ code: "custom", path: ["effectiveUntil"], message: "Checkout date cannot precede check-in." });
});

export const hostelGatePassSchema = z.object({
  studentId: z.string().uuid(),
  leaveRequestId: z.string().uuid(),
  pickupPersonName: z.string().trim().min(2).max(120),
  pickupGuardianRelationshipId: z.string().uuid().optional(),
  purpose: z.string().trim().min(3).max(300),
  expectedReturnAt: z.string().datetime(),
  guardianAuthorizationId: z.string().uuid(),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict();

export const hostelLeaveRequestSchema = z.object({
  allocationId: z.string().uuid(),
  reason: z.string().trim().min(3).max(400),
  destination: z.string().trim().min(2).max(240),
  departureAt: z.string().datetime(),
  returnBy: z.string().datetime(),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict().superRefine((request, context) => {
  if (new Date(request.returnBy) <= new Date(request.departureAt)) {
    context.addIssue({ code: "custom", path: ["returnBy"], message: "Return time must be later than departure time." });
  }
  if (new Date(request.departureAt) <= new Date()) {
    context.addIssue({ code: "custom", path: ["departureAt"], message: "Leave requests must be submitted before departure." });
  }
});

export const hostelLeaveDecisionSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  reason: z.string().trim().max(400).optional(),
}).strict().superRefine((decision, context) => {
  if (decision.decision === "REJECTED" && !decision.reason) {
    context.addIssue({ code: "custom", path: ["reason"], message: "A reason is required when a leave request is rejected." });
  }
});

export const releaseHostelGatePassSchema = z.object({
  verifiedPickupPersonName: z.string().trim().min(2).max(120),
  pickupIdentityConfirmed: z.literal(true),
}).strict();

export const markHostelAttendanceSchema = z.object({
  allocationId: z.string().uuid(),
  attendanceAt: z.string().date(),
  status: z.enum(["PRESENT", "ABSENT", "ON_LEAVE", "UNKNOWN"]),
  remarks: z.string().trim().max(240).optional(),
}).strict();

export function intervalsOverlap(a: { start: Date; end: Date | null }, b: { start: Date; end: Date | null }): boolean {
  const aEnd = a.end?.getTime() ?? Number.POSITIVE_INFINITY;
  const bEnd = b.end?.getTime() ?? Number.POSITIVE_INFINITY;
  // Date-based hostel occupancy treats checkout dates as occupied through that day.
  return a.start.getTime() <= bEnd && b.start.getTime() <= aEnd;
}

export function assertBedAllocationAvailable(input: {
  requested: { start: Date; end: Date | null };
  existing: Array<{ start: Date; end: Date | null }>;
}): void {
  if (input.existing.some((interval) => intervalsOverlap(input.requested, interval))) throw new Error("Bed is already allocated for an overlapping date range.");
}

export function assertStudentReleaseAuthorized(input: {
  guardianAuthorizationVerified: boolean;
  pickupPersonVerified: boolean;
  approvedByStaff: boolean;
  passApproved: boolean;
}): void {
  if (!input.guardianAuthorizationVerified || !input.pickupPersonVerified || !input.approvedByStaff || !input.passApproved) {
    throw new Error("Student release requires a verified guardian authorization, pickup identity, and staff-approved gate pass.");
  }
}

export * from "./hostel-phase12";
export * from "./workspace";
export * from "./catalog";
