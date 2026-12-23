import { describe, expect, it } from "vitest";
import {
  computeStopSmartEtaMinutes,
  detectRouteDeviation,
  driverLostFoundSchema,
  driverNotificationReadSchema,
  driverProfileUpdateSchema,
  driverSafetyAckSchema,
  evaluateDriverFatigueReminder,
  evaluateStopGeofenceProximity,
  haversineDistanceMeters,
} from "../src/transport/driver-intelligence";

const UUID_1 = "11111111-1111-4111-8111-111111111111";

describe("driver-intelligence pure helpers & schemas", () => {
  it("computes WGS84 distance and geofence stop proximity", () => {
    const stops = [
      { id: "s1", name: "Sector 12 Gate", stopOrder: 1, latitude: 28.6139, longitude: 77.209 },
      { id: "s2", name: "City Park", stopOrder: 2, latitude: 28.625, longitude: 77.22 },
    ];
    expect(haversineDistanceMeters(28.6139, 77.209, 28.6139, 77.209)).toBe(0);

    const near = evaluateStopGeofenceProximity({ latitude: 28.6142, longitude: 77.2091 }, stops, 150);
    expect(near.nearestStop?.id).toBe("s1");
    expect(near.isWithinGeofence).toBe(true);

    const far = evaluateStopGeofenceProximity({ latitude: 28.7, longitude: 77.3 }, stops, 150);
    expect(far.isWithinGeofence).toBe(false);
    expect(evaluateStopGeofenceProximity(null, stops).nearestStop).toBeNull();
  });

  it("detects route corridor deviation cleanly from real telemetry", () => {
    const stops = [{ id: "s1", name: "Stop 1", stopOrder: 1, latitude: 28.6139, longitude: 77.209 }];
    expect(detectRouteDeviation({ latitude: 28.615, longitude: 77.21 }, stops, 1200).offRoute).toBe(false);
    expect(detectRouteDeviation({ latitude: 28.65, longitude: 77.25 }, stops, 1200).offRoute).toBe(true);
    expect(detectRouteDeviation(null, stops).offRoute).toBe(false);
  });

  it("computes smart stop ETA and driver fatigue reminders", () => {
    const eta = computeStopSmartEtaMinutes(
      { latitude: 28.6139, longitude: 77.209 },
      { id: "s2", name: "Stop 2", stopOrder: 2, latitude: 28.64, longitude: 77.23 },
      30,
    );
    expect(eta.distanceKm).toBeGreaterThan(2);
    expect(eta.etaMinutes).toBeGreaterThan(3);

    expect(computeStopSmartEtaMinutes(null, { id: "s2", name: "S2", stopOrder: 2, latitude: 28.64, longitude: 77.23 })).toEqual({
      distanceKm: null,
      etaMinutes: null,
    });

    const now = new Date("2026-12-23T10:30:00.000Z");
    expect(evaluateDriverFatigueReminder("2026-12-23T07:00:00.000Z", 180, now)).toEqual({
      continuousMinutes: 210,
      reminderRequired: true,
    });
    expect(evaluateDriverFatigueReminder("2026-12-23T09:00:00.000Z", 180, now)).toEqual({
      continuousMinutes: 90,
      reminderRequired: false,
    });
  });

  it("validates Lost & Found, Safety Ack, Notifications Read, and Profile Update schemas", () => {
    expect(
      driverLostFoundSchema.safeParse({
        tripId: UUID_1,
        itemName: "Steel Water Bottle",
        category: "BOTTLE_LUNCHBOX",
        description: "Silver bottle left under seat 5",
        handedToDesk: true,
        idempotencyKey: "lf_12345678",
      }).success,
    ).toBe(true);

    expect(
      driverSafetyAckSchema.safeParse({
        guidelineVersion: "2026.1",
        acknowledgedRuleIds: ["PRE_TRIP_WALKAROUND"],
        idempotencyKey: "safe_12345678",
      }).success,
    ).toBe(true);

    expect(driverNotificationReadSchema.safeParse({ markAll: true }).success).toBe(true);
    expect(driverProfileUpdateSchema.safeParse({ personalPhone: "+919876543210" }).success).toBe(true);
    expect(driverProfileUpdateSchema.safeParse({ personalPhone: "12" }).success).toBe(false);
  });
});
