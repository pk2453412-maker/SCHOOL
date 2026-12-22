import { z } from "zod";
import { driverActionSchema } from "./driver-workflow";

export const driverAbsenceReasons = [
  "STUDENT_ABSENT",
  "PARENT_INFORMED",
  "NOT_TRAVELLING_TODAY",
  "APPROVED_ALTERNATIVE_TRANSPORT",
  "PICKUP_CANCELLED",
  "STOP_CHANGED",
  "STUDENT_UNAVAILABLE",
  "OTHER",
] as const;
export type DriverAbsenceReason = (typeof driverAbsenceReasons)[number];

export const driverHandoverExceptionCategories = [
  "GUARDIAN_UNAVAILABLE",
  "UNAUTHORIZED_RECIPIENT",
  "VERIFICATION_UNSUCCESSFUL",
  "INCORRECT_PICKUP_LOCATION",
  "UNEXPECTED_PICKUP_CHANGE",
  "INSTRUCTION_CONFLICT",
  "OTHER",
] as const;
export type DriverHandoverExceptionCategory = (typeof driverHandoverExceptionCategories)[number];

export const driverDelayPresetMinutes = [5, 10, 15, 20, 30] as const;

export const driverDelayReasons = [
  "TRAFFIC",
  "WEATHER",
  "ROAD_CLOSURE",
  "VEHICLE_ISSUE",
  "SCHOOL_SCHEDULE_CHANGE",
  "SCHEDULED_STOP_DELAY",
  "OTHER",
] as const;
export type DriverDelayReason = (typeof driverDelayReasons)[number];

export const driverDelayReportSchema = z
  .object({
    delayMinutes: z.number().int().min(1).max(240),
    reason: z.enum(driverDelayReasons),
    currentStopId: z.string().uuid().optional().nullable(),
    note: z.string().trim().max(300).optional().nullable(),
    notifyTransportManager: z.boolean().default(true),
    notifyParents: z.boolean().default(true),
    resolved: z.boolean().default(false),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();
export type DriverDelayReportInput = z.infer<typeof driverDelayReportSchema>;

export const driverCommunicationTemplates = [
  "TRIP_STARTED",
  "VEHICLE_DELAYED",
  "REACHED_SCHOOL",
  "REACHED_STOP",
  "STUDENT_UNAVAILABLE",
  "GUARDIAN_UNAVAILABLE",
  "ASSISTANCE_REQUIRED",
  "VEHICLE_ISSUE",
  "BREAKDOWN_REPORTED",
  "TRIP_COMPLETED",
] as const;
export type DriverCommunicationTemplate = (typeof driverCommunicationTemplates)[number];

export const driverCommunicationRecipientGroups = [
  "TRANSPORT_MANAGER",
  "CONDUCTOR",
  "ADMINISTRATION",
  "RECEPTIONIST",
  "ASSIGNED_PARENTS",
] as const;

export const driverCommunicationSchema = z
  .object({
    recipientGroup: z.enum(driverCommunicationRecipientGroups),
    templateCode: z.enum(driverCommunicationTemplates),
    tripId: z.string().uuid().optional().nullable(),
    stopId: z.string().uuid().optional().nullable(),
    customNote: z.string().trim().max(240).optional().nullable(),
    channel: z.enum(["IN_APP", "PUSH", "WHATSAPP", "SMS"]).default("IN_APP"),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();
export type DriverCommunicationInput = z.infer<typeof driverCommunicationSchema>;

export const driverOdometerReadingKinds = [
  "TRIP_START",
  "TRIP_END",
  "FUEL_ENTRY",
  "VEHICLE_CHANGE",
  "DAILY_CHECK",
] as const;

export const driverOdometerLogSchema = z
  .object({
    vehicleId: z.string().uuid(),
    tripId: z.string().uuid().optional().nullable(),
    readingKm: z.number().int().min(0).max(10_000_000),
    readingKind: z.enum(driverOdometerReadingKinds),
    isCorrection: z.boolean().default(false),
    correctionReason: z.string().trim().min(4).max(300).optional().nullable(),
    receiptFileAssetId: z.string().uuid().optional().nullable(),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export const driverDutyChangeRequestSchema = z
  .object({
    requestKind: z.enum(["LEAVE", "DUTY_CHANGE", "AVAILABILITY_ISSUE"]),
    reason: z.string().trim().min(4).max(500),
    preferredReplacementNote: z.string().trim().max(300).optional().nullable(),
    leaveTypeCode: z.string().trim().max(40).optional().nullable(),
    startDate: z.string().date().optional().nullable(),
    endDate: z.string().date().optional().nullable(),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export const driverOfflineSyncStatuses = [
  "SAVED_LOCALLY",
  "PENDING_SYNC",
  "SYNCHRONIZED",
  "SYNC_FAILED",
  "REQUIRES_REVIEW",
] as const;
export type DriverOfflineSyncStatus = (typeof driverOfflineSyncStatuses)[number];

export const driverOfflineRecordSchema = z
  .object({
    tripId: z.string().uuid(),
    action: driverActionSchema,
  })
  .strict();

export interface DrivingSafetyState {
  isMoving: boolean;
  allowManualEntry: boolean;
  speedKph: number | null;
  lockReason: "VEHICLE_IN_MOTION" | "PARKED_CONFIRMATION_REQUIRED" | null;
}

/**
 * Driving safety guard: manual passenger attendance, handovers, and forms require
 * the vehicle to be confirmed parked and not travelling faster than 5 km/h.
 */
export function evaluateDrivingSafetyLock(
  speedKph: number | null | undefined,
  parkedConfirmed: boolean,
): DrivingSafetyState {
  const validSpeed =
    typeof speedKph === "number" && Number.isFinite(speedKph) && speedKph >= 0 ? speedKph : null;
  const isMoving = validSpeed !== null && validSpeed > 5;
  if (isMoving) {
    return {
      isMoving: true,
      allowManualEntry: false,
      speedKph: validSpeed,
      lockReason: "VEHICLE_IN_MOTION",
    };
  }
  if (!parkedConfirmed) {
    return {
      isMoving: false,
      allowManualEntry: false,
      speedKph: validSpeed,
      lockReason: "PARKED_CONFIRMATION_REQUIRED",
    };
  }
  return {
    isMoving: false,
    allowManualEntry: true,
    speedKph: validSpeed,
    lockReason: null,
  };
}

export function validateOdometerSequence(input: {
  previousKm: number | null;
  nextKm: number;
  isCorrection?: boolean;
  correctionReason?: string | null;
}): { valid: boolean; anomalyFlag: boolean; error: string | null } {
  if (!Number.isInteger(input.nextKm) || input.nextKm < 0 || input.nextKm > 10_000_000) {
    return { valid: false, anomalyFlag: false, error: "Odometer reading is out of valid bounds." };
  }
  if (input.previousKm !== null && input.nextKm < input.previousKm) {
    if (input.isCorrection && input.correctionReason && input.correctionReason.trim().length >= 4) {
      return { valid: true, anomalyFlag: true, error: null };
    }
    return {
      valid: false,
      anomalyFlag: true,
      error: "Odometer reading cannot be lower than the previous reading without a documented correction.",
    };
  }
  const jumpKm = input.previousKm !== null ? input.nextKm - input.previousKm : 0;
  return {
    valid: true,
    anomalyFlag: jumpKm > 1500,
    error: null,
  };
}

export function calculateDriverFuelTotal(input: {
  quantityLitres: number;
  pricePerUnit: number;
  previousOdometerKm?: number | null;
  currentOdometerKm?: number | null;
  isFullTank?: boolean;
}): {
  totalAmountMinor: number;
  distanceKm: number | null;
  efficiencyKmPerLitre: number | null;
  costPerKmMinor: number | null;
  incompleteCalculation: boolean;
} {
  if (!Number.isFinite(input.quantityLitres) || input.quantityLitres <= 0) {
    throw new Error("Fuel quantity must be positive.");
  }
  if (!Number.isFinite(input.pricePerUnit) || input.pricePerUnit <= 0) {
    throw new Error("Fuel unit price must be positive.");
  }
  const totalAmountMinor = Math.round(input.quantityLitres * input.pricePerUnit * 100);
  const prev = input.previousOdometerKm ?? null;
  const curr = input.currentOdometerKm ?? null;
  if (prev === null || curr === null || curr <= prev || !input.isFullTank) {
    return {
      totalAmountMinor,
      distanceKm: prev !== null && curr !== null && curr >= prev ? curr - prev : null,
      efficiencyKmPerLitre: null,
      costPerKmMinor: null,
      incompleteCalculation: true,
    };
  }
  const distanceKm = curr - prev;
  const efficiencyKmPerLitre = Number((distanceKm / input.quantityLitres).toFixed(2));
  const costPerKmMinor = Math.round(totalAmountMinor / distanceKm);
  return {
    totalAmountMinor,
    distanceKm,
    efficiencyKmPerLitre,
    costPerKmMinor,
    incompleteCalculation: false,
  };
}

export function shouldSuppressDuplicateDelayAlert(
  lastSentAtIso: string | Date | null | undefined,
  cooldownMinutes = 10,
  now = new Date(),
): boolean {
  if (!lastSentAtIso) return false;
  const ts = typeof lastSentAtIso === "string" ? Date.parse(lastSentAtIso) : lastSentAtIso.getTime();
  if (!Number.isFinite(ts)) return false;
  return now.getTime() - ts < cooldownMinutes * 60_000;
}

export function classifyDriverOfflineQueueState(input: {
  syncState: "QUEUED" | "SYNCED" | "CONFLICT" | "FAILED";
  isOnline: boolean;
}): DriverOfflineSyncStatus {
  if (input.syncState === "SYNCED") return "SYNCHRONIZED";
  if (input.syncState === "CONFLICT") return "REQUIRES_REVIEW";
  if (input.syncState === "FAILED") return "SYNC_FAILED";
  return input.isOnline ? "PENDING_SYNC" : "SAVED_LOCALLY";
}

export interface DriverPersonalTripHistoryRow {
  id: string;
  status: string;
  delayMinutes?: number | null;
  startOdometerKm?: number | null;
  endOdometerKm?: number | null;
  gpsDistanceKm?: number | null;
}

/**
 * Summarizes personal driver history while keeping odometer distance and GPS
 * distance separate and omitting incomplete odometer calculations rather than guessing.
 */
export function computeDriverPersonalStats(trips: readonly DriverPersonalTripHistoryRow[]) {
  let completedTrips = 0;
  let cancelledTrips = 0;
  let delayedTrips = 0;
  let totalValidOdometerKm = 0;
  let incompleteOdometerTrips = 0;
  let totalGpsDistanceKm = 0;
  let gpsDistanceCount = 0;

  for (const trip of trips) {
    if (trip.status === "COMPLETED") {
      completedTrips += 1;
      if ((trip.delayMinutes ?? 0) > 0) delayedTrips += 1;
    } else if (trip.status === "CANCELLED") {
      cancelledTrips += 1;
    } else if (trip.status === "DELAYED" || (trip.delayMinutes ?? 0) > 0) {
      delayedTrips += 1;
    }

    if (
      typeof trip.startOdometerKm === "number" &&
      typeof trip.endOdometerKm === "number" &&
      trip.endOdometerKm >= trip.startOdometerKm
    ) {
      totalValidOdometerKm += trip.endOdometerKm - trip.startOdometerKm;
    } else if (trip.status === "COMPLETED") {
      incompleteOdometerTrips += 1;
    }

    if (typeof trip.gpsDistanceKm === "number" && Number.isFinite(trip.gpsDistanceKm) && trip.gpsDistanceKm >= 0) {
      totalGpsDistanceKm += trip.gpsDistanceKm;
      gpsDistanceCount += 1;
    }
  }

  return {
    totalTrips: trips.length,
    completedTrips,
    cancelledTrips,
    delayedTrips,
    onTimeRatePercent:
      completedTrips > 0
        ? Math.max(0, Math.round(((completedTrips - Math.min(completedTrips, delayedTrips)) / completedTrips) * 100))
        : null,
    totalValidOdometerKm,
    incompleteOdometerTrips,
    totalGpsDistanceKm: gpsDistanceCount > 0 ? Number(totalGpsDistanceKm.toFixed(1)) : null,
  };
}
