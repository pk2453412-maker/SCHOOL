import { beforeEach, describe, expect, it, vi } from "vitest";
import { __resetPhase18Mocks, __setMockActor, __setMockTx, recordedAuditEvents } from "./db-mock";

const schoolId = "11111111-1111-4111-8111-111111111111";
const branchA = "22222222-2222-4111-8111-222222222222";
const branchB = "22222222-2222-4111-8111-333333333333";

vi.mock("@/server/authorization-context", () => ({
  getVerifiedSchoolActor: async () => ({
    userId: "44444444-4444-4111-8111-444444444444",
    schoolId,
    membershipId: "55555555-5555-4111-8111-555555555555",
  }),
}));

vi.mock("@/server/workspace/workspace.service", () => ({
  getSchoolWorkspaceContext: async () => ({
    userId: "44444444-4444-4111-8111-444444444444",
    schoolId,
    schoolName: "Sunrise Public School",
    schoolCode: "SPS01",
    branchId: branchA,
    branchScopeMode: "SINGLE_BRANCH",
    authorizedBranchIds: [branchA],
    academicSessionId: "33333333-3333-4111-8111-333333333333",
    membershipId: "55555555-5555-4111-8111-555555555555",
    roleIds: ["role-hr"],
    roleKeys: ["HR_MANAGER"],
    roleNames: ["HR Manager"],
    permissions: [],
    schoolWidePermissions: [],
    enabledFeatures: ["hr-management", "teacher-management"],
    timezone: "UTC",
    locale: "en",
    currency: "INR",
    schoolStatus: "ACTIVE",
    hasSchoolWideAccess: false,
    policyVersion: 1,
  }),
}));

import {
  defaultRoleTemplates,
  getPermissionDefinition,
} from "@arclivo/permissions";
import { evaluateAuthorization } from "../../packages/permissions/src/engine/policy-evaluator";
import {
  assignEmployeeReportingManager,
  createOrUpdateDepartment,
  deleteDepartment,
  exportEmployeesAuthorized,
} from "@/server/hrms/hrms-org.service";
import { getEmployeeFullProfile, registerEmployeeWizard } from "@/server/hrms/hrms-employee.service";
import { executeGlobalErpSearch, globalSearchProviderRegistry } from "@/server/search/search.service";

function sqlStr(strings: TemplateStringsArray | string): string {
  return Array.isArray(strings) ? strings.join(" ") : String(strings);
}

describe("Phase 18 Employees, Organizational Hierarchy & Tenant Security", () => {
  beforeEach(() => {
    __resetPhase18Mocks();
    __setMockActor({
      schoolId,
      hasSchoolWideAccess: true,
      authorizedBranchIds: [branchA, branchB],
      permissions: [
        "employees.view",
        "employees.create",
        "teachers.create",
        "hr.departments.manage",
        "hr.designations.manage",
        "hr.compensation.manage",
        "employees.export",
      ],
    });
  });

  it("blocks circular department hierarchies and deletion of referenced departments", async () => {
    const deptA = "aaaaaaaa-aaaa-4aaa-8aaa-111111111111";
    const deptB = "aaaaaaaa-aaaa-4aaa-8aaa-222222222222";

    __setMockTx({
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const s = sqlStr(strings);
        if (s.includes("current_setting")) return [{ school_id: schoolId }];
        if (s.includes('AS "emp_cnt"')) return [{ emp_cnt: 3, child_cnt: 0 }];
        if (s.includes('FROM "employee_categories"')) return [{ id: "c1" }];
        if (s.includes('FROM "hr_departments"') && s.includes('parent_department_id')) {
          return [
            { id: deptA, parent_department_id: null },
            { id: deptB, parent_department_id: deptA },
          ];
        }
        if (s.includes('FROM "hr_designations"')) return [{ id: "g1" }];
        return [];
      }),
      $executeRaw: vi.fn(async () => 1),
    });

    await expect(
      createOrUpdateDepartment({ code: "ACAD", name: "Academics", parentDepartmentId: deptB, isActive: true }, deptA),
    ).rejects.toMatchObject({ code: "CIRCULAR_HIERARCHY", status: 409 });

    await expect(deleteDepartment(deptA)).rejects.toMatchObject({
      code: "DEPARTMENT_REFERENCED",
      status: 409,
    });
  });

  it("blocks self-reporting and transitive circular reporting manager chains", async () => {
    const emp1 = "bbbbbbbb-bbbb-4bbb-8bbb-111111111111";
    const emp2 = "bbbbbbbb-bbbb-4bbb-8bbb-222222222222";
    const emp3 = "bbbbbbbb-bbbb-4bbb-8bbb-333333333333";

    __setMockTx({
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const s = sqlStr(strings);
        if (s.includes('FROM "employee_reporting_assignments"')) {
          return [
            { employee_id: emp2, manager_employee_id: emp1 },
            { employee_id: emp3, manager_employee_id: emp2 },
          ];
        }
        return [];
      }),
      $executeRaw: vi.fn(async () => 1),
    });

    await expect(
      assignEmployeeReportingManager(emp1, {
        managerEmployeeId: emp3,
        reportingRole: "REPORTING_MANAGER",
        effectiveFrom: "2027-01-01",
      }),
    ).rejects.toMatchObject({ code: "CIRCULAR_REPORTING", status: 409 });
  });

  it("enforces duplicate detection warning and teacher capacity limit during registration", async () => {
    __setMockTx({
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const s = sqlStr(strings);
        if (s.includes("current_setting")) return [{ school_id: schoolId }];
        if (s.includes('FROM "employee_categories"')) return [{ id: "cat-teach" }];
        if (s.includes('FROM "hr_departments"')) return [{ id: "d1" }];
        if (s.includes('FROM "hr_designations"')) return [{ id: "g1" }];
        if (s.includes('FROM "employees" e')) {
          return [
            {
              employee_id: "eeeeeeee-eeee-4eee-8eee-111111111111",
              employee_code: "TCH-2027-0001",
              display_name: "Meera Kulkarni",
              normalized_official_email: "meera@sps.edu",
              normalized_phone: "15550108001",
              date_of_birth: "1990-08-19",
              branch_name: "Main",
              status: "ACTIVE",
            },
          ];
        }
        if (s.includes('AS "total_cnt"')) return [{ total_cnt: 10, teacher_cnt: 5 }];
        if (s.includes('FROM "school_subscriptions"')) {
          return [{ configuration: { limits: { teachers: 5, staff: 20 } } }];
        }
        return [];
      }),
      $executeRaw: vi.fn(async () => 1),
    });

    // Triggers weighted duplicate warning first
    await expect(
      registerEmployeeWizard({
        categoryKey: "TEACHING",
        employmentType: "PERMANENT",
        joiningDate: "2027-01-10",
        branchId: branchA,
        firstName: "Meera",
        lastName: "Kulkarni",
        officialEmail: "meera@sps.edu",
        personalPhone: "+15550108001",
        dateOfBirth: "1990-08-19",
      }),
    ).rejects.toMatchObject({ code: "DUPLICATE_EMPLOYEE_WARNING", status: 409 });

    // Even when duplicate override confirmed, hits authoritative active teacher subscription quota (5/5)
    await expect(
      registerEmployeeWizard({
        categoryKey: "TEACHING",
        employmentType: "PERMANENT",
        joiningDate: "2027-01-10",
        branchId: branchA,
        firstName: "Meera",
        lastName: "Kulkarni",
        officialEmail: "meera@sps.edu",
        confirmDuplicateOverride: true,
      }),
    ).rejects.toMatchObject({ code: "TEACHER_CAPACITY_EXCEEDED", status: 409 });
  });

  it("blocks unauthorized cross-branch employee access, strips salary in profile & exports unless permitted, and keeps audit metadata clean", async () => {
    const branchBEmployeeId = "cccccccc-cccc-4ccc-8ccc-222222222222";
    const branchAEmployeeId = "cccccccc-cccc-4ccc-8ccc-111111111111";

    __setMockActor({
      hasSchoolWideAccess: false,
      authorizedBranchIds: [branchA],
      permissions: ["employees.view", "employees.export"], // NO hr.compensation.view, NO hr.bank_details.view
    });

    __setMockTx({
      $queryRaw: vi.fn(async (strings: TemplateStringsArray, ...args: unknown[]) => {
        const s = sqlStr(strings);
        if (s.includes("current_setting")) return [{ school_id: schoolId }];
        if (s.includes('FROM "employees" e') && args[0] === branchBEmployeeId) {
          return [
            {
              id: branchBEmployeeId,
              employee_code: "EMP-B-01",
              first_name: "Priya",
              middle_name: null,
              last_name: "Nair",
              display_name: "Priya Nair",
              category_key: "ADMIN",
              is_teacher: false,
              employment_type: "PERMANENT",
              joining_date: "2026-01-01",
              status: "ACTIVE",
              current_branch_id: branchB,
            },
          ];
        }
        if (s.includes('FROM "employees" e')) {
          return [
            {
              id: branchAEmployeeId,
              employee_code: "EMP-A-01",
              first_name: "Asha",
              middle_name: null,
              last_name: "Rao",
              display_name: "Asha Rao",
              category_key: "ADMIN",
              is_teacher: false,
              employment_type: "PERMANENT",
              joining_date: "2026-01-01",
              status: "ACTIVE",
              current_branch_id: branchA,
            },
          ];
        }
        return [];
      }),
      $queryRawUnsafe: vi.fn(async () => [
        {
          employee_code: "EMP-A-01",
          display_name: "Asha Rao",
          department_name: "Admin",
          designation_name: "Coordinator",
          branch_name: "Main",
          employment_type: "PERMANENT",
          joining_date: "2026-01-01",
          status: "ACTIVE",
          earnings_total_minor: "7500000",
          currency: "INR",
        },
      ]),
      $executeRaw: vi.fn(async () => 1),
    });

    await expect(getEmployeeFullProfile(branchBEmployeeId)).rejects.toMatchObject({
      code: "BRANCH_FORBIDDEN",
      status: 403,
    });

    const profile = await getEmployeeFullProfile(branchAEmployeeId);
    expect(profile.compensations).toBeNull();
    expect(profile.bankDetails).toBeNull();
    expect(profile.moduleStates.payroll.status).toBe("UNAVAILABLE");
    expect(profile.moduleStates.attendance.status).toBe("UNAVAILABLE");

    // Exporting with includeCompensation=true while lacking hr.compensation.view drops salary columns strictly server-side
    const exported = await exportEmployeesAuthorized({ format: "CSV", includeCompensation: true });
    const csvText = exported.buffer.toString("utf8");
    expect(csvText).toContain("EMP-A-01");
    expect(csvText).not.toContain("7500000");
    expect(recordedAuditEvents[0]!.action).toBe("HRMS_ROSTER_EXPORTED");

    expect(globalSearchProviderRegistry.find((p) => p.key === "employees")?.status).toBe("AVAILABLE");
    expect(globalSearchProviderRegistry.find((p) => p.key === "teachers")?.status).toBe("AVAILABLE");
    expect(typeof executeGlobalErpSearch).toBe("function");

    // Verify Phase 18 HRMS RBAC permissions are active while Phase 21 payroll remains strictly PLANNED
    expect(getPermissionDefinition("hr.bank_details.view")?.status).toBe("IMPLEMENTED");
    expect(getPermissionDefinition("hr.recruitment.approve")?.status).toBe("IMPLEMENTED");
    expect(getPermissionDefinition("payroll.view")?.status).toBe("PLANNED");
    expect(defaultRoleTemplates).toHaveLength(25);
    const hrTemplate = defaultRoleTemplates.find((r) => r.key === "HR_MANAGER");
    const principalTemplate = defaultRoleTemplates.find((r) => r.key === "PRINCIPAL");
    expect(hrTemplate?.permissions.some((p) => p.permissionKey === "hr.bank_details.manage")).toBe(true);
    expect(principalTemplate?.permissions.some((p) => p.permissionKey === "hr.bank_details.manage")).toBe(false);
    expect(
      evaluateAuthorization({
        permission: "payroll.view",
        permissionDefinition: getPermissionDefinition("payroll.view"),
        subject: {
          authenticated: true,
          accountActive: true,
          membershipActive: true,
          schoolActive: true,
          schoolId: "school-a",
          membershipId: "m-a",
          context: "SCHOOL",
          twoFactorVerified: true,
          twoFactorRequired: false,
          grants: [],
          denies: [],
        },
        policyVersion: 3,
        requestId: "req-1",
      }).reason,
    ).toBe("permission_not_implemented");
  });
});
