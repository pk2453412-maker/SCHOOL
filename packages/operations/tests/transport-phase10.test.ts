import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  assertReplacementVehicleCapacity,
  assertTransportCapacity,
  classifyVehicleLocationStatus,
  computeSeatOccupancy,
  createVehicleSchema,
  replaceRouteVehicleSchema,
  transportOperationalExpenseSchema,
  transportTelemetryIngestSchema,
  updateVehicleSchema,
  verifyTrackingEvent,
} from "../src/transport/index";

describe("Phase 10 — Transport Manager domain integrity & safety", () => {
  it("computes seat occupancy accurately and detects overbooking without rounding past 100%", () => {
    expect(computeSeatOccupancy({ capacity: 30, activeAllocations: 29 })).toEqual({
      totalSeats: 30,
      allocatedSeats: 29,
      availableSeats: 1,
      occupancyPercent: 97,
      overbooked: false,
    });
    expect(computeSeatOccupancy({ capacity: 30, activeAllocations: 32 })).toEqual({
      totalSeats: 30,
      allocatedSeats: 32,
      availableSeats: 0,
      occupancyPercent: 100,
      overbooked: true,
    });
  });

  it("enforces last-seat capacity concurrency semantics and replacement vehicle constraints", () => {
    expect(() =>
      assertTransportCapacity({ capacity: 30, activePassengers: 29, requestedSeats: 1 }),
    ).not.toThrow();
    expect(() =>
      assertTransportCapacity({ capacity: 30, activePassengers: 30, requestedSeats: 1 }),
    ).toThrow(/exceeded/);

    // Replacement vehicle must be schedulable AND hold all current allocations
    expect(() =>
      assertReplacementVehicleCapacity({
        currentActiveAllocations: 28,
        newVehicleCapacity: 24,
        newVehicleStatus: "AVAILABLE",
      }),
    ).toThrow(/exceeded/);
    expect(() =>
      assertReplacementVehicleCapacity({
        currentActiveAllocations: 10,
        newVehicleCapacity: 30,
        newVehicleStatus: "UNDER_MAINTENANCE",
      }),
    ).toThrow(/cannot be scheduled/);
    expect(() =>
      assertReplacementVehicleCapacity({
        currentActiveAllocations: 28,
        newVehicleCapacity: 35,
        newVehicleStatus: "AVAILABLE",
      }),
    ).not.toThrow();
  });

  it("distinguishes LIVE, STALE, OFFLINE, and NOT_CONFIGURED GPS states without faking live status", () => {
    const now = new Date("2026-12-22T08:30:00.000Z");
    expect(classifyVehicleLocationStatus(null, { configured: false, now })).toEqual({
      status: "NOT_CONFIGURED",
      freshnessSeconds: null,
    });
    expect(classifyVehicleLocationStatus(null, { configured: true, now })).toEqual({
      status: "OFFLINE",
      freshnessSeconds: null,
    });
    expect(
      classifyVehicleLocationStatus(
        {
          recordedAt: new Date("2026-12-22T08:29:15.000Z"),
          expiresAt: new Date("2026-12-22T08:34:15.000Z"),
        },
        { configured: true, now },
      ),
    ).toEqual({
      status: "LIVE",
      freshnessSeconds: 45,
    });
    expect(
      classifyVehicleLocationStatus(
        {
          recordedAt: new Date("2026-12-22T08:00:00.000Z"),
          expiresAt: new Date("2026-12-22T08:05:00.000Z"),
        },
        { configured: true, now },
      ),
    ).toEqual({
      status: "STALE",
      freshnessSeconds: 1800,
    });
  });

  it("validates vehicle update, replacement reason, fuel/maintenance expense, and signed telemetry schemas", () => {
    expect(updateVehicleSchema.safeParse({ odometerKm: 45200, status: "UNDER_MAINTENANCE" }).success).toBe(true);
    expect(
      createVehicleSchema.safeParse({
        vehicleNo: "BUS-09",
        registrationNo: "DL01AB0009",
        name: "GPS Fixture Bus",
        vehicleType: "BUS",
        passengerCapacity: 40,
        fuelType: "DIESEL",
        gpsDeviceRef: "gps-bus-09",
      }).success,
    ).toBe(true);
    expect(updateVehicleSchema.safeParse({ gpsDeviceRef: "driver-trip:reserved" }).success).toBe(false);
    expect(
      replaceRouteVehicleSchema.safeParse({
        vehicleId: "00000000-0000-4000-8000-000000000010",
        reason: "ok",
      }).success,
    ).toBe(false);
    expect(
      transportOperationalExpenseSchema.safeParse({
        vehicleId: "00000000-0000-4000-8000-000000000010",
        expenseType: "FUEL",
        amountMinor: 425000,
        transactionDate: "2026-12-22",
        odometerKm: 45220,
        description: "Diesel refill 45L",
        idempotencyKey: "tm-fuel-test-key-01",
      }).success,
    ).toBe(true);

    const now = new Date("2026-12-22T08:30:00.000Z");
    const canonical = [
      "gps-bus-01",
      "00000000-0000-4000-8000-000000000010",
      now.toISOString(),
      "28.6139",
      "77.209",
      "nonce-1234567890",
    ].join("\n");
    const signature = createHmac("sha256", "test-secret").update(canonical).digest("hex");
    expect(
      transportTelemetryIngestSchema.safeParse({
        vehicleId: "00000000-0000-4000-8000-000000000010",
        deviceId: "gps-bus-01",
        recordedAt: now.toISOString(),
        latitude: 28.6139,
        longitude: 77.209,
        nonce: "nonce-1234567890",
        signature,
      }).success,
    ).toBe(true);
    expect(
      verifyTrackingEvent({
        event: {
          deviceId: "gps-bus-01",
          vehicleId: "00000000-0000-4000-8000-000000000010",
          recordedAt: now,
          latitude: 28.6139,
          longitude: 77.209,
          nonce: "nonce-1234567890",
        },
        signature,
        secret: "test-secret",
        now,
      }),
    ).toBe(true);
  });
});
