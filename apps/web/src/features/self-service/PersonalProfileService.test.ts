import { beforeEach, describe, expect, it, vi } from "vitest";

const { state } = vi.hoisted(() => ({
  state: {
    actor: { userId: "user-1", schoolId: "school-1", membershipId: "membership-1" },
    workspace: {
      status: "READY",
      context: { academicSessionId: "session-1" },
      branding: { schoolName: "Arclivo Academy" },
    },
    withTenantTransaction: vi.fn(),
    tx: {
      studentAccountLink: { findFirst: vi.fn() },
      student: { findFirst: vi.fn() },
      employeeAccountLink: { findFirst: vi.fn() },
      employee: { findFirst: vi.fn() },
    },
  },
}));

vi.mock("@arclivo/database/client", () => ({ getPrismaClient: () => ({}) }));
vi.mock("@arclivo/database/tenant", () => ({
  withTenantTransaction: state.withTenantTransaction,
}));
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
  getOwnEmployeeProfile,
  getOwnStudentProfile,
} from "../../server/workspace/personal-profile.service";

describe("personal profile identity scoping", () => {
  beforeEach(() => {
    state.withTenantTransaction.mockReset();
    for (const model of Object.values(state.tx)) {
      for (const method of Object.values(model)) {
        if (typeof method === "function" && "mockReset" in method) method.mockReset();
      }
    }
    state.withTenantTransaction.mockImplementation(
      async (_client: unknown, _context: unknown, callback: (tx: typeof state.tx) => unknown) =>
        callback(state.tx),
    );
  });

  it("resolves only the linked student's active enrollment for the current academic session", async () => {
    state.tx.studentAccountLink.findFirst.mockResolvedValue({ studentId: "student-1" });
    state.tx.student.findFirst.mockResolvedValue({
      preferredDisplayName: "Asha Rao",
      admissionNumber: "A-01",
      status: "ACTIVE",
      admissionDate: new Date("2024-06-01T00:00:00.000Z"),
      currentBranch: { name: "North" },
      enrollments: [
        {
          className: "Grade 8",
          sectionName: "A",
          rollNumber: "08",
          status: "ACTIVE",
          branch: { name: "North" },
          academicSession: { id: "session-1", code: "2026-27", name: "2026–27" },
        },
      ],
    });

    const result = await getOwnStudentProfile();

    expect(state.tx.student.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "student-1", schoolId: "school-1", archivedAt: null },
        select: expect.objectContaining({
          preferredDisplayName: true,
          admissionNumber: true,
          enrollments: expect.objectContaining({
            where: { status: "ACTIVE", academicSessionId: "session-1" },
          }),
        }),
      }),
    );
    expect(result).toMatchObject({
      name: "Asha Rao",
      admissionNumber: "A-01",
      className: "Grade 8",
      academicSession: { id: "session-1" },
    });
    expect(result).not.toHaveProperty("dateOfBirth");
    expect(result).not.toHaveProperty("medicalAlertSummary");
  });

  it("returns the linked employee's employment fields and active ID card", async () => {
    state.tx.employeeAccountLink.findFirst.mockResolvedValue({ employeeId: "employee-1" });
    state.tx.employee.findFirst.mockResolvedValue({
      displayName: "Ravi Shah",
      employeeCode: "EMP-07",
      officialEmail: "ravi@example.invalid",
      personalPhone: "0000000000",
      employmentType: "PERMANENT",
      joiningDate: new Date("2021-08-01T00:00:00.000Z"),
      status: "ACTIVE",
      currentBranch: { name: "North" },
      currentDepartment: { name: "Library" },
      currentDesignation: { name: "Librarian" },
      identityCards: [{ cardNumber: "ECARD-001", qrReferenceCode: "EVTESTCARD001", expiresAt: null }],
    });

    const result = await getOwnEmployeeProfile();

    expect(state.tx.employee.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "employee-1", schoolId: "school-1", status: "ACTIVE" },
        select: expect.not.objectContaining({ salary: true, bankDetails: true }),
      }),
    );
    expect(result).toMatchObject({
      name: "Ravi Shah",
      employeeCode: "EMP-07",
      departmentName: "Library",
      designationName: "Librarian",
      idCard: { cardNumber: "ECARD-001", qrReferenceCode: "EVTESTCARD001", expiresAt: null },
    });
    expect(result).not.toHaveProperty("salary");
    expect(result).not.toHaveProperty("bankDetails");
  });
});
