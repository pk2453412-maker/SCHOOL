import { beforeEach, describe, expect, it, vi } from "vitest";
import { __resetPhase17Mocks, __setMockActor, __setMockTx, writeAuditEvent } from "./db-mock";

const schoolAId = "11111111-1111-4111-8111-111111111111";
const branchA = "22222222-2222-4111-8111-222222222222";
const branchB = "22222222-2222-4111-8111-333333333333";

vi.mock("@/server/authorization-context", () => ({
  getVerifiedSchoolActor: async () => ({
    userId: "44444444-4444-4111-8111-444444444444",
    schoolId: schoolAId,
    membershipId: "55555555-5555-4111-8111-555555555555",
  }),
}));

vi.mock("@/server/workspace/workspace.service", () => ({
  getSchoolWorkspaceContext: async () => ({
    userId: "44444444-4444-4111-8111-444444444444",
    schoolId: schoolAId,
    branchId: branchA,
    branchScopeMode: "SINGLE_BRANCH",
    authorizedBranchIds: [branchA],
    academicSessionId: "33333333-3333-4111-8111-333333333333",
    membershipId: "55555555-5555-4111-8111-555555555555",
    roleIds: ["role-branch"],
    roleKeys: ["BRANCH_ADMIN"],
    roleNames: ["Branch Admin"],
    permissions: [],
    schoolWidePermissions: [],
    enabledFeatures: ["student-management", "admissions"],
    timezone: "UTC",
    locale: "en",
    currency: "USD",
    schoolStatus: "ACTIVE",
    hasSchoolWideAccess: false,
    policyVersion: 1,
  }),
}));

import { createCustomFieldDefinition, getStudentProfile } from "@/server/students/student-core.service";
import { exportAuthorizedStudents } from "@/server/students/student-import-export-reports.service";

function sqlStr(strings: TemplateStringsArray | string): string {
  return Array.isArray(strings) ? strings.join(" ") : String(strings);
}

describe("Phase 17 Tenant, Branch, Role, Export & Child-Privacy Security", () => {
  beforeEach(() => {
    __resetPhase17Mocks();
    __setMockActor({
      schoolId: schoolAId,
      hasSchoolWideAccess: false,
      authorizedBranchIds: [branchA],
      permissions: ["students.view", "students.export", "settings.update"],
    });
  });

  it("blocks unauthorized cross-branch student profile access", async () => {
    const foreignBranchStudentId = "88888888-8888-4111-8111-888888888888";
    __setMockTx({
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const sql = sqlStr(strings);
        if (sql.includes('FROM "students" s')) {
          return [
            {
              id: foreignBranchStudentId,
              school_id: schoolAId,
              admission_number: "ADM-B-001",
              first_name: "Protected",
              last_name: "Student",
              preferred_display_name: "Protected Student",
              status: "ACTIVE",
              current_branch_id: branchB, // Branch B only!
            },
          ];
        }
        return [];
      }),
    });

    await expect(getStudentProfile(foreignBranchStudentId)).rejects.toMatchObject({
      code: "BRANCH_FORBIDDEN",
      status: 403,
    });
  });

  it("forbids guardian contact exports when the actor lacks guardians.view permission", async () => {
    __setMockTx({
      $queryRaw: vi.fn(async () => []),
      $executeRaw: vi.fn(async () => 1),
    });

    await expect(
      exportAuthorizedStudents({
        reportType: "GUARDIAN_CONTACTS",
        format: "CSV",
      }),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });

  it("blocks unapproved non-sensitive custom field creation for restricted identity attributes like Aadhaar", async () => {
    await expect(
      createCustomFieldDefinition({
        fieldKey: "aadhaar_id",
        label: "Aadhaar Number",
        fieldType: "TEXT",
        isSensitive: false,
      }),
    ).rejects.toMatchObject({
      code: "SENSITIVE_CUSTOM_FIELD_POLICY",
      status: 400,
    });
  });

  it("enforces audit metadata guardrail excluding student/token/password keys", async () => {
    await expect(
      writeAuditEvent({}, {}, { action: "BAD_LOG", entityType: "Student", metadata: { studentName: "Private PII" } }),
    ).rejects.toThrow(/Audit log metadata key/);
  });
});
