import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => {
  const model = () => ({
    findMany: vi.fn().mockResolvedValue([]),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    upsert: vi.fn(),
    aggregate: vi.fn(),
    count: vi.fn().mockResolvedValue(0),
  });
  return {
    tx: {
      $queryRaw: vi.fn(),
      $executeRaw: vi.fn(),
      hostel: model(),
      studentEnrollment: model(),
      hostelAllocation: model(),
      hostelWorkspaceRecord: model(),
      hostelWorkspaceEvent: model(),
      hostelSessionObservation: model(),
      hostelStaffAssignment: model(),
      hostelRoom: model(),
      hostelBed: model(),
      hostelBuilding: model(),
      hostelFloor: model(),
      hostelLeaveRequest: model(),
      hostelGatePass: model(),
      studentDocument: model(),
      employeeAccountLink: model(),
    },
    access: vi.fn(),
    authorization: vi.fn(),
    scope: {
      schoolId: "11111111-1111-4111-8111-111111111111",
      branchId: "22222222-2222-4222-8222-222222222222",
      actor: {
        userId: "33333333-3333-4333-8333-333333333333",
        membershipId: "44444444-4444-4444-8444-444444444444",
      },
    },
  };
});
vi.mock("server-only", () => ({}));
vi.mock("../../packages/database/src/audit/audit-service", () => ({ writeAuditEvent: vi.fn() }));
vi.mock("../../packages/permissions/src/server/authorization.service", () => ({
  authorizeSchoolPermissionInTransaction: mocks.authorization,
}));
vi.mock("../../packages/permissions/src/server/index", () => ({
  authorizeSchoolPermissionInTransaction: mocks.authorization,
  getEffectiveSchoolAuthorizationSummaryInTransaction: vi.fn(),
}));
vi.mock("../../apps/web/src/server/operations/hostel-notifications", () => ({
  queueHostelInAppNotice: vi.fn().mockResolvedValue(0),
}));
vi.mock("@arclivo/database/audit", () => ({ writeAuditEvent: vi.fn() }));
vi.mock("@arclivo/permissions/server", () => ({
  authorizeSchoolPermissionInTransaction: mocks.authorization,
  getEffectiveSchoolAuthorizationSummaryInTransaction: vi.fn(),
}));
vi.mock("../../apps/web/src/server/operations/hostel-access", () => ({
  assertHostelAccess: mocks.access,
  hostelAccess: mocks.access,
  hostelPermissionApplies: vi.fn().mockReturnValue(true),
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
  assertOperationsBranchAccess: vi.fn(),
  lockOperationsIdempotencyKey: vi.fn(),
  runOperationsTransaction: vi.fn((_key, fn) => fn(mocks.tx, mocks.scope)),
}));
import { allocateHostelBed } from "../../apps/web/src/server/operations/hostel.service";
import {
  createHostelWorkspaceRecord,
  updateHostelWorkspaceRecord,
  saveHostelSession,
  hostelResidentAction,
  manageHostelFacility,
} from "../../apps/web/src/server/operations/hostel-workspace.service";
const hostelId = "55555555-5555-4555-8555-555555555555";
const allocationId = "66666666-6666-4666-8666-666666666666";
const roomId = "77777777-7777-4777-8777-777777777777";
const recordId = "88888888-8888-4888-8888-888888888888";
const resident = {
  id: allocationId,
  schoolId: mocks.scope.schoolId,
  hostelId,
  roomId,
  studentId: recordId,
  bedId: recordId,
  status: "ACTIVE",
  effectiveFrom: new Date("2020-01-01"),
  effectiveUntil: null,
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.authorization.mockResolvedValue({ allowed: true });
  mocks.access.mockResolvedValue({
    restricted: true,
    roomIds: [roomId],
    rooms: [{ id: roomId, hostelId }],
    hostels: [{ id: hostelId, branchId: mocks.scope.branchId, approvedCapacity: 2, status: "ACTIVE" }],
    assignments: [],
  });
  mocks.tx.hostelWorkspaceRecord.findUnique.mockResolvedValue(null);
  mocks.tx.hostelWorkspaceRecord.findFirst.mockResolvedValue(null);
  mocks.tx.hostelWorkspaceEvent.findUnique.mockResolvedValue(null);
  mocks.tx.hostelWorkspaceRecord.create.mockImplementation(async ({ data }) => ({
    id: recordId,
    ...data,
  }));
  mocks.tx.hostelWorkspaceRecord.update.mockImplementation(async ({ data }) => ({
    id: recordId,
    ...data,
  }));
  mocks.tx.hostelAllocation.findFirst.mockResolvedValue(resident);
  mocks.tx.hostelSessionObservation.findUnique.mockResolvedValue(null);
  mocks.tx.hostelBed.findMany.mockResolvedValue([]);
});
describe("Phase 12 server workflow safeguards", () => {
  it("rejects an additional bed when approved hostel capacity is exhausted", async () => {
    mocks.tx.hostelRoom.findFirst.mockResolvedValue({ id: roomId, hostelId, approvedOccupancy: 1, status: "ACTIVE" });
    mocks.tx.hostelBed.findMany.mockResolvedValue([{ code: "A1" }]);
    mocks.tx.hostelRoom.aggregate.mockResolvedValue({ _sum: { approvedOccupancy: 2 } });
    await expect(manageHostelFacility("add-bed", { roomId, code: "A2" })).rejects.toMatchObject({ code: "HOSTEL_CAPACITY_EXCEEDED" });
    expect(mocks.tx.hostelBed.create).not.toHaveBeenCalled();
  });

  it("denies writes outside the hostel assignment before creating data", async () => {
    mocks.access.mockRejectedValueOnce(new Error("assignment denied"));
    await expect(
      createHostelWorkspaceRecord({
        hostelId,
        kind: "MAINTENANCE",
        title: "Leak",
        description: "Water leak",
        idempotencyKey: "operation-1",
      }),
    ).rejects.toThrow("assignment denied");
    expect(mocks.tx.hostelWorkspaceRecord.create).not.toHaveBeenCalled();
  });
  it("persists an emergency as submitted without fabricating delivery", async () => {
    const r = await createHostelWorkspaceRecord({
      hostelId,
      roomId,
      kind: "EMERGENCY",
      title: "Water hazard",
      description: "Wet electrical outlet reported",
      idempotencyKey: "emergency-1",
    });
    expect(r.payload).toMatchObject({ notificationStatus: "NOT_SENT" });
    expect(mocks.tx.hostelWorkspaceRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorUserId: mocks.scope.actor.userId,
          schoolId: mocks.scope.schoolId,
        }),
      }),
    );
  });
  it("rejects edits made against stale record versions", async () => {
    mocks.tx.hostelWorkspaceRecord.findFirst.mockResolvedValue({
      id: recordId,
      kind: "MAINTENANCE",
      hostelId,
      roomId,
      status: "SUBMITTED",
      version: 2,
    });
    await expect(
      updateHostelWorkspaceRecord({
        id: recordId,
        expectedVersion: 1,
        action: "START",
        remarks: "Technician assigned",
        idempotencyKey: "update-1",
      }),
    ).rejects.toThrow("Record changed");
    expect(mocks.tx.hostelWorkspaceRecord.update).not.toHaveBeenCalled();
  });
  it("prevents wardens resolving complaints concerning themselves", async () => {
    mocks.tx.hostelWorkspaceRecord.findFirst.mockResolvedValue({
      id: recordId,
      kind: "COMPLAINT",
      hostelId,
      roomId,
      status: "SUBMITTED",
      version: 1,
      independentReview: true,
      confidential: true,
    });
    await expect(
      updateHostelWorkspaceRecord({
        id: recordId,
        expectedVersion: 1,
        action: "RESOLVE",
        remarks: "Resolved concern",
        idempotencyKey: "update-2",
      }),
    ).rejects.toThrow("Independent management");
  });
  it("requires actual visitor verification before check-in", async () => {
    mocks.tx.hostelWorkspaceRecord.findFirst.mockResolvedValue({
      id: recordId,
      kind: "VISITOR",
      hostelId,
      status: "APPROVED",
      version: 1,
    });
    await expect(
      updateHostelWorkspaceRecord({
        id: recordId,
        expectedVersion: 1,
        action: "CHECK_IN",
        remarks: "Arrived",
        identityVerified: false,
        idempotencyKey: "visit-checkin",
      }),
    ).rejects.toThrow("identity verification");
  });
  it("only allows the receiving employee to acknowledge handover", async () => {
    mocks.tx.hostelWorkspaceRecord.findFirst.mockResolvedValue({
      id: recordId,
      kind: "HANDOVER",
      hostelId,
      status: "SUBMITTED",
      version: 1,
      assignedUserId: recordId,
    });
    await expect(
      updateHostelWorkspaceRecord({
        id: recordId,
        expectedVersion: 1,
        action: "ACKNOWLEDGE",
        remarks: "Reviewed shift",
        idempotencyKey: "handover-1",
      }),
    ).rejects.toThrow("receiving employee");
  });
  it("detects conflicting offline attendance instead of overwriting", async () => {
    mocks.tx.hostelSessionObservation.findUnique.mockResolvedValue({ version: 2, locked: false });
    await expect(
      saveHostelSession({
        hostelId,
        date: "2026-01-01",
        session: "NIGHT",
        observations: [{ allocationId, status: "PRESENT", expectedVersion: 0 }],
        idempotencyKey: "attendance-1",
      }),
    ).rejects.toThrow("Attendance changed");
    expect(mocks.tx.hostelSessionObservation.upsert).not.toHaveBeenCalled();
  });
  it("preserves locked attendance", async () => {
    mocks.tx.hostelSessionObservation.findUnique.mockResolvedValue({ version: 1, locked: true });
    await expect(
      saveHostelSession({
        hostelId,
        date: "2026-01-01",
        session: "NIGHT",
        observations: [{ allocationId, status: "PRESENT", expectedVersion: 1 }],
        idempotencyKey: "attendance-2",
      }),
    ).rejects.toThrow("locked");
  });
  it("does not fabricate approved leave from an attendance tap", async () => {
    mocks.tx.hostelLeaveRequest.findFirst.mockResolvedValue(null);
    await expect(
      saveHostelSession({
        hostelId,
        date: "2026-01-01",
        session: "NIGHT",
        observations: [{ allocationId, status: "ON_LEAVE", expectedVersion: 0 }],
        idempotencyKey: "attendance-3",
      }),
    ).rejects.toThrow("No approved leave");
  });
  it("rejects physical arrival with missing verification", async () => {
    await expect(
      hostelResidentAction("check-in", {
        allocationId,
        documentsVerified: false,
        roomConditionOk: true,
        idempotencyKey: "arrival-1",
      }),
    ).rejects.toThrow("document verification");
    expect(mocks.tx.hostelWorkspaceRecord.create).not.toHaveBeenCalled();
  });
  it("does not close an allocation with outstanding clearances", async () => {
    await expect(
      hostelResidentAction("checkout", {
        allocationId,
        category: "HOSTEL_WITHDRAWAL",
        roomInspected: true,
        bedConditionOk: true,
        keysReturned: false,
        itemsReturned: true,
        messCleared: true,
        idempotencyKey: "checkout-1",
      }),
    ).rejects.toThrow("clearances");
    expect(mocks.tx.hostelAllocation.update).not.toHaveBeenCalled();
  });
  it("prevents marking an occupied bed available", async () => {
    mocks.tx.hostelBed.findFirst.mockResolvedValue({ id: recordId, roomId, status: "OCCUPIED" });
    mocks.tx.hostelRoom.findFirst.mockResolvedValue({ id: roomId, hostelId });
    await expect(
      manageHostelFacility("bed-status", { bedId: recordId, status: "AVAILABLE" }),
    ).rejects.toThrow("active allocation");
    expect(mocks.tx.hostelBed.update).not.toHaveBeenCalled();
  });

  it("supports authorized floor-update and room-update configuration safely", async () => {
    mocks.tx.hostelFloor.findFirst.mockResolvedValue({ id: recordId, hostelId, name: "Floor 1", sortOrder: 1 });
    mocks.tx.hostelFloor.update.mockResolvedValue({ id: recordId, name: "Updated Floor 1", sortOrder: 2 });
    await manageHostelFacility("floor-update", {
      id: recordId,
      name: "Updated Floor 1",
      sortOrder: 2,
      status: "ACTIVE",
      reason: "Rename and reorder floor",
    });
    expect(mocks.tx.hostelFloor.update).toHaveBeenCalledTimes(1);

    mocks.tx.hostelRoom.findFirst.mockResolvedValue({ id: roomId, hostelId, roomNumber: "101", approvedOccupancy: 1 });
    mocks.tx.hostelAllocation.count.mockResolvedValue(1);
    mocks.tx.hostelRoom.aggregate.mockResolvedValue({ _sum: { approvedOccupancy: 0 } });
    mocks.tx.hostelRoom.update.mockResolvedValue({ id: roomId, roomType: "DOUBLE_SHARING" });
    await manageHostelFacility("room-update", {
      id: roomId,
      roomType: "DOUBLE_SHARING",
      facilities: ["Wi-Fi", "Study Table"],
      approvedOccupancy: 2,
      status: "ACTIVE",
      reason: "Update room amenities and occupancy",
    });
    expect(mocks.tx.hostelRoom.update).toHaveBeenCalledTimes(1);
  });

  it("blocks room occupancy reduction below currently active residents", async () => {
    mocks.tx.hostelRoom.findFirst.mockResolvedValue({ id: roomId, hostelId, roomNumber: "101", approvedOccupancy: 4 });
    mocks.tx.hostelAllocation.count.mockResolvedValue(4);
    await expect(
      manageHostelFacility("room-update", {
        id: roomId,
        status: "ACTIVE",
        approvedOccupancy: 2,
        reason: "Reduce capacity",
      }),
    ).rejects.toThrow("currently active residents");
    expect(mocks.tx.hostelRoom.update).not.toHaveBeenCalled();
  });

  it("queues in-app notice and captures open record snapshot on shift handover", async () => {
    mocks.tx.hostelStaffAssignment.findFirst.mockResolvedValue({ id: "asgn-1", userId: recordId, active: true });
    mocks.tx.hostelWorkspaceRecord.findMany.mockResolvedValue([{ id: "open-1", kind: "MAINTENANCE", status: "SUBMITTED" }]);
    mocks.tx.hostelWorkspaceRecord.create.mockResolvedValue({ id: "hnd-1", kind: "HANDOVER" });
    await createHostelWorkspaceRecord({
      hostelId,
      kind: "HANDOVER",
      title: "Night to Morning Handover",
      description: "Active leave and maintenance summary for incoming warden",
      assignedUserId: recordId,
      priority: "NORMAL",
      idempotencyKey: "handover-1",
    });
    expect(mocks.tx.hostelWorkspaceRecord.findMany).toHaveBeenCalledTimes(1);
    expect(mocks.tx.hostelWorkspaceRecord.create).toHaveBeenCalledTimes(1);
  });

  it("blocks bed allocation for UNDER_MAINTENANCE and OUT_OF_SERVICE database bed statuses", async () => {
    for (const status of ["UNDER_MAINTENANCE", "OUT_OF_SERVICE", "RESERVED"]) {
      mocks.tx.hostelAllocation.findFirst.mockResolvedValueOnce(null);
      mocks.tx.hostelBed.findFirst.mockResolvedValueOnce({
        id: recordId,
        branchId: mocks.scope.branchId,
        roomId,
        status,
      });
      await expect(
        allocateHostelBed({
          studentId: recordId,
          bedId: recordId,
          academicSessionId: "99999999-9999-4999-8999-999999999999",
          effectiveFrom: "2026-04-01",
          idempotencyKey: `alloc-${status}-1`,
        }),
      ).rejects.toThrow("unavailable or reserved");
      expect(mocks.tx.hostelAllocation.create).not.toHaveBeenCalled();
    }
  });
});
