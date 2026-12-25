// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

const state = vi.hoisted(() => ({
  schoolId: "11111111-1111-4111-8111-111111111111",
  branchId: "aaaa1111-1111-4111-8111-111111111111",
  userId: "user-lab-1",
  membershipId: "mem-lab-1",
  permissions: new Set(["assets.view", "assets.create", "assets.assign", "assets.manage_work_orders"]),
  assets: new Map<string, Record<string, unknown>>(),
  assignments: new Map<string, Record<string, unknown>>(),
  workOrders: new Map<string, Record<string, unknown>>(),
  employees: new Map<string, Record<string, unknown>>(),
  audits: [] as Array<Record<string, unknown>>,
}));

function buildTx() {
  return {
    $queryRaw: vi.fn().mockResolvedValue([]),
    $executeRaw: vi.fn().mockResolvedValue(1),
    schoolAsset: {
      findFirst: vi.fn(async ({ where }: { where: { id?: string; schoolId?: string } }) => {
        const row = state.assets.get(String(where.id));
        if (!row || (where.schoolId && row.schoolId !== where.schoolId)) return null;
        return row;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const prev = state.assets.get(where.id)!;
        const next = { ...prev, ...data };
        state.assets.set(where.id, next);
        return next;
      }),
    },
    assetAssignment: {
      findUnique: vi.fn(async ({ where }: { where: { schoolId_idempotencyKey?: { idempotencyKey: string } } }) => {
        const key = where.schoolId_idempotencyKey?.idempotencyKey;
        return [...state.assignments.values()].find((a) => a.idempotencyKey === key) ?? null;
      }),
      findFirst: vi.fn(async ({ where }: { where: { id?: string } }) => state.assignments.get(String(where.id)) ?? null),
      count: vi.fn(async ({ where }: { where: { assetId?: string; status?: string } }) =>
        [...state.assignments.values()].filter((a) => a.assetId === where.assetId && a.status === where.status).length,
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const id = randomUUID();
        const row = { ...data, id, status: "ACTIVE" };
        state.assignments.set(id, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const next = { ...state.assignments.get(where.id)!, ...data };
        state.assignments.set(where.id, next);
        return next;
      }),
    },
    assetWorkOrder: {
      findUnique: vi.fn(async ({ where }: { where: { schoolId_idempotencyKey?: { idempotencyKey: string } } }) => {
        const key = where.schoolId_idempotencyKey?.idempotencyKey;
        return [...state.workOrders.values()].find((w) => w.idempotencyKey === key) ?? null;
      }),
      findFirst: vi.fn(async ({ where }: { where: { id?: string } }) => state.workOrders.get(String(where.id)) ?? null),
      count: vi.fn(async ({ where }: { where: { assetId?: string; id?: { not?: string }; status?: { in?: string[] } } }) =>
        [...state.workOrders.values()].filter(
          (w) =>
            w.assetId === where.assetId &&
            (!where.id?.not || w.id !== where.id.not) &&
            (!where.status?.in || where.status.in.includes(String(w.status))),
        ).length,
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const id = randomUUID();
        const row = { ...data, id, status: "OPEN" };
        state.workOrders.set(id, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const next = { ...state.workOrders.get(where.id)!, ...data };
        state.workOrders.set(where.id, next);
        return next;
      }),
    },
    employee: {
      findFirst: vi.fn(async ({ where }: { where: { id?: string } }) => state.employees.get(String(where.id)) ?? null),
    },
  };
}

vi.mock("server-only", () => ({}));
vi.mock("@arclivo/operations/assets", async () => await import("../../packages/operations/src/assets/index"));
vi.mock("@arclivo/database/audit", () => ({
  writeAuditEvent: vi.fn(async (_tx: unknown, _ctx: unknown, evt: Record<string, unknown>) => {
    state.audits.push(evt);
  }),
}));
vi.mock("../../packages/database/src/audit/audit-service", () => ({
  writeAuditEvent: vi.fn(async (_tx: unknown, _ctx: unknown, evt: Record<string, unknown>) => {
    state.audits.push(evt);
  }),
}));
vi.mock("@arclivo/database/numbering", () => ({ nextTenantNumber: vi.fn(async () => "WO-000001") }));
vi.mock("../../packages/database/src/numbering/number-series", () => ({ nextTenantNumber: vi.fn(async () => "WO-000001") }));
vi.mock("@/server/operations/operations-auth", () => {
  class OperationsServiceError extends Error {
    constructor(message: string, readonly status: number, readonly code: string) {
      super(message);
    }
  }
  return {
    OperationsServiceError,
    assertOperationsBranchAccess: vi.fn(async () => undefined),
    lockOperationsIdempotencyKey: vi.fn(async () => undefined),
    runOperationsTransaction: async (perm: string, op: (tx: unknown, scope: Record<string, unknown>) => Promise<unknown>) => {
      if (!state.permissions.has(perm)) {
        throw new OperationsServiceError(`Missing ${perm}`, 403, "FORBIDDEN");
      }
      return op(buildTx(), {
        schoolId: state.schoolId,
        branchId: state.branchId,
        actor: { userId: state.userId, membershipId: state.membershipId },
      });
    },
  };
});

import {
  assignSchoolAsset,
  createAssetWorkOrder,
  returnSchoolAsset,
  updateAssetWorkOrder,
} from "@/server/operations/assets.service";
import { validateTimetableVersion } from "../../packages/academics/src/timetable/conflicts";

describe("Phase 20 Lab Equipment Lifecycle & Lab Timetable Conflict Verification", () => {
  beforeEach(() => {
    state.assets.clear();
    state.assignments.clear();
    state.workOrders.clear();
    state.employees.clear();
    state.audits = [];
  });

  it("blocks assigning DAMAGED or UNDER_MAINTENANCE lab equipment until repair completes", async () => {
    const assetId = randomUUID();
    const empId = randomUUID();
    state.employees.set(empId, { id: empId, schoolId: state.schoolId, currentBranchId: state.branchId, status: "ACTIVE" });
    state.assets.set(assetId, {
      id: assetId,
      schoolId: state.schoolId,
      branchId: state.branchId,
      assetCode: "LAB-MIC-01",
      name: "Binocular Microscope",
      departmentName: "LABORATORY",
      status: "AVAILABLE",
      condition: "DAMAGED",
    });

    // 1. Damaged condition blocks assignment
    await expect(
      assignSchoolAsset({
        assetId,
        employeeId: empId,
        location: "Chemistry Lab",
        assignedAt: "2026-12-25",
        idempotencyKey: "asg-dmg-001",
      }),
    ).rejects.toMatchObject({ status: 409, code: "ASSET_UNAVAILABLE" });

    // 2. Restore condition to GOOD, then open maintenance work order -> sets UNDER_MAINTENANCE and blocks assign
    state.assets.set(assetId, { ...state.assets.get(assetId)!, condition: "GOOD" });
    const wo = await createAssetWorkOrder({
      assetId,
      title: "Objective lens recalibration",
      description: "40x lens out of focus during biology lab",
      idempotencyKey: "wo-lab-001",
    });
    expect(state.assets.get(assetId)?.status).toBe("UNDER_MAINTENANCE");

    await expect(
      assignSchoolAsset({
        assetId,
        employeeId: empId,
        location: "Biology Lab",
        assignedAt: "2026-12-25",
        idempotencyKey: "asg-wo-001",
      }),
    ).rejects.toMatchObject({ status: 409, code: "ASSET_UNAVAILABLE" });

    // 3. Complete work order -> asset returns AVAILABLE -> assign & return succeed once
    await updateAssetWorkOrder(wo.id, { status: "COMPLETED", completionNotes: "Lens recalibrated" });
    expect(state.assets.get(assetId)?.status).toBe("AVAILABLE");

    const assignment = await assignSchoolAsset({
      assetId,
      employeeId: empId,
      location: "Biology Lab",
      assignedAt: "2026-12-25",
      idempotencyKey: "asg-ok-001",
    });
    expect(state.assets.get(assetId)?.status).toBe("ASSIGNED");

    await returnSchoolAsset(assignment.id);
    expect(state.assets.get(assetId)?.status).toBe("AVAILABLE");
  });

  it("detects INVALID_ROOM_TYPE and ROOM_OVERLAP for specialized Science Lab sessions", () => {
    const slots = [
      {
        periodSlotId: "slot-1",
        periodTemplateId: "tpl-1",
        shiftId: "shift-1",
        branchId: state.branchId,
        weekday: 1,
        periodOrder: 1,
        code: "P1",
        label: "Period 1",
        startTime: "08:00",
        endTime: "08:45",
        startMinute: 480,
        endMinute: 525,
        slotType: "TEACHING" as const,
        isSchedulableTeaching: true,
      },
    ];
    const rooms = [
      { id: "room-std", branchId: state.branchId, code: "R-101", name: "Room 101", capacity: 40, roomType: "STANDARD_CLASSROOM" as const, isShared: true, isActive: true },
      { id: "room-lab", branchId: state.branchId, code: "SCI-1", name: "Science Lab 1", capacity: 35, roomType: "SCIENCE_LAB" as const, isShared: true, isActive: true },
    ];
    const teachers = [
      {
        employeeId: "t-1",
        displayName: "Dr. Meera Nair",
        qualifiedSubjectIds: ["sub-chem"],
        eligibleGradeIds: ["g-10"],
        contractualMaxWeeklyPeriods: 30,
        preferredMaxWeeklyPeriods: 24,
        maxDailyPeriods: 6,
        maxConsecutivePeriods: 3,
        minBranchTravelMinutes: 30,
        isActive: true,
      },
      {
        employeeId: "t-2",
        displayName: "Mr. Arvind Rao",
        qualifiedSubjectIds: ["sub-chem"],
        eligibleGradeIds: ["g-10"],
        contractualMaxWeeklyPeriods: 30,
        preferredMaxWeeklyPeriods: 24,
        maxDailyPeriods: 6,
        maxConsecutivePeriods: 3,
        minBranchTravelMinutes: 30,
        isActive: true,
      },
    ];

    // Mismatch: SCIENCE_LAB subject placed in STANDARD_CLASSROOM
    const badRoomReport = validateTimetableVersion({
      entries: [
        {
          id: "e-1",
          branchId: state.branchId,
          shiftId: "shift-1",
          periodTemplateId: "tpl-1",
          periodSlotId: "slot-1",
          weekday: 1,
          startTime: "08:00",
          endTime: "08:45",
          startMinute: 480,
          endMinute: 525,
          academicClassId: "c-10",
          sectionId: "sec-10a",
          subjectId: "sub-chem",
          primaryTeacherEmployeeId: "t-1",
          coTeacherEmployeeIds: [],
          classroomId: "room-std",
          roomPolicy: "SHARED_POOL",
          activityType: "LAB_PRACTICAL",
          effectiveFrom: "2026-04-01",
          effectiveTo: "2027-03-31",
          isLocked: false,
          requiredRoomType: "SCIENCE_LAB",
          studentCount: 30,
        },
      ],
      slots,
      rooms,
      teachers,
      availabilities: [],
      requirements: [],
      enforceCompleteness: false,
    });
    expect(badRoomReport.conflicts.some((c) => c.category === "INVALID_ROOM_TYPE" && c.severity === "HARD")).toBe(true);

    // Double-booked Science Lab room
    const doubleBookReport = validateTimetableVersion({
      entries: [
        {
          id: "e-1",
          branchId: state.branchId,
          shiftId: "shift-1",
          periodTemplateId: "tpl-1",
          periodSlotId: "slot-1",
          weekday: 1,
          startTime: "08:00",
          endTime: "08:45",
          startMinute: 480,
          endMinute: 525,
          academicClassId: "c-10",
          sectionId: "sec-10a",
          subjectId: "sub-chem",
          primaryTeacherEmployeeId: "t-1",
          coTeacherEmployeeIds: [],
          classroomId: "room-lab",
          roomPolicy: "SHARED_POOL",
          activityType: "LAB_PRACTICAL",
          effectiveFrom: "2026-04-01",
          effectiveTo: "2027-03-31",
          isLocked: false,
          requiredRoomType: "SCIENCE_LAB",
          studentCount: 30,
        },
        {
          id: "e-2",
          branchId: state.branchId,
          shiftId: "shift-1",
          periodTemplateId: "tpl-1",
          periodSlotId: "slot-1",
          weekday: 1,
          startTime: "08:00",
          endTime: "08:45",
          startMinute: 480,
          endMinute: 525,
          academicClassId: "c-10",
          sectionId: "sec-10b",
          subjectId: "sub-chem",
          primaryTeacherEmployeeId: "t-2",
          coTeacherEmployeeIds: [],
          classroomId: "room-lab",
          roomPolicy: "SHARED_POOL",
          activityType: "LAB_PRACTICAL",
          effectiveFrom: "2026-04-01",
          effectiveTo: "2027-03-31",
          isLocked: false,
          requiredRoomType: "SCIENCE_LAB",
          studentCount: 30,
        },
      ],
      slots,
      rooms,
      teachers,
      availabilities: [],
      requirements: [],
      enforceCompleteness: false,
    });
    expect(doubleBookReport.conflicts.some((c) => c.category === "ROOM_OVERLAP" && c.severity === "HARD")).toBe(true);
  });
});
