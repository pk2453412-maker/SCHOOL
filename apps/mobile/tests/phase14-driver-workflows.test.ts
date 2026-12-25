import { describe, expect, it } from "vitest";
import {
  isDriverLocationFresh,
  isDriverTripLocationActive,
  shouldStopDriverTripLocation,
} from "../src/features/driver/driver-location-state";
import { selectDriverTripAllocations } from "../src/features/driver/driver-api";

describe("Phase 14 driver workflow rules", () => {
  it("keeps delayed trips active and stops sharing for terminal trips", () => {
    expect(isDriverTripLocationActive("IN_PROGRESS")).toBe(true);
    expect(isDriverTripLocationActive("DELAYED", "2026-12-24T07:00:00.000Z")).toBe(true);
    expect(isDriverTripLocationActive("DELAYED", null)).toBe(false);
    expect(isDriverTripLocationActive("SCHEDULED")).toBe(false);
    expect(shouldStopDriverTripLocation("COMPLETED")).toBe(true);
    expect(shouldStopDriverTripLocation("CANCELLED")).toBe(true);
    expect(shouldStopDriverTripLocation("DELAYED")).toBe(false);
  });

  it("shows GPS as live only for fresh consent tied to this trip and login epoch", () => {
    const input = {
      tripId: "trip-1",
      consentTripId: "trip-1",
      consentEpoch: 4,
      workspaceEpoch: 4,
      state: "sent" as const,
      expiresAt: 10_000,
      now: 9_000,
    };
    expect(isDriverLocationFresh(input)).toBe(true);
    expect(isDriverLocationFresh({ ...input, consentTripId: "trip-2" })).toBe(false);
    expect(isDriverLocationFresh({ ...input, workspaceEpoch: 5 })).toBe(false);
    expect(isDriverLocationFresh({ ...input, expiresAt: 9_000 })).toBe(false);
    expect(isDriverLocationFresh({ ...input, state: "pending" })).toBe(false);
  });

  it("selects only current, direction-compatible passengers for a trip", () => {
    const allocations = [
      {
        id: "current-pickup",
        studentId: "student-1",
        routeId: "route-1",
        pickupRouteStopId: "stop-1",
        dropRouteStopId: "stop-2",
        serviceMode: "PICKUP",
        effectiveFrom: "2026-12-01T00:00:00.000Z",
        effectiveUntil: null,
      },
      {
        id: "both",
        studentId: "student-2",
        routeId: "route-1",
        pickupRouteStopId: "stop-1",
        dropRouteStopId: "stop-2",
        serviceMode: "BOTH",
        effectiveFrom: "2026-12-24T00:00:00.000Z",
        effectiveUntil: "2026-12-24T00:00:00.000Z",
      },
      {
        id: "wrong-direction",
        studentId: "student-3",
        routeId: "route-1",
        pickupRouteStopId: "stop-1",
        dropRouteStopId: "stop-2",
        serviceMode: "DROP",
        effectiveFrom: "2026-12-01T00:00:00.000Z",
        effectiveUntil: null,
      },
      {
        id: "expired",
        studentId: "student-4",
        routeId: "route-1",
        pickupRouteStopId: "stop-1",
        dropRouteStopId: "stop-2",
        serviceMode: "PICKUP",
        effectiveFrom: "2026-12-01T00:00:00.000Z",
        effectiveUntil: "2026-12-23T00:00:00.000Z",
      },
      {
        id: "other-route",
        studentId: "student-5",
        routeId: "route-2",
        pickupRouteStopId: "stop-1",
        dropRouteStopId: "stop-2",
        serviceMode: "PICKUP",
        effectiveFrom: "2026-12-01T00:00:00.000Z",
        effectiveUntil: null,
      },
    ];

    const result = selectDriverTripAllocations(allocations, {
      routeId: "route-1",
      direction: "PICKUP",
      tripDate: "2026-12-24T00:00:00.000Z",
    });

    expect(result.map((allocation) => allocation.id)).toEqual(["current-pickup", "both"]);
    expect(selectDriverTripAllocations(allocations, null)).toEqual([]);
  });
});
