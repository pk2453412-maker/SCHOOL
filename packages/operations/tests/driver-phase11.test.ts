import { describe, expect, it } from "vitest";
import {
  calculateDriverFuelTotal,
  classifyDriverOfflineQueueState,
  computeDriverPersonalStats,
  driverAbsenceReasons,
  driverCommunicationSchema,
  driverCommunicationTemplates,
  driverDelayPresetMinutes,
  driverDelayReasons,
  driverDelayReportSchema,
  driverDutyChangeRequestSchema,
  driverHandoverExceptionCategories,
  driverOdometerLogSchema,
  driverOdometerReadingKinds,
  driverOfflineRecordSchema,
  driverOfflineSyncStatuses,
  evaluateDrivingSafetyLock,
  shouldSuppressDuplicateDelayAlert,
  validateOdometerSequence,
} from "../src/transport/driver-phase11";

const UUID_1 = "11111111-1111-4111-8111-111111111111";
const UUID_2 = "22222222-2222-4222-8222-222222222222";

describe("driver-phase11 domain policies & schemas", () => {
  it("enforces driving safety lock when moving or unconfirmed parked", () => {
    const moving = evaluateDrivingSafetyLock(24, true);
    expect(moving.isMoving).toBe(true);
    expect(moving.allowManualEntry).toBe(false);
    expect(moving.lockReason).toBe("VEHICLE_IN_MOTION");

    const stoppedUnconfirmed = evaluateDrivingSafetyLock(0, false);
    expect(stoppedUnconfirmed.allowManualEntry).toBe(false);
    expect(stoppedUnconfirmed.lockReason).toBe("PARKED_CONFIRMATION_REQUIRED");

    const safelyParked = evaluateDrivingSafetyLock(2, true);
    expect(safelyParked.allowManualEntry).toBe(true);
    expect(safelyParked.lockReason).toBeNull();
  });

  it("handles threshold speed exactly at 5 km/h vs > 5 km/h and null GPS speed", () => {
    expect(evaluateDrivingSafetyLock(5, true).allowManualEntry).toBe(true);
    expect(evaluateDrivingSafetyLock(5.1, true).lockReason).toBe("VEHICLE_IN_MOTION");
    expect(evaluateDrivingSafetyLock(null, true).allowManualEntry).toBe(true);
    expect(evaluateDrivingSafetyLock(-3, true).allowManualEntry).toBe(true);
  });

  it("validates odometer progression, anomalies, and bounds", () => {
    expect(validateOdometerSequence({ previousKm: 1200, nextKm: 1245 })).toEqual({
      valid: true,
      anomalyFlag: false,
      error: null,
    });
    expect(validateOdometerSequence({ previousKm: 1200, nextKm: 3000 })).toEqual({
      valid: true,
      anomalyFlag: true,
      error: null,
    });
    expect(validateOdometerSequence({ previousKm: null, nextKm: 500 }).valid).toBe(true);
    expect(validateOdometerSequence({ previousKm: 0, nextKm: -1 }).valid).toBe(false);
    expect(validateOdometerSequence({ previousKm: 0, nextKm: 10_000_001 }).valid).toBe(false);
    expect(validateOdometerSequence({ previousKm: 1200, nextKm: 1180 }).valid).toBe(false);
    expect(
      validateOdometerSequence({
        previousKm: 1200,
        nextKm: 1180,
        isCorrection: true,
        correctionReason: "Meter replaced at workshop",
      }),
    ).toEqual({ valid: true, anomalyFlag: true, error: null });
  });

  it("calculates fuel totals and cost per km only on complete full-tank entries", () => {
    const partial = calculateDriverFuelTotal({
      quantityLitres: 20,
      pricePerUnit: 96.5,
      previousOdometerKm: 1000,
      currentOdometerKm: 1200,
      isFullTank: false,
    });
    expect(partial.totalAmountMinor).toBe(193000);
    expect(partial.efficiencyKmPerLitre).toBeNull();
    expect(partial.incompleteCalculation).toBe(true);

    const zeroDist = calculateDriverFuelTotal({
      quantityLitres: 10,
      pricePerUnit: 90,
      previousOdometerKm: 1000,
      currentOdometerKm: 1000,
      isFullTank: true,
    });
    expect(zeroDist.incompleteCalculation).toBe(true);

    const full = calculateDriverFuelTotal({
      quantityLitres: 25,
      pricePerUnit: 100,
      previousOdometerKm: 1000,
      currentOdometerKm: 1250,
      isFullTank: true,
    });
    expect(full.distanceKm).toBe(250);
    expect(full.efficiencyKmPerLitre).toBe(10);
    expect(full.costPerKmMinor).toBe(1000);
    expect(full.incompleteCalculation).toBe(false);

    expect(() => calculateDriverFuelTotal({ quantityLitres: 0, pricePerUnit: 90 })).toThrow();
    expect(() => calculateDriverFuelTotal({ quantityLitres: 10, pricePerUnit: 0 })).toThrow();
  });

  it("suppresses duplicate delay alerts within cooldown and validates delay schema", () => {
    const now = new Date("2026-12-23T08:30:00.000Z");
    expect(shouldSuppressDuplicateDelayAlert(null, 10, now)).toBe(false);
    expect(shouldSuppressDuplicateDelayAlert("invalid-date", 10, now)).toBe(false);
    expect(shouldSuppressDuplicateDelayAlert("2026-12-23T08:25:00.000Z", 10, now)).toBe(true);
    expect(shouldSuppressDuplicateDelayAlert("2026-12-23T08:15:00.000Z", 10, now)).toBe(false);

    expect(
      driverDelayReportSchema.safeParse({
        delayMinutes: 15,
        reason: "TRAFFIC",
        idempotencyKey: "delay_key_01",
      }).success,
    ).toBe(true);
    expect(
      driverDelayReportSchema.safeParse({
        delayMinutes: 300,
        reason: "TRAFFIC",
        idempotencyKey: "delay_key_02",
      }).success,
    ).toBe(false);
    expect(driverDelayReasons).toHaveLength(7);
  });

  it("validates driver communication, odometer, duty-change, and offline schemas", () => {
    expect(
      driverCommunicationSchema.safeParse({
        recipientGroup: "TRANSPORT_MANAGER",
        templateCode: "TRIP_STARTED",
        tripId: UUID_1,
        channel: "IN_APP",
        idempotencyKey: "comm_0001",
      }).success,
    ).toBe(true);
    expect(
      driverCommunicationSchema.safeParse({
        recipientGroup: "INVALID",
        templateCode: "TRIP_STARTED",
        idempotencyKey: "comm_0002",
      }).success,
    ).toBe(false);

    expect(
      driverOdometerLogSchema.safeParse({
        vehicleId: UUID_1,
        readingKm: 24550,
        readingKind: "DAILY_CHECK",
        idempotencyKey: "odo_0001",
      }).success,
    ).toBe(true);
    expect(driverOdometerReadingKinds).toHaveLength(5);

    expect(
      driverDutyChangeRequestSchema.safeParse({
        requestKind: "LEAVE",
        reason: "Family medical emergency",
        leaveTypeCode: "CL",
        startDate: "2026-12-24",
        endDate: "2026-12-25",
        idempotencyKey: "duty_0001",
      }).success,
    ).toBe(true);

    expect(
      driverOfflineRecordSchema.safeParse({
        tripId: UUID_1,
        action: { kind: "STOP_ARRIVED", stopId: UUID_2, stopped: true },
      }).success,
    ).toBe(true);
  });

  it("classifies offline sync states and computes honest personal trip stats", () => {
    expect(classifyDriverOfflineQueueState({ syncState: "QUEUED", isOnline: false })).toBe("SAVED_LOCALLY");
    expect(classifyDriverOfflineQueueState({ syncState: "QUEUED", isOnline: true })).toBe("PENDING_SYNC");
    expect(classifyDriverOfflineQueueState({ syncState: "SYNCED", isOnline: true })).toBe("SYNCHRONIZED");
    expect(classifyDriverOfflineQueueState({ syncState: "FAILED", isOnline: true })).toBe("SYNC_FAILED");
    expect(classifyDriverOfflineQueueState({ syncState: "CONFLICT", isOnline: true })).toBe("REQUIRES_REVIEW");

    expect(computeDriverPersonalStats([]).onTimeRatePercent).toBeNull();
    const stats = computeDriverPersonalStats([
      { id: "t1", status: "COMPLETED", delayMinutes: 0, startOdometerKm: 100, endOdometerKm: 130, gpsDistanceKm: 28.4 },
      { id: "t2", status: "COMPLETED", delayMinutes: 15, startOdometerKm: null, endOdometerKm: null, gpsDistanceKm: null },
      { id: "t3", status: "CANCELLED", delayMinutes: 0, startOdometerKm: null, endOdometerKm: null },
    ]);
    expect(stats.completedTrips).toBe(2);
    expect(stats.cancelledTrips).toBe(1);
    expect(stats.delayedTrips).toBe(1);
    expect(stats.onTimeRatePercent).toBe(50);
    expect(stats.totalValidOdometerKm).toBe(30);
    expect(stats.incompleteOdometerTrips).toBe(1);
    expect(stats.totalGpsDistanceKm).toBe(28.4);

    expect(driverAbsenceReasons).toHaveLength(8);
    expect(driverHandoverExceptionCategories).toHaveLength(7);
    expect(driverCommunicationTemplates).toHaveLength(10);
    expect(driverDelayPresetMinutes).toEqual([5, 10, 15, 20, 30]);
    expect(driverOfflineSyncStatuses).toHaveLength(5);
  });
});
