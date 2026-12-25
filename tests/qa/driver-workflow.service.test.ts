import { beforeEach, describe, expect, it, vi } from "vitest";

const { tx, scope, branchAccess, runDriverTransaction } = vi.hoisted(() => ({
  tx: {
    $queryRaw: vi.fn(),
    transportTrip: { findFirst: vi.fn() },
    transportTripStopProgress: { upsert: vi.fn() },
    employeeAccountLink: { findFirst: vi.fn() },
    driverTripRecord: { findMany: vi.fn(), create: vi.fn() },
    transportTripEvent: { findMany: vi.fn(), create: vi.fn() },
    studentGuardianRelationship: { findFirst: vi.fn() },
    vehicleLocationEvent: { findFirst: vi.fn(), create: vi.fn() },
    transportEmergencyAlert: { create: vi.fn() },
  },
  scope: {
    schoolId: "school",
    branchId: "branch",
    actor: { userId: "actor", membershipId: "membership" },
  },
  branchAccess: vi.fn(),
  runDriverTransaction: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("../../packages/database/src/audit/audit-service", () => ({ writeAuditEvent: vi.fn() }));
vi.mock("../../apps/web/src/server/operations/operations-auth", () => ({
  OperationsServiceError: class extends Error {
    constructor(
      message: string,
      public status: number,
      public code: string,
    ) {
      super(message);
    }
  },
  assertOperationsBranchAccess: branchAccess,
  runOperationsTransaction: vi.fn((_permission, action) => action(tx, scope)),
}));
vi.mock("../../apps/web/src/server/operations/driver-auth.helper", () => ({
  assertDriverTripBranchAccess: branchAccess,
  runDriverOperationsTransaction: runDriverTransaction,
}));

import {
  recordDriverTripOperation,
  requireDriverCompletion,
  shareDriverTripLocation,
} from "../../apps/web/src/server/operations/driver-workflow.service";

const tripId = "482c67cb-9625-4d27-a8b1-98cee5dfee96";
const vehicleId = "7ba0242f-68ee-4d3b-bbdc-d6437598ac11";
const studentId = "592118b5-79f4-4629-a798-bced4ca98f06";
const stopId = "b314901b-236a-4c63-9bc9-996b40abee6e";
const guardianRelationshipId = "1e859e76-7e5b-4d57-9959-41eb5a45c6ac";
const trip = {
  id: tripId,
  schoolId: "school",
  branchId: "branch",
  routeId: "route",
  vehicleId,
  driverEmployeeId: "employee",
  direction: "DROP",
  status: "IN_PROGRESS",
  actualDepartAt: new Date(Date.now() - 60_000),
};
const manifest = { vehicleId, stopIds: [stopId], passengers: [{ studentId, stopId }] };
const row = (kind: string, key = kind, payload: unknown = {}) => ({
  kind,
  recordKey: key,
  payload,
  recordedAt: new Date(),
  id: key,
});
const departure = row("MANIFEST", "MANIFEST", manifest);
const onboard = row("CAMPUS_BOARDED", "CAMPUS_BOARDED:" + studentId);
const arrived = row("STOP_ARRIVED", "STOP_ARRIVED:" + stopId);
const permit = row("HANDOVER_APPROVED", "HANDOVER_APPROVED:12345678", {
  kind: "HANDOVER_APPROVED",
  studentId,
  guardianRelationshipId,
  identityChecked: true,
  operationId: "12345678",
});
const hold = row("HANDOVER_HOLD", "HANDOVER_HOLD:09876543", {
  kind: "HANDOVER_HOLD",
  studentId,
  stopped: true,
  reason: "Guardian unavailable",
  operationId: "09876543",
});
const input = { kind: "HANDOVER", studentId, stopped: true, identityMatched: true };

beforeEach(() => {
  vi.resetAllMocks();
  runDriverTransaction.mockImplementation((_permission, action) => action(tx, scope));
  vi.stubEnv("TRANSPORT_DRIVER_GPS_ENABLED", "true");
  tx.transportTrip.findFirst.mockResolvedValue(trip);
  tx.employeeAccountLink.findFirst.mockResolvedValue({ id: "link" });
  tx.driverTripRecord.findMany.mockResolvedValue([departure, onboard, arrived]);
  tx.transportTripEvent.findMany.mockResolvedValue([]);
  tx.driverTripRecord.create.mockImplementation(async ({ data }) => ({
    ...data,
    id: "record",
    recordedAt: new Date(),
  }));
});

describe("assigned driver workflow service", () => {
  it("rejects an unrelated driver before any write", async () => {
    tx.employeeAccountLink.findFirst.mockResolvedValue(null);
    await expect(recordDriverTripOperation(tripId, input)).rejects.toMatchObject({
      code: "TRIP_ASSIGNMENT_FORBIDDEN",
    });
    expect(tx.driverTripRecord.create).not.toHaveBeenCalled();
  });
  it("calls branch authorization before looking up the driver's employee assignment", async () => {
    branchAccess.mockRejectedValue(new Error("Wrong branch"));
    await expect(recordDriverTripOperation(tripId, input)).rejects.toThrow("Wrong branch");
    expect(tx.employeeAccountLink.findFirst).not.toHaveBeenCalled();
  });
  it("does not permit a drop without dispatch verification", async () => {
    await expect(recordDriverTripOperation(tripId, input)).rejects.toThrow("authorized recipient");
    expect(tx.transportTripEvent.create).not.toHaveBeenCalled();
  });
  it("rechecks authorization at physical handover", async () => {
    tx.driverTripRecord.findMany.mockResolvedValue([departure, onboard, arrived, permit]);
    tx.studentGuardianRelationship.findFirst.mockResolvedValue(null);
    await expect(recordDriverTripOperation(tripId, input)).rejects.toThrow("authorized recipient");
    expect(tx.studentGuardianRelationship.findFirst.mock.calls[0]?.[0].where).toMatchObject({
      schoolId: trip.schoolId,
      studentId,
      id: guardianRelationshipId,
      isAuthorizedPickup: true,
      status: "ACTIVE",
      revokedAt: null,
    });
    expect(tx.transportTripEvent.create).not.toHaveBeenCalled();
  });
  it("invalidates a previously verified recipient if the driver files a subsequent hold", async () => {
    tx.driverTripRecord.findMany.mockResolvedValue([departure, onboard, arrived, permit, hold]);
    await expect(recordDriverTripOperation(tripId, input)).rejects.toThrow("authorized recipient");
    expect(tx.studentGuardianRelationship.findFirst).not.toHaveBeenCalled();
  });
  it("persists a verified drop at the manifest stop", async () => {
    tx.driverTripRecord.findMany.mockResolvedValue([departure, onboard, arrived, permit]);
    tx.studentGuardianRelationship.findFirst.mockResolvedValue({
      id: guardianRelationshipId,
      guardian: { fullName: "Test guardian" },
    });
    await expect(recordDriverTripOperation(tripId, input)).resolves.toMatchObject({
      kind: "HANDOVER",
    });
    expect(tx.transportTripEvent.create.mock.calls[0]?.[0].data).toMatchObject({
      schoolId: trip.schoolId,
      tripId,
      routeStopId: stopId,
      studentId,
      eventType: "DROPPED",
    });
  });
  it("stores an SOS as a dispatch record and deduplicates the retry", async () => {
    const sos = { kind: "SOS", operationId: "test-sos-1" };
    await expect(recordDriverTripOperation(tripId, sos)).resolves.toMatchObject({ kind: "SOS" });
    expect(tx.transportEmergencyAlert.create).toHaveBeenCalledTimes(1);
    tx.driverTripRecord.findMany.mockResolvedValue([row("SOS", "SOS:test-sos-1", sos)]);
    await expect(recordDriverTripOperation(tripId, sos)).resolves.toMatchObject({ kind: "SOS" });
    expect(tx.transportEmergencyAlert.create).toHaveBeenCalledTimes(1);
  });
  it("blocks stop completion while a child is still onboard", async () => {
    await expect(
      recordDriverTripOperation(tripId, { kind: "STOP_COMPLETED", stopped: true, stopId }),
    ).rejects.toThrow("Resolve all passengers");
  });
  it("keeps passenger stop actions available after an active trip is marked delayed", async () => {
    tx.transportTrip.findFirst.mockResolvedValue({
      ...trip,
      direction: "PICKUP",
      status: "DELAYED",
    });
    tx.driverTripRecord.findMany.mockResolvedValue([departure]);
    await expect(
      recordDriverTripOperation(tripId, { kind: "STOP_ARRIVED", stopped: true, stopId }),
    ).resolves.toMatchObject({ kind: "STOP_ARRIVED" });
    expect(tx.driverTripRecord.create).toHaveBeenCalledTimes(1);
  });
  it("requires final approval even after passenger reconciliation", async () => {
    tx.driverTripRecord.findMany.mockResolvedValue([
      departure,
      onboard,
      arrived,
      row("HANDOVER", "HANDOVER:" + studentId),
      row("STOP_COMPLETED", "STOP_COMPLETED:" + stopId),
    ]);
    await expect(requireDriverCompletion(tx as never, trip as never)).rejects.toThrow(
      "final vehicle inspection",
    );
  });
});

describe("device location service", () => {
  const sample = () => ({ latitude: 20, longitude: 73, accuracy: 20, timestamp: Date.now() });
  it("rejects updates when device ingestion is disabled", async () => {
    vi.stubEnv("TRANSPORT_DRIVER_GPS_ENABLED", "false");
    await expect(shareDriverTripLocation(tripId, sample())).rejects.toMatchObject({
      code: "DRIVER_LOCATION_DISABLED",
    });
    expect(tx.vehicleLocationEvent.create).not.toHaveBeenCalled();
  });
  it("rejects updates for a trip that has ended", async () => {
    tx.transportTrip.findFirst.mockResolvedValue({ ...trip, status: "COMPLETED" });
    await expect(shareDriverTripLocation(tripId, sample())).rejects.toThrow(
      "outside the live tracking window",
    );
  });
  it("does not open GPS tracking for a delayed trip that has not departed", async () => {
    tx.transportTrip.findFirst.mockResolvedValue({
      ...trip,
      actualDepartAt: null,
      status: "DELAYED",
    });
    await expect(shareDriverTripLocation(tripId, sample())).rejects.toThrow(
      "outside the live tracking window",
    );
    expect(tx.vehicleLocationEvent.create).not.toHaveBeenCalled();
  });
  it("continues accepting location updates for an active delayed trip", async () => {
    tx.transportTrip.findFirst.mockResolvedValue({ ...trip, status: "DELAYED" });
    tx.vehicleLocationEvent.create.mockResolvedValue({
      recordedAt: new Date(),
      expiresAt: new Date(Date.now() + 90_000),
    });
    await expect(shareDriverTripLocation(tripId, sample())).resolves.toMatchObject({
      recordedAt: expect.any(Date),
    });
    expect(tx.vehicleLocationEvent.create).toHaveBeenCalledTimes(1);
  });
  it("acknowledges recent duplicates without adding rows", async () => {
    const previous = { recordedAt: new Date(), expiresAt: new Date(Date.now() + 90_000) };
    tx.vehicleLocationEvent.findFirst.mockResolvedValue(previous);
    await expect(shareDriverTripLocation(tripId, sample())).resolves.toEqual(previous);
    expect(tx.vehicleLocationEvent.create).not.toHaveBeenCalled();
  });
  it("uses the assigned vehicle and session tenant when persisting", async () => {
    tx.vehicleLocationEvent.create.mockResolvedValue({
      recordedAt: new Date(),
      expiresAt: new Date(),
    });
    await shareDriverTripLocation(tripId, sample());
    expect(tx.vehicleLocationEvent.create.mock.calls[0]?.[0].data).toMatchObject({
      schoolId: "school",
      vehicleId,
      deviceId: "driver-trip:" + tripId,
    });
  });
});
