// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

const mockCtx = vi.hoisted(() => ({
  schoolId: "11111111-1111-4111-8111-111111111111",
  branchId: "aaaa1111-1111-4111-8111-111111111111",
  actorId: "user-1",
  membershipId: "mem-1",
  permissions: new Set<string>(),
  studentProfileRow: {
    blood_group: "O+",
    nationality: "Indian",
    mother_tongue: "Hindi",
    medical_alert_summary: "Asthma inhaler required",
    allergies_summary: "Peanuts",
    dietary_notes: "No nuts",
    notes: "Confidential counselor note",
  },
  employeeProfileRow: {
    blood_group: "AB+",
    nationality: "Indian",
    languages_spoken: ["English", "Hindi"],
    notes: "Private medical leave history",
  },
  employeeEmergencyRows: [
    { id: "ec-emp-1", contact_name: "Priya Rao", relationship: "Spouse", phone: "+910000000009", priority: 1 },
  ],
  executedSql: [] as string[],
  openHostelRecordsCaptured: [] as Array<{ kind: string; confidential: boolean }>,
  hostelOpenRecords: [
    { id: "hr-med-1", kind: "MEDICAL", status: "SUBMITTED", priority: "HIGH", confidential: true, assignedUserId: null },
    { id: "hr-wel-1", kind: "WELFARE", status: "SUBMITTED", priority: "NORMAL", confidential: true, assignedUserId: null },
    { id: "hr-mnt-1", kind: "MAINTENANCE", status: "SUBMITTED", priority: "HIGH", confidential: false, assignedUserId: null },
  ],
}));

vi.mock("server-only", () => ({}));
vi.mock("@arclivo/students", async () => await import("../../packages/students/src/index"));
vi.mock("../../packages/database/src/audit/audit-service", () => ({ writeAuditEvent: vi.fn() }));
vi.mock("@arclivo/database/audit", () => ({ writeAuditEvent: vi.fn() }));
vi.mock("@arclivo/database/client", () => ({
  getPrismaClient: () => ({}),
  HostelBedStatus: {},
  HostelOperationalStatus: {},
}));
vi.mock("../../packages/database/src/client", () => ({
  getPrismaClient: () => ({}),
  HostelBedStatus: {},
  HostelOperationalStatus: {},
}));
vi.mock("@/server/students/student-auth", () => {
  class StudentServiceError extends Error {
    constructor(message: string, readonly status: number, readonly code: string) {
      super(message);
    }
  }
  return {
    StudentServiceError,
    assertBranchAuthorized: vi.fn(),
    getAllowedBranchFilterList: () => [mockCtx.branchId],
    invalidateStudentWorkspaceCaches: vi.fn(),
    runStudentTransaction: async (perm: string, op: (tx: unknown, scope: Record<string, unknown>) => Promise<unknown>) => {
      if (!mockCtx.permissions.has(perm)) {
        throw new StudentServiceError(`Missing ${perm}`, 403, "FORBIDDEN");
      }
      const studentRow = {
        id: "11111111-1111-4111-8111-999999999991",
        school_id: mockCtx.schoolId,
        admission_number: "ADM-500",
        first_name: "Diya",
        middle_name: null,
        last_name: "Patel",
        preferred_display_name: "Diya Patel",
        date_of_birth: "2012-03-14",
        gender: "FEMALE",
        photo_asset_id: null,
        admission_date: "2023-04-01",
        status: "ACTIVE",
        current_branch_id: mockCtx.branchId,
        branch_name: "Main",
        branch_code: "MAIN",
        legacy_identifier: null,
        archived_at: null,
      };
      const tx = {
        $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
          const sql = strings.join("?");
          mockCtx.executedSql.push(sql);
          if (sql.includes(`FROM "students"`)) return [studentRow];
          if (sql.includes(`FROM "student_profiles"`)) return [mockCtx.studentProfileRow];
          return [];
        }),
        $executeRaw: vi.fn(async (strings: TemplateStringsArray) => {
          mockCtx.executedSql.push(strings.join("?"));
          return 1;
        }),
      };
      return op(tx, {
        schoolId: mockCtx.schoolId,
        actorId: mockCtx.actorId,
        actorMembershipId: mockCtx.membershipId,
        permissions: mockCtx.permissions,
        hasSchoolWideAccess: true,
        authorizedBranchIds: [mockCtx.branchId],
      });
    },
  };
});

vi.mock("@/server/hrms/hrms-auth", () => {
  class HrmsServiceError extends Error {
    constructor(message: string, readonly status: number, readonly code: string) {
      super(message);
    }
  }
  return {
    HrmsServiceError,
    assertEmployeeBranchAuthorized: vi.fn(),
    getAllowedHrmsBranchFilterList: () => [mockCtx.branchId],
    invalidateHrmsWorkspaceCaches: vi.fn(),
    recordHrmsAudit: vi.fn(),
    runHrmsTransaction: async (perm: string, op: (tx: unknown, scope: Record<string, unknown>) => Promise<unknown>) => {
      if (!mockCtx.permissions.has(perm)) {
        throw new HrmsServiceError(`Missing ${perm}`, 403, "FORBIDDEN");
      }
      const empRow = {
        id: "22222222-2222-4222-8222-999999999992",
        school_id: mockCtx.schoolId,
        employee_code: "EMP-100",
        display_name: "Nisha Verma",
        status: "ACTIVE",
        is_teacher: false,
        current_branch_id: mockCtx.branchId,
      };
      const tx = {
        $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
          const sql = strings.join("?");
          if (sql.includes(`FROM "employees"`)) return [empRow];
          if (sql.includes(`FROM "employee_profiles"`)) return [mockCtx.employeeProfileRow];
          if (sql.includes(`FROM "employee_emergency_contacts"`)) return mockCtx.employeeEmergencyRows;
          return [];
        }),
      };
      return op(tx, {
        schoolId: mockCtx.schoolId,
        actorId: mockCtx.actorId,
        actorMembershipId: mockCtx.membershipId,
        permissions: mockCtx.permissions,
        hasSchoolWideAccess: true,
        authorizedBranchIds: [mockCtx.branchId],
      });
    },
  };
});

vi.mock("@/server/operations/hostel-access", () => ({
  hostelAccess: async () => ({
    hostels: [{ id: "33333333-3333-4333-8333-111111111111", name: "Girls Hostel", branchId: mockCtx.branchId }],
    rooms: [{ id: "33333333-3333-4333-8333-222222222222", hostelId: "33333333-3333-4333-8333-111111111111", approvedOccupancy: 2, status: "ACTIVE" }],
    restricted: false,
    assignments: [],
    summary: {
      grants: [...mockCtx.permissions].map((permissionKey) => ({
        permissionKey,
        schoolId: mockCtx.schoolId,
        branchId: null,
        scopes: ["SCHOOL"],
      })),
    },
  }),
  assertHostelAccess: vi.fn(),
  hostelPermissionApplies: (summary: { grants: Array<{ permissionKey: string }> }, _s: string, _b: string | null, key: string) =>
    summary.grants.some((g) => g.permissionKey === key),
}));

vi.mock("@/server/operations/operations-auth", () => {
  class OperationsServiceError extends Error {
    constructor(message: string, readonly status: number, readonly code: string) {
      super(message);
    }
  }
  const emptyList = vi.fn().mockResolvedValue([]);
  const makeModel = () => ({ findMany: emptyList, findFirst: vi.fn().mockResolvedValue(null), findUnique: vi.fn().mockResolvedValue(null), count: vi.fn().mockResolvedValue(0) });
  return {
    OperationsServiceError,
    lockOperationsIdempotencyKey: vi.fn(),
    runOperationsTransaction: async (_perm: string, op: (tx: unknown, scope: Record<string, unknown>) => Promise<unknown>) => {
      const tx = {
        hostelAllocation: makeModel(),
        student: makeModel(),
        studentEnrollment: makeModel(),
        hostelBed: makeModel(),
        hostelBuilding: makeModel(),
        hostelFloor: makeModel(),
        hostelLeaveRequest: makeModel(),
        hostelGatePass: makeModel(),
        hostelSessionObservation: makeModel(),
        hostelStaffAssignment: makeModel(),
        studentGuardianRelationship: makeModel(),
        hostelWorkspaceEvent: makeModel(),
        employeeAccountLink: makeModel(),
        school: makeModel(),
        branch: makeModel(),
        academicSession: makeModel(),
        schoolNotification: makeModel(),
        hostelWorkspaceRecord: {
          findMany: vi.fn(async ({ where }: { where?: Record<string, unknown> } = {}) => {
            const excludedKinds = ((where?.kind as { notIn?: string[] } | undefined)?.notIn ?? []);
            const filtered = mockCtx.hostelOpenRecords.filter((r) => {
              if (excludedKinds.includes(r.kind)) return false;
              if (Array.isArray(where?.OR) && r.confidential && r.kind !== "COMPLAINT") return false;
              return true;
            });
            mockCtx.openHostelRecordsCaptured = filtered.map((r) => ({ kind: r.kind, confidential: r.confidential }));
            return filtered;
          }),
          count: vi.fn().mockResolvedValue(0),
        },
      };
      return op(tx, {
        schoolId: mockCtx.schoolId,
        branchId: mockCtx.branchId,
        actor: { userId: mockCtx.actorId, membershipId: mockCtx.membershipId },
      });
    },
  };
});

import { getStudentProfile, updateStudentMasterRecord } from "@/server/students/student-core.service";
import { getEmployeeFullProfile } from "@/server/hrms/hrms-employee.service";
import { getHostelWorkspace } from "@/server/operations/hostel-workspace.service";

describe("Phase 19 Health, Allergy & Confidential Medical RBAC Enforcement", () => {
  beforeEach(() => {
    mockCtx.permissions.clear();
    mockCtx.executedSql = [];
    mockCtx.openHostelRecordsCaptured = [];
  });

  it("withholds student blood_group, medical alerts, allergies, and dietary_notes without students.view_sensitive", async () => {
    mockCtx.permissions = new Set(["students.view", "students.update"]);
    const studentId = "11111111-1111-4111-8111-999999999991";

    const restricted = await getStudentProfile(studentId);
    expect(restricted.profile?.blood_group).toBeNull();
    expect(restricted.profile?.medical_alert_summary).toBeNull();
    expect(restricted.profile?.allergies_summary).toBeNull();
    expect(restricted.profile?.dietary_notes).toBeNull();
    expect(restricted.profile?.notes).toBeNull();

    // Updating medicalAlertSummary without students.view_sensitive is blocked
    await expect(
      updateStudentMasterRecord(studentId, { medicalAlertSummary: "Tampered note" }),
    ).rejects.toMatchObject({ status: 403, code: "SENSITIVE_HEALTH_UPDATE_FORBIDDEN" });

    // Granting students.view_sensitive exposes health fields and allows updates
    mockCtx.permissions.add("students.view_sensitive");
    const authorized = await getStudentProfile(studentId);
    expect(authorized.profile?.blood_group).toBe("O+");
    expect(authorized.profile?.medical_alert_summary).toBe("Asthma inhaler required");
    expect(authorized.profile?.allergies_summary).toBe("Peanuts");
    expect(authorized.profile?.dietary_notes).toBe("No nuts");

    const updated = await updateStudentMasterRecord(studentId, {
      medicalAlertSummary: "Asthma inhaler + Nebulizer note",
      allergiesSummary: "Peanuts, kiwi",
    });
    expect(updated.studentId).toBe(studentId);
  });

  it("withholds employee blood_group, notes, and emergencyContacts without employees.view_sensitive", async () => {
    mockCtx.permissions = new Set(["employees.view"]);
    const empId = randomUUID();

    const restricted = await getEmployeeFullProfile(empId);
    expect(restricted.profile?.blood_group).toBeNull();
    expect(restricted.profile?.notes).toBeNull();
    expect(restricted.emergencyContacts).toEqual([]);

    mockCtx.permissions.add("employees.view_sensitive");
    const authorized = await getEmployeeFullProfile(empId);
    expect(authorized.profile?.blood_group).toBe("AB+");
    expect(authorized.profile?.notes).toBe("Private medical leave history");
    expect(authorized.emergencyContacts).toHaveLength(1);
  });

  it("does not leak confidential MEDICAL or WELFARE counts/alerts to hostel viewers lacking hostel.manage_sensitive", async () => {
    mockCtx.permissions = new Set(["hostel.view", "hostel.manage_operations"]);
    const restricted = await getHostelWorkspace({});
    expect(restricted.importantAlerts.some((a) => a.code === "PENDING_WELFARE")).toBe(false);

    mockCtx.permissions.add("hostel.manage_sensitive");
    const authorized = await getHostelWorkspace({});
    expect(authorized.importantAlerts.some((a) => a.code === "PENDING_WELFARE")).toBe(true);
  });
});
