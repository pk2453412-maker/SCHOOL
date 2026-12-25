import { createHmac } from "node:crypto";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { getPermissionDefinition, getRoleTemplate } from "../../packages/permissions/src/index";

const mockTx = {
  fileAsset: { findFirst: vi.fn() },
  transportVehicle: {
    create: vi.fn(),
    findFirst: vi.fn(),
    findFirstOrThrow: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
  },
  transportVehicleDocument: {
    findFirst: vi.fn(),
    create: vi.fn(),
    findMany: vi.fn(),
  },
  vehicleLocationEvent: { create: vi.fn() },
  transportTrip: {
    findFirst: vi.fn(),
    update: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    count: vi.fn(),
  },
  transportRoute: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn() },
  transportRouteStop: { findFirst: vi.fn(), findMany: vi.fn() },
  transportStop: { findMany: vi.fn() },
  transportPreTripChecklist: { upsert: vi.fn(), findFirst: vi.fn() },
  studentTransportAllocation: { findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), updateMany: vi.fn() },
  studentPickupRelease: { findFirst: vi.fn(), findMany: vi.fn() },
  transportTripEvent: { findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn() },
  student: { findMany: vi.fn() },
  studentGuardianRelationship: { findMany: vi.fn() },
  transportMaintenanceRecord: { findFirst: vi.fn(), update: vi.fn(), count: vi.fn() },
  transportRequestRecord: { findFirst: vi.fn(), update: vi.fn() },
  transportEmergencyAlert: { findUnique: vi.fn(), create: vi.fn() },
  schoolRoleAssignment: { findMany: vi.fn() },
  schoolNotification: { findFirst: vi.fn(), createMany: vi.fn() },
  feeCategory: { findMany: vi.fn() },
  branchMembership: { findMany: vi.fn() },
  $queryRaw: vi.fn(),
  $executeRaw: vi.fn(),
};

vi.mock("@/server/operations/operations-auth", () => {
  class OperationsServiceError extends Error {
    constructor(
      message: string,
      readonly status: number,
      readonly code: string,
      readonly details?: unknown,
    ) {
      super(message);
    }
  }
  return {
    OperationsServiceError,
    assertOperationsBranchAccess: vi.fn().mockResolvedValue(undefined),
    lockOperationsIdempotencyKey: vi.fn().mockResolvedValue(undefined),
    runOperationsTransaction: vi.fn(async (_perm, fn) =>
      fn(mockTx, {
        schoolId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        branchId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        actor: {
          userId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
          membershipId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        },
      }),
    ),
  };
});

vi.mock("@arclivo/database/audit", () => ({
  writeAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../../packages/database/src/audit/audit-service", () => ({
  writeAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@arclivo/database/numbering", () => ({
  nextTenantNumber: vi.fn().mockResolvedValue("TRN-0001"),
}));

vi.mock("../../packages/database/src/numbering/number-series", () => ({
  nextTenantNumber: vi.fn().mockResolvedValue("TRN-0001"),
}));

vi.mock("@arclivo/permissions/server", () => ({
  getEffectiveSchoolAuthorizationSummaryInTransaction: vi.fn().mockResolvedValue({
    grants: [{ permissionKey: "transport.view", scopes: ["SCHOOL"] }],
  }),
}));

vi.mock("../../packages/permissions/src/server/index", () => ({
  getEffectiveSchoolAuthorizationSummaryInTransaction: vi.fn().mockResolvedValue({
    grants: [{ permissionKey: "transport.view", scopes: ["SCHOOL"] }],
  }),
}));

vi.mock("@arclivo/storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@arclivo/storage")>();
  return {
    ...actual,
    ensureStorageDirectory: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...actual,
    writeFile: vi.fn().mockResolvedValue(undefined),
    readFile: vi.fn().mockResolvedValue(Buffer.from("%PDF-1.4")),
  };
});

import {
  createTransportVehicleExtended,
  completeTripWithReconciliation,
  recordExtendedPassengerEvent,
  submitPreTripChecklist,
} from "@/server/operations/transport-extended.service";
import { recordVerifiedVehicleLocation } from "@/server/operations/transport.service";
import {
  createEmergencyAlert,
  getTransportFeesReadOnlyOverview,
  reviewTransportRequest,
  updateMaintenanceLifecycle,
  uploadPrivateTransportFile,
} from "@/server/operations/transport-ops-extended.service";

const TRIP_ID = "11111111-1111-4111-8111-111111111111";
const ROUTE_ID = "22222222-2222-4222-8222-222222222222";
const VEHICLE_ID = "33333333-3333-4333-8333-333333333333";
const STOP_ID = "44444444-4444-4444-8444-444444444444";
const STUDENT_ID = "55555555-5555-4555-8555-555555555555";

describe("Phase 10 Transport Backend Services & Security Integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces all 12 transport permissions as IMPLEMENTED and assigns transport.track without payroll/exam/finance leakage", () => {
    const keys = [
      "transport.view",
      "transport.manage_vehicles",
      "transport.manage_routes",
      "transport.manage_drivers",
      "transport.manage_documents",
      "transport.manage_trips",
      "transport.record_attendance",
      "transport.assign_students",
      "transport.manage_maintenance",
      "transport.manage_fuel",
      "transport.track",
      "transport.export",
    ];
    for (const key of keys) {
      expect(getPermissionDefinition(key)?.status).toBe("IMPLEMENTED");
    }

    const tm = getRoleTemplate("TRANSPORT_MANAGER");
    expect(tm).toBeDefined();
    const tmPerms = new Set(tm?.permissions.map((p) => p.permissionKey) ?? []);
    expect(tmPerms.has("transport.track")).toBe(true);
    expect(tmPerms.has("transport.manage_drivers")).toBe(true);
    expect(tmPerms.has("finance.collect")).toBe(false);
    expect(tmPerms.has("payroll.approve")).toBe(false);
    expect(tmPerms.has("examinations.marks.approve")).toBe(false);
  });

  it("accepts signed GPS telemetry only from the device configured on that vehicle", async () => {
    vi.stubEnv("TRANSPORT_TELEMETRY_SECRET", "phase13-test-secret");
    try {
      const recordedAt = new Date();
      const input = {
        vehicleId: VEHICLE_ID,
        deviceId: "gps-bus-01",
        recordedAt: recordedAt.toISOString(),
        latitude: 28.6139,
        longitude: 77.209,
        nonce: "phase13-gps-nonce-01",
      };
      const canonical = [
        input.deviceId,
        input.vehicleId,
        input.recordedAt,
        String(input.latitude),
        String(input.longitude),
        input.nonce,
      ].join("\n");
      const signedInput = {
        ...input,
        signature: createHmac("sha256", "phase13-test-secret").update(canonical).digest("hex"),
      };

      mockTx.transportVehicle.findFirst.mockResolvedValueOnce({
        id: VEHICLE_ID,
        branchId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        gpsDeviceRef: "gps-different-vehicle",
      });
      await expect(recordVerifiedVehicleLocation(signedInput)).rejects.toMatchObject({ code: "GPS_DEVICE_MISMATCH" });
      expect(mockTx.vehicleLocationEvent.create).not.toHaveBeenCalled();

      mockTx.transportVehicle.findFirst.mockResolvedValueOnce({
        id: VEHICLE_ID,
        branchId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        gpsDeviceRef: input.deviceId,
      });
      mockTx.vehicleLocationEvent.create.mockResolvedValue({ id: "gps-event-1", vehicleId: VEHICLE_ID });
      await expect(recordVerifiedVehicleLocation(signedInput)).resolves.toMatchObject({ vehicleId: VEHICLE_ID });
      expect(mockTx.vehicleLocationEvent.create).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("prevents one external GPS device reference from being assigned to multiple vehicles", async () => {
    mockTx.transportVehicle.findFirst.mockResolvedValue({ id: "another-vehicle" });
    await expect(
      createTransportVehicleExtended({
        vehicleNo: "BUS-GPS-02",
        registrationNo: "TEST-GPS-02",
        name: "GPS Fixture Vehicle",
        vehicleType: "BUS",
        passengerCapacity: 40,
        gpsDeviceRef: "gps-bus-01",
      }),
    ).rejects.toMatchObject({ code: "GPS_DEVICE_IN_USE" });
    expect(mockTx.transportVehicle.create).not.toHaveBeenCalled();
  });

  it("rejects disguised executables in uploadPrivateTransportFile and accepts valid PDFs", async () => {
    await expect(
      uploadPrivateTransportFile({
        bucket: "vehicle-documents",
        fileName: "malware.pdf",
        mimeType: "application/pdf",
        base64Data: Buffer.from("MZ\x90\x00\x03").toString("base64"),
      }),
    ).rejects.toMatchObject({ code: "INVALID_FILE_SIGNATURE" });

    const ok = await uploadPrivateTransportFile({
      bucket: "vehicle-documents",
      fileName: "insurance.pdf",
      mimeType: "application/pdf",
      base64Data: Buffer.from("%PDF-1.4\n1 0 obj").toString("base64"),
    });
    expect(ok.mimeType).toBe("application/pdf");
    expect(ok.bucket).toBe("vehicle-documents");
    expect(mockTx.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it("blocks Pre-Trip CLEAR when mandatory checklist items fail", async () => {
    mockTx.transportTrip.findFirst.mockResolvedValue({
      id: TRIP_ID,
      branchId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      vehicleId: VEHICLE_ID,
      status: "SCHEDULED",
    });
    await expect(
      submitPreTripChecklist({
        tripId: TRIP_ID,
        mode: "CLEAR",
        idempotencyKey: "chk-clear-fail-1",
        items: [{ code: "BRAKES", label: "Brakes", mandatory: true, status: "FAIL" }],
      }),
    ).rejects.toMatchObject({ code: "MANDATORY_SAFETY_CHECK_FAILED" });
  });

  it("blocks DROP SCHOOL_BOARDED when student already released by Reception Early Departure", async () => {
    mockTx.transportTripEvent.findUnique.mockResolvedValue(null);
    mockTx.transportTrip.findFirst.mockResolvedValue({
      id: TRIP_ID,
      branchId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      routeId: ROUTE_ID,
      direction: "DROP",
      status: "IN_PROGRESS",
      tripDate: new Date("2026-06-01T00:00:00.000Z"),
    });
    mockTx.transportRouteStop.findFirst.mockResolvedValue({ id: STOP_ID });
    mockTx.studentTransportAllocation.findFirst.mockResolvedValue({
      id: "alloc-1",
      pickupRouteStopId: STOP_ID,
      dropRouteStopId: STOP_ID,
    });
    mockTx.studentPickupRelease.findFirst.mockResolvedValue({
      id: "rel-1",
      pickupPersonName: "Mother",
    });

    await expect(
      recordExtendedPassengerEvent(TRIP_ID, {
        studentId: STUDENT_ID,
        stopId: STOP_ID,
        eventType: "SCHOOL_BOARDED",
        idempotencyKey: "drop-early-dep-1",
      }),
    ).rejects.toMatchObject({ code: "EARLY_DEPARTURE_RELEASED" });
  });

  it("requires guardian verification recipient + method before HANDED_OVER and blocks incomplete reconciliation", async () => {
    mockTx.transportTripEvent.findUnique.mockResolvedValue(null);
    mockTx.transportTrip.findFirst.mockResolvedValue({
      id: TRIP_ID,
      branchId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      routeId: ROUTE_ID,
      direction: "DROP",
      status: "IN_PROGRESS",
      tripDate: new Date("2026-06-01T00:00:00.000Z"),
    });
    mockTx.transportRouteStop.findFirst.mockResolvedValue({ id: STOP_ID });
    mockTx.studentTransportAllocation.findFirst.mockResolvedValue({
      id: "alloc-1",
      pickupRouteStopId: STOP_ID,
      dropRouteStopId: STOP_ID,
    });

    await expect(
      recordExtendedPassengerEvent(TRIP_ID, {
        studentId: STUDENT_ID,
        stopId: STOP_ID,
        eventType: "HANDED_OVER",
        idempotencyKey: "handover-no-guardian-1",
      }),
    ).rejects.toMatchObject({ code: "GUARDIAN_VERIFICATION_REQUIRED" });

    mockTx.studentTransportAllocation.findMany.mockResolvedValue([{ studentId: STUDENT_ID }]);
    mockTx.transportTripEvent.findMany.mockResolvedValue([
      { studentId: STUDENT_ID, eventType: "GUARDIAN_UNAVAILABLE", occurredAt: new Date() },
    ]);
    mockTx.transportPreTripChecklist.findFirst.mockResolvedValue({ status: "CLEARED", mandatoryPassed: true });

    await expect(
      completeTripWithReconciliation(TRIP_ID, {
        finalClearanceConfirmed: true,
        idempotencyKey: "reconcile-incomplete-1",
      }),
    ).rejects.toMatchObject({ code: "TRIP_RECONCILIATION_INCOMPLETE" });
  });

  it("never restores vehicle on invoice upload; restores only after CLEAR_AND_RESTORE with zero open repairs", async () => {
    const recId = "66666666-6666-4666-8666-666666666666";
    mockTx.transportMaintenanceRecord.findFirst.mockResolvedValue({
      id: recId,
      branchId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      vehicleId: VEHICLE_ID,
      status: "IN_PROGRESS",
    });
    mockTx.transportMaintenanceRecord.update.mockResolvedValue({ id: recId, status: "IN_PROGRESS" });

    await updateMaintenanceLifecycle(recId, {
      action: "UPLOAD_INVOICE",
      invoiceFileAssetId: "77777777-7777-4777-8777-777777777777",
    });
    expect(mockTx.transportVehicle.update).not.toHaveBeenCalled();

    mockTx.transportMaintenanceRecord.findFirst.mockResolvedValue({
      id: recId,
      branchId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      vehicleId: VEHICLE_ID,
      status: "WORK_COMPLETED",
    });
    mockTx.transportMaintenanceRecord.count.mockResolvedValue(0);
    mockTx.transportRoute.findFirst.mockResolvedValue(null);
    mockTx.transportMaintenanceRecord.update.mockResolvedValue({ id: recId, status: "CLEARED" });

    await updateMaintenanceLifecycle(recId, { action: "CLEAR_AND_RESTORE" });
    expect(mockTx.transportVehicle.update).toHaveBeenCalledWith({
      where: { id: VEHICLE_ID },
      data: { status: "AVAILABLE" },
    });
  });

  it("blocks over-capacity Transport Request approval", async () => {
    mockTx.transportRequestRecord.findFirst.mockResolvedValue({
      id: "88888888-8888-4888-8888-888888888888",
      branchId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      category: "NEW_ENROLLMENT",
      requestedRouteId: ROUTE_ID,
      decisionHistoryJson: [],
    });
    mockTx.transportRoute.findFirst.mockResolvedValue({ id: ROUTE_ID, vehicleId: VEHICLE_ID });
    mockTx.transportVehicle.findFirstOrThrow.mockResolvedValue({
      passengerCapacity: 40,
      approvedStudentCapacity: 40,
    });
    mockTx.studentTransportAllocation.count.mockResolvedValue(40);

    await expect(
      reviewTransportRequest("88888888-8888-4888-8888-888888888888", {
        decision: "APPROVE",
        decisionNotes: "Approve",
      }),
    ).rejects.toMatchObject({ code: "CAPACITY_EXCEEDED" });
  });

  it("notifies admins on emergency alert and returns non-replacement disclaimer", async () => {
    mockTx.transportEmergencyAlert.findUnique.mockResolvedValue(null);
    mockTx.studentTransportAllocation.count.mockResolvedValue(28);
    mockTx.transportEmergencyAlert.create.mockResolvedValue({
      id: "99999999-9999-4999-8999-999999999999",
      title: "Engine Smoke",
      category: "BREAKDOWN",
    });
    mockTx.schoolRoleAssignment.findMany.mockResolvedValue([
      { membership: { userId: "admin-user-1" } },
    ]);

    const res = await createEmergencyAlert({
      routeId: ROUTE_ID,
      category: "BREAKDOWN",
      severity: "CRITICAL",
      title: "Engine Smoke",
      description: "Bus stopped near Sector 18 market",
      idempotencyKey: "emg-test-0001",
    });
    expect(res.notifiedAdmins).toBe(1);
    expect(res.emergencyServicesDisclaimer).toContain("emergency services");
    expect(mockTx.schoolNotification.createMany).toHaveBeenCalledTimes(1);
  });

  it("provides read-only transport fees without exposing payment collection mutations", async () => {
    mockTx.transportRoute.findMany.mockResolvedValue([{ id: ROUTE_ID, code: "R1", name: "North", feeCategoryCode: "TRN_A" }]);
    mockTx.transportStop.findMany.mockResolvedValue([]);
    mockTx.feeCategory.findMany.mockResolvedValue([
      {
        id: "fc-1",
        code: "TRN_A",
        name: "Transport Fee Zone A",
        frequency: "MONTHLY",
        structureItems: [{ amountMinor: BigInt(150000), scheduleKey: "APR", structure: { name: "2026-27", currency: "INR", status: "PUBLISHED" } }],
      },
    ]);
    mockTx.studentTransportAllocation.count.mockResolvedValue(32);

    const fees = await getTransportFeesReadOnlyOverview();
    expect(fees.readOnlyNotice).toContain("restricted to Finance");
    expect(fees.activeTransportEnrollments).toBe(32);
    expect(fees.feeCategories[0]!.items[0]!.amountMinor).toBe(150000);
  });
});
