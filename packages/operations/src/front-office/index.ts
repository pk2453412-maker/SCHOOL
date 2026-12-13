import { z } from "zod";

export const visitorCheckInSchema = z.object({
  visitorName: z.string().trim().min(2).max(120),
  organization: z.string().trim().max(120).optional(),
  contactPhone: z.string().trim().max(40).optional(),
  hostEmployeeId: z.string().uuid().optional(),
  purpose: z.string().trim().min(3).max(300),
  visitorCount: z.number().int().min(1).max(20).default(1),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict();

export const visitorAppointmentSchema = z.object({
  visitorName: z.string().trim().min(2).max(120),
  contactPhone: z.string().trim().max(40).optional(),
  hostEmployeeId: z.string().uuid().optional(),
  purpose: z.string().trim().min(3).max(300),
  scheduledAt: z.string().datetime(),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict();

export const appointmentTransitionSchema = z.object({
  status: z.enum(["CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"]),
  reason: z.string().trim().max(300).optional(),
}).strict().superRefine((input, context) => {
  if (["CANCELLED", "NO_SHOW"].includes(input.status) && !input.reason) {
    context.addIssue({ code: "custom", path: ["reason"], message: "Cancellation and no-show decisions require a reason." });
  }
});

export function assertAppointmentTransition(current: string, next: string): void {
  const allowed: Record<string, readonly string[]> = {
    REQUESTED: ["CONFIRMED", "CANCELLED", "NO_SHOW"],
    CONFIRMED: ["COMPLETED", "CANCELLED", "NO_SHOW"],
    COMPLETED: [],
    CANCELLED: [],
    NO_SHOW: [],
  };
  if (!allowed[current]?.includes(next)) throw new Error(`Appointment cannot transition from ${current} to ${next}.`);
}

export const visitorCheckoutSchema = z.object({ idempotencyKey: z.string().trim().min(8).max(128) }).strict();

export const studentPickupApprovalSchema = z.object({
  studentId: z.string().uuid(),
  authorizedGuardianId: z.string().uuid(),
  pickupPersonName: z.string().trim().min(2).max(120),
  pickupPersonId: z.string().uuid().optional(),
  reason: z.string().trim().min(3).max(300),
  guardianConsentVerified: z.literal(true),
  staffApprovalConfirmed: z.literal(true),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict();

export const guardianPickupRequestSchema = z.object({
  studentId: z.string().uuid(),
  pickupPersonName: z.string().trim().min(2).max(120),
  reason: z.string().trim().min(3).max(300),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict();

export const pickupReleaseSchema = z.object({ identityVerified: z.literal(true), idempotencyKey: z.string().trim().min(8).max(128) }).strict();
export const pickupDecisionSchema = z.object({ decision: z.literal("REJECT"), reason: z.string().trim().min(3).max(300) }).strict();

export const lostFoundSchema = z.object({
  branchId: z.string().uuid().nullable().optional(),
  description: z.string().trim().min(5).max(500),
  foundAt: z.string().datetime(),
  storageLocation: z.string().trim().min(2).max(180),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict();

export const lostFoundClaimSchema = z.object({ claimNotes: z.string().trim().min(3).max(300) }).strict();

export const lostFoundDecisionSchema = z.object({ decision: z.enum(["RETURN", "REJECT"]), reason: z.string().trim().min(3).max(300) }).strict();

export function assertVisitorCanCheckOut(input: { status: string }): void {
  if (input.status !== "CHECKED_IN") throw new Error("Only a currently checked-in visitor can be checked out.");
}

export function assertStudentRelease(input: {
  guardianLinkVerified: boolean;
  consentVerified: boolean;
  pickupIdentityVerified: boolean;
  staffApprovalVerified: boolean;
}): void {
  if (!input.guardianLinkVerified || !input.consentVerified || !input.pickupIdentityVerified || !input.staffApprovalVerified) throw new Error("Student release is denied until guardian consent, pickup identity, and staff approval are verified.");
}
