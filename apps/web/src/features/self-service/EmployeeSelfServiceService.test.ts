import { beforeEach, describe, expect, it, vi } from "vitest";

const { state } = vi.hoisted(() => ({
  state: {
    actor: {
      userId: "user-1",
      schoolId: "school-1",
      membershipId: "membership-1",
    },
    workspace: {
      status: "READY",
      context: {
        hasSchoolWideAccess: false,
        branchScopeMode: "SINGLE_BRANCH",
        branchId: "branch-1",
        authorizedBranchIds: ["branch-1", "branch-2"],
      },
    },
    withTenantTransaction: vi.fn(),
    audit: vi.fn(),
    tx: {
      employeeAccountLink: { findFirst: vi.fn() },
      employee: { findFirst: vi.fn() },
      automationTask: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findFirstOrThrow: vi.fn(),
        updateMany: vi.fn(),
      },
      assetAssignment: { findMany: vi.fn() },
      schoolAsset: { findMany: vi.fn() },
    },
  },
}));

vi.mock("@arclivo/database/client", () => ({ getPrismaClient: () => ({}) }));
vi.mock("@arclivo/database/tenant", () => ({
  withTenantTransaction: state.withTenantTransaction,
}));
vi.mock("@arclivo/database/audit", () => ({ writeAuditEvent: state.audit }));
vi.mock("@/server/authorization-context", () => ({
  getVerifiedSchoolActor: () => state.actor,
}));
vi.mock("@/server/workspace/workspace.service", () => ({
  resolveSchoolWorkspaceContext: () => state.workspace,
  WorkspaceError: class WorkspaceError extends Error {
    constructor(
      message: string,
      readonly status: number,
      readonly code: string,
    ) {
      super(message);
    }
  },
}));

import {
  listOwnEmployeeAssets,
  listOwnEmployeeTasks,
  updateOwnEmployeeTask,
} from "../../server/workspace/employee-self-service.service";

describe("employee self-service data authorization", () => {
  beforeEach(() => {
    state.withTenantTransaction.mockReset();
    state.audit.mockReset();
    for (const model of Object.values(state.tx)) {
      for (const method of Object.values(model)) {
        if (typeof method === "function" && "mockReset" in method) method.mockReset();
      }
    }
    state.withTenantTransaction.mockImplementation(
      async (_client: unknown, _context: unknown, callback: (tx: typeof state.tx) => unknown) =>
        callback(state.tx),
    );
    state.tx.employeeAccountLink.findFirst.mockResolvedValue({ employeeId: "employee-1" });
    state.tx.employee.findFirst.mockResolvedValue({ id: "employee-1" });
  });

  it("binds employee task reads to the active linked employee and current branch", async () => {
    state.tx.automationTask.findMany.mockResolvedValue([]);
    await listOwnEmployeeTasks();

    expect(state.tx.employeeAccountLink.findFirst).toHaveBeenCalledWith({
      where: {
        schoolId: "school-1",
        userId: "user-1",
        membershipId: "membership-1",
        status: "ACTIVE",
      },
      select: { employeeId: true },
    });
    expect(state.tx.automationTask.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          schoolId: "school-1",
          assignedEmployeeId: "employee-1",
          OR: [{ branchId: null }, { branchId: { in: ["branch-1"] } }],
        },
      }),
    );
    expect(state.withTenantTransaction).toHaveBeenCalledWith(
      {},
      { schoolId: "school-1", actorId: "user-1", actorMembershipId: "membership-1" },
      expect.any(Function),
    );
  });

  it("does not allow updating a task assigned to another employee", async () => {
    state.tx.automationTask.findFirst.mockResolvedValue(null);

    await expect(
      updateOwnEmployeeTask("11111111-1111-4111-8111-111111111111", { status: "COMPLETED" }),
    ).rejects.toMatchObject({ status: 404, code: "TASK_NOT_FOUND" });
    expect(state.tx.automationTask.updateMany).not.toHaveBeenCalled();
    expect(state.audit).not.toHaveBeenCalled();
  });

  it("does not allow a task update outside the active branch context", async () => {
    state.tx.automationTask.findFirst.mockResolvedValue({
      id: "11111111-1111-4111-8111-111111111111",
      schoolId: "school-1",
      branchId: "branch-2",
      assignedEmployeeId: "employee-1",
      status: "OPEN",
      completedAt: null,
    });

    await expect(
      updateOwnEmployeeTask("11111111-1111-4111-8111-111111111111", { status: "IN_PROGRESS" }),
    ).rejects.toMatchObject({ status: 404, code: "TASK_NOT_FOUND" });
    expect(state.tx.automationTask.updateMany).not.toHaveBeenCalled();
    expect(state.audit).not.toHaveBeenCalled();
  });

  it("audits a conditional completion of an assigned task", async () => {
    state.tx.automationTask.findFirst.mockResolvedValue({
      id: "11111111-1111-4111-8111-111111111111",
      schoolId: "school-1",
      branchId: "branch-1",
      assignedEmployeeId: "employee-1",
      status: "IN_PROGRESS",
      completedAt: null,
    });
    state.tx.automationTask.updateMany.mockResolvedValue({ count: 1 });
    state.tx.automationTask.findFirstOrThrow.mockResolvedValue({
      id: "11111111-1111-4111-8111-111111111111",
      status: "COMPLETED",
      completedAt: new Date("2026-12-13T12:00:00.000Z"),
    });
    state.audit.mockResolvedValue(undefined);

    await updateOwnEmployeeTask("11111111-1111-4111-8111-111111111111", {
      status: "COMPLETED",
    });

    expect(state.tx.automationTask.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: "school-1",
          assignedEmployeeId: "employee-1",
          status: "IN_PROGRESS",
        }),
        data: expect.objectContaining({ status: "COMPLETED" }),
      }),
    );
    expect(state.audit).toHaveBeenCalledWith(
      state.tx,
      { schoolId: "school-1", actorId: "user-1", actorMembershipId: "membership-1" },
      expect.objectContaining({ action: "EMPLOYEE_TASK_COMPLETED" }),
    );
  });

  it("lists only asset assignments for the linked employee", async () => {
    state.tx.assetAssignment.findMany.mockResolvedValue([
      {
        id: "assignment-1",
        assetId: "asset-1",
        assignedAt: new Date("2026-12-01T00:00:00.000Z"),
        returnedAt: null,
        status: "ACTIVE",
        location: "Office",
      },
    ]);
    state.tx.schoolAsset.findMany.mockResolvedValue([
      {
        id: "asset-1",
        assetCode: "LAP-01",
        name: "Laptop",
        serialNumber: null,
        condition: "GOOD",
      },
    ]);

    const result = await listOwnEmployeeAssets();

    expect(state.tx.assetAssignment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ schoolId: "school-1", employeeId: "employee-1" }),
      }),
    );
    expect(result.assignments[0]?.asset).not.toHaveProperty("acquisitionCostMinor");
    expect(result.assignments).toHaveLength(1);
  });
});
