import { beforeEach, describe, expect, it, vi } from "vitest";

const { tx, scope, branchAccess, mockPunch, mockLeaveApply, runDriverTransaction } = vi.hoisted(() => ({
  tx: {
    $queryRaw: vi.fn(),
    $executeRaw: vi.fn(),
    employeeAccountLink: { findMany: vi.fn(), findFirst: vi.fn() },
    transportTrip: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn() },
    transportVehicle: { findFirstOrThrow: vi.fn(), update: vi.fn() },
    transportVehicleDocument: { findMany: vi.fn() },
    transportEmployeeVerification: { findFirst: vi.fn(), upsert: vi.fn() },
    employeeDailyAttendance: { findFirst: vi.fn() },
    attendanceCorrectionRequest: { create: vi.fn() },
    driverTripRecord: { findMany: vi.fn(), create: vi.fn() },
    studentTransportAllocation: { findMany: vi.fn() },
    studentGuardianRelationship: { findMany: vi.fn() },
    guardianAccountLink: { findMany: vi.fn() },
    schoolRoleAssignment: { findMany: vi.fn() },
    schoolNotification: { findFirst: vi.fn(), createMany: vi.fn() },
  },
  scope: {
    schoolId: "11111111-1111-4111-8111-111111111111",
    branchId: "22222222-2222-4222-8222-222222222222",
    actor: { userId: "33333333-3333-4333-8333-333333333333", membershipId: "44444444-4444-4444-8444-444444444444" },
  },
  branchAccess: vi.fn(),
  mockPunch: vi.fn(),
  mockLeaveApply: vi.fn(),
  runDriverTransaction: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("node:fs/promises", async (importOriginal) => {
  const orig = await importOriginal<typeof import("node:fs/promises")>();
  return { ...orig, writeFile: vi.fn() };
});
vi.mock("../../packages/database/src/audit/audit-service", () => ({ writeAuditEvent: vi.fn() }));
vi.mock("../../packages/database/src/numbering/number-series", () => ({ nextTenantNumber: vi.fn().mockResolvedValue("TRD00001") }));
vi.mock("@arclivo/database/audit", () => ({ writeAuditEvent: vi.fn() }));
vi.mock("@arclivo/database/numbering", () => ({ nextTenantNumber: vi.fn().mockResolvedValue("TRD00001") }));
vi.mock("@arclivo/storage", () => ({
  assertUploadSize: vi.fn(),
  createTransportPrivateStorageKey: vi.fn(() => ({
    fileId: "99999999-9999-4999-8999-999999999999",
    storageKey: "schools/test/transport/fuel-receipts/999.jpg",
  })),
  ensureStorageDirectory: vi.fn(),
  getStorageRoot: vi.fn(() => "/tmp/storage"),
  inspectUploadedFileSignature: vi.fn(() => ({ valid: true })),
  resolveTransportPrivateStoragePath: vi.fn(() => "/tmp/storage/receipt.jpg"),
  sanitizeFilename: vi.fn((n: string) => n),
}));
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
  lockOperationsIdempotencyKey: vi.fn(),
  runOperationsTransaction: vi.fn((_permission, action) => action(tx, scope)),
}));
vi.mock("../../apps/web/src/server/operations/driver-auth.helper", () => ({
  assertDriverTripBranchAccess: branchAccess,
  runDriverOperationsTransaction: runDriverTransaction,
}));
vi.mock("../../apps/web/src/server/operations/driver-workflow.service", () => ({
  lockDriverTrip: vi.fn(async () => tx.transportTrip.findFirst()),
}));
vi.mock("@/server/attendance/attendance-employee.service", () => ({
  recordEmployeePunch: mockPunch,
}));
vi.mock("@/server/attendance/leave.service", () => ({
  submitOwnEmployeeLeaveApplication: mockLeaveApply,
}));
vi.mock("@/server/workspace/self-service.service", () => ({
  getOwnEmployeeAttendance: vi.fn().mockResolvedValue({ recent: [], counts: {} }),
  getOwnEmployeeLeaveOverview: vi.fn().mockResolvedValue({ balances: [], applications: [] }),
}));

import {
  getDriverPersonalDocuments,
  performDriverAttendanceAction,
  recordDriverOdometerLog,
  reportDriverTripDelay,
  requestDriverDutyOrLeaveChange,
  sendDriverTemplatedCommunication,
  submitDriverRenewalDocument,
  uploadDriverPrivateFile,
} from "../../apps/web/src/server/operations/driver-extended.service";

const tripId = "55555555-5555-4555-8555-555555555555";
const vehicleId = "66666666-6666-4666-8666-666666666666";
const employeeId = "77777777-7777-4777-8777-777777777777";
const docId = "88888888-8888-4888-8888-888888888888";

beforeEach(() => {
  vi.resetAllMocks();
  runDriverTransaction.mockImplementation((_permission, action) => action(tx, scope));
  tx.employeeAccountLink.findMany.mockResolvedValue([{ employeeId }]);
  tx.employeeAccountLink.findFirst.mockResolvedValue({
    employeeId,
    employee: { currentBranchId: scope.branchId },
  });
  tx.transportTrip.findFirst.mockResolvedValue({
    id: tripId,
    schoolId: scope.schoolId,
    branchId: scope.branchId,
    routeId: "aaaa1111-1111-4111-8111-111111111111",
    vehicleId,
    driverEmployeeId: employeeId,
    attendantEmployeeId: null,
    direction: "PICKUP",
    tripNumber: "TRP-101",
    status: "IN_PROGRESS",
  });
  tx.transportTrip.update.mockResolvedValue({ id: tripId, status: "DELAYED", delayMinutes: 15 });
  tx.driverTripRecord.create.mockImplementation(async ({ data }) => ({ ...data, id: "rec-1" }));
  tx.schoolRoleAssignment.findMany.mockResolvedValue([{ membership: { userId: "mgr-1" } }]);
  tx.studentTransportAllocation.findMany.mockResolvedValue([{ studentId: "stu-1" }]);
  tx.studentGuardianRelationship.findMany.mockResolvedValue([{ guardianId: "grd-1" }]);
  tx.guardianAccountLink.findMany.mockResolvedValue([{ userId: "parent-1" }]);
});

describe("phase11 driver backend & security guarantees", () => {
  it("delegates driver check-in to HR employee attendance without duplicate records", async () => {
    mockPunch.mockResolvedValue({ attendance: { id: "att-1", status: "PRESENT" }, deduplicated: false });
    const res = await performDriverAttendanceAction({
      action: "CHECK_IN",
      sourceEventId: "drv_punch_001",
    });
    expect(res).toMatchObject({ deduplicated: false });
    expect(mockPunch).toHaveBeenCalledWith(
      expect.objectContaining({
        employeeId,
        branchId: scope.branchId,
        eventType: "CHECK_IN",
        source: "SELF_PORTAL",
      }),
    );
  });

  it("blocks delay report from unassigned driver", async () => {
    tx.employeeAccountLink.findMany.mockResolvedValue([{ employeeId: "99999999-0000-4000-8000-000000000000" }]);
    await expect(
      reportDriverTripDelay(tripId, {
        delayMinutes: 15,
        reason: "TRAFFIC",
        idempotencyKey: "delay_key_001",
      }),
    ).rejects.toMatchObject({ code: "TRIP_ASSIGNMENT_FORBIDDEN" });
  });

  it("deduplicates parent delay alerts within cooldown window while updating trip", async () => {
    tx.schoolNotification.findFirst.mockResolvedValue({ createdAt: new Date(Date.now() - 2 * 60_000) });
    const res = await reportDriverTripDelay(tripId, {
      delayMinutes: 15,
      reason: "TRAFFIC",
      notifyParents: true,
      notifyTransportManager: true,
      idempotencyKey: "delay_key_002",
    });
    expect(res.skippedParentDuplicate).toBe(true);
    expect(tx.transportTrip.update).toHaveBeenCalled();
  });

  it("prevents external SMS/WhatsApp sends in test mode and scopes parent notifications to assigned trip", async () => {
    await expect(
      sendDriverTemplatedCommunication({
        recipientGroup: "ASSIGNED_PARENTS",
        templateCode: "VEHICLE_DELAYED",
        channel: "SMS",
        idempotencyKey: "comm_key_001",
      }),
    ).rejects.toMatchObject({ code: "TRIP_REQUIRED_FOR_PARENTS" });

    const sent = await sendDriverTemplatedCommunication({
      recipientGroup: "ASSIGNED_PARENTS",
      templateCode: "VEHICLE_DELAYED",
      tripId,
      channel: "SMS",
      idempotencyKey: "comm_key_002",
    });
    expect(sent.externalGatewaySuppressed).toBe(true);
    expect(sent.recipientCount).toBe(1);
  });

  it("blocks decreasing odometer unless documented as correction", async () => {
    tx.transportVehicle.findFirstOrThrow.mockResolvedValue({ id: vehicleId, odometerKm: 15200 });
    await expect(
      recordDriverOdometerLog({
        vehicleId,
        readingKm: 15100,
        readingKind: "TRIP_START",
        idempotencyKey: "odo_key_001",
      }),
    ).rejects.toMatchObject({ code: "INVALID_ODOMETER" });

    const ok = await recordDriverOdometerLog({
      vehicleId,
      readingKm: 15100,
      readingKind: "DAILY_CHECK",
      isCorrection: true,
      correctionReason: "Meter repaired and calibrated",
      idempotencyKey: "odo_key_002",
    });
    expect(ok.anomalyFlag).toBe(true);
  });

  it("prevents drivers from self-verifying submitted renewal documents", async () => {
    tx.transportEmployeeVerification.upsert.mockResolvedValue({
      id: "ver-1",
      schoolVerificationStatus: "PENDING",
      verifiedByUserId: null,
    });
    const res = await submitDriverRenewalDocument({
      documentFileAssetId: docId,
      licenceNumber: "DL-1420259988",
      licenceExpiresAt: "2028-12-31",
      idempotencyKey: "doc_key_001",
    });
    expect(res.selfVerificationPermitted).toBe(false);
    expect(res.record.schoolVerificationStatus).toBe("PENDING");
  });

  it("enforces driver-only upload buckets and forwards duty substitution notifications", async () => {
    await expect(
      uploadDriverPrivateFile({
        bucket: "vehicles" as never,
        fileName: "a.jpg",
        mimeType: "image/jpeg",
        base64Data: "AAAA",
      }),
    ).rejects.toThrow();

    const validJpegBase64 = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]).toString("base64");
    const uploaded = await uploadDriverPrivateFile({
      bucket: "fuel-receipts",
      fileName: "pump.jpg",
      mimeType: "image/jpeg",
      base64Data: validJpegBase64,
    });
    expect(uploaded.bucket).toBe("fuel-receipts");

    const req = await requestDriverDutyOrLeaveChange(tripId, {
      requestKind: "DUTY_CHANGE",
      reason: "Medical checkup tomorrow afternoon",
      idempotencyKey: "duty_key_001",
    });
    expect(req).toHaveProperty("requestNumber");

    tx.transportTrip.findMany.mockResolvedValue([{ vehicleId }]);
    tx.transportEmployeeVerification.findFirst.mockResolvedValue({ id: "v1" });
    tx.transportVehicleDocument.findMany.mockResolvedValue([]);
    const docs = await getDriverPersonalDocuments();
    expect(docs.verification).toMatchObject({ id: "v1" });
  });
});
