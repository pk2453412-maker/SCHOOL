import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authorize: vi.fn(),
  getActor: vi.fn(),
  getAuthorizationSummary: vi.fn(),
  getPrismaClient: vi.fn(),
  withTenantTransaction: vi.fn(),
  resolveWorkspace: vi.fn(),
  employeeLink: vi.fn(),
  branchMemberships: vi.fn(),
  teacherAssignments: vi.fn(),
  classAssignments: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/authorization-context", () => ({
  getVerifiedSchoolActor: mocks.getActor,
}));
vi.mock("@/server/workspace/workspace.service", () => ({
  resolveSchoolWorkspaceContext: mocks.resolveWorkspace,
}));
vi.mock("@arclivo/database/client", () => ({
  getPrismaClient: mocks.getPrismaClient,
}));
vi.mock("@arclivo/database/tenant", () => ({
  withTenantTransaction: mocks.withTenantTransaction,
}));
vi.mock("@arclivo/permissions/server", () => ({
  authorizeSchoolPermissionInTransaction: mocks.authorize,
  getEffectiveSchoolAuthorizationSummaryInTransaction: mocks.getAuthorizationSummary,
}));

import { runLmsTransaction } from "./lms-auth";

describe("forced teacher LMS access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getActor.mockResolvedValue({
      userId: "user-1",
      schoolId: "school-1",
      membershipId: "membership-1",
    });
    mocks.resolveWorkspace.mockResolvedValue({
      status: "READY",
      context: {
        schoolId: "school-1",
        schoolStatus: "ACTIVE",
        branchId: "branch-1",
        branchScopeMode: "SINGLE_BRANCH",
        academicSessionId: "session-1",
        timezone: "Asia/Kolkata",
      },
    });
    mocks.getPrismaClient.mockReturnValue({});
    mocks.authorize.mockResolvedValue({ allowed: true });
    mocks.getAuthorizationSummary.mockResolvedValue({
      grants: [
        {
          permissionKey: "school.lms.lesson_plans.manage",
          scopes: ["SCHOOL"],
          branchId: null,
        },
      ],
      scopedGrants: [],
      roleKeys: ["SCHOOL_ADMIN", "TEACHER"],
    });
    mocks.employeeLink.mockResolvedValue({ employeeId: "employee-1" });
    mocks.branchMemberships.mockResolvedValue([]);
    mocks.teacherAssignments.mockResolvedValue([{ branchId: "branch-1" }]);
    mocks.classAssignments.mockResolvedValue([{ branchId: "branch-2" }]);
    mocks.withTenantTransaction.mockImplementation(
      async (_client: unknown, _tenant: unknown, callback: (tx: unknown) => unknown) =>
        callback({
          employeeAccountLink: { findFirst: mocks.employeeLink },
          branchMembership: { findMany: mocks.branchMemberships },
          teacherAcademicAssignment: { findMany: mocks.teacherAssignments },
          classTeacherAssignment: { findMany: mocks.classAssignments },
        }),
    );
  });

  it("masks school-wide access for dual-role accounts and derives teacher branches", async () => {
    const scope = await runLmsTransaction(
      "school.lms.lesson_plans.manage",
      async (_tx, transactionScope) => transactionScope,
      { allowTeacherAssignedScope: true, forceTeacherAssignedScope: true },
    );

    expect(scope.accessMode).toBe("TEACHER_ASSIGNED");
    expect(scope.employeeId).toBe("employee-1");
    expect(scope.hasSchoolWideAccess).toBe(false);
    expect(scope.authorizedBranchIds).toEqual(["branch-1", "branch-2"]);
  });

  it("denies forced teacher access without an active employee identity link", async () => {
    mocks.employeeLink.mockResolvedValue(null);

    await expect(
      runLmsTransaction("school.lms.lesson_plans.manage", async () => "unreachable", {
        allowTeacherAssignedScope: true,
        forceTeacherAssignedScope: true,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
  });
});
