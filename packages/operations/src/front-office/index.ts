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

export function getSchoolDateIso(date: Date, timeZone: string): string {
  if (!Number.isFinite(date.getTime())) return "";
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = new Map(formatter.formatToParts(date).map((part) => [part.type, part.value]));
    return `${parts.get("year")}-${parts.get("month")}-${parts.get("day")}`;
  } catch {
    return "";
  }
}

export function toSchoolDateTimeIso(value: string, timeZone: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
  if (!match) return null;
  const [, yearText, monthText, dayText, hourText, minuteText, secondText = "00"] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  if (hour > 23 || minute > 59 || second > 59) return null;

  const localAsUtc = Date.parse(`${yearText}-${monthText}-${dayText}T${hourText}:${minuteText}:${secondText}.000Z`);
  if (!Number.isFinite(localAsUtc)) return null;
  const requested = new Date(localAsUtc);
  if (
    requested.getUTCFullYear() !== year ||
    requested.getUTCMonth() + 1 !== month ||
    requested.getUTCDate() !== day
  ) return null;

  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
  } catch {
    return null;
  }

  let candidate = localAsUtc;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const parts = new Map(formatter.formatToParts(new Date(candidate)).map((part) => [part.type, part.value]));
    const renderedAsUtc = Date.UTC(
      Number(parts.get("year")),
      Number(parts.get("month")) - 1,
      Number(parts.get("day")),
      Number(parts.get("hour")),
      Number(parts.get("minute")),
      Number(parts.get("second")),
    );
    const difference = localAsUtc - renderedAsUtc;
    if (difference === 0) return new Date(candidate).toISOString();
    candidate += difference;
  }
  return null;
}

export interface AppointmentConflictCandidate {
  hostEmployeeId?: string | null;
  scheduledAt: string | Date;
  status: string;
}

export function findAppointmentConflict<T extends AppointmentConflictCandidate>(
  appointments: readonly T[],
  hostEmployeeId: string | null | undefined,
  scheduledAt: string | Date,
  windowMinutes = 30,
): T | null {
  if (!hostEmployeeId) return null;
  const targetMs = new Date(scheduledAt).getTime();
  if (!Number.isFinite(targetMs)) return null;
  const windowMs = windowMinutes * 60 * 1000;
  return appointments.find((appointment) => {
    if (appointment.hostEmployeeId !== hostEmployeeId) return false;
    if (["CANCELLED", "NO_SHOW", "COMPLETED"].includes(appointment.status)) return false;
    const existingMs = new Date(appointment.scheduledAt).getTime();
    return Number.isFinite(existingMs) && Math.abs(existingMs - targetMs) < windowMs;
  }) ?? null;
}

export function formatSchoolDateTime(
  value: string | Date,
  timeZone: string,
  locale = "en",
): string | null {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  } catch {
    return null;
  }
}
