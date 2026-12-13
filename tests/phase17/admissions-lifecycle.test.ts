import { beforeEach, describe, expect, it, vi } from "vitest";
import { __resetPhase17Mocks, __setMockActor, __setMockTx, recordedAuditEvents } from "./db-mock";

const mockSchoolId = "11111111-1111-4111-8111-111111111111";
const mockBranchA = "22222222-2222-4111-8111-222222222222";
const mockBranchB = "22222222-2222-4111-8111-333333333333";
const mockSessionUnlocked = "33333333-3333-4111-8111-333333333333";
const mockSessionLocked = "33333333-3333-4111-8111-444444444444";

vi.mock("@/server/authorization-context", () => ({
  getVerifiedSchoolActor: async () => ({
    userId: "44444444-4444-4111-8111-444444444444",
    schoolId: mockSchoolId,
    membershipId: "55555555-5555-4111-8111-555555555555",
  }),
}));

vi.mock("@/server/workspace/workspace.service", () => ({
  getSchoolWorkspaceContext: async () => ({
    userId: "44444444-4444-4111-8111-444444444444",
    schoolId: mockSchoolId,
    branchId: mockBranchA,
    branchScopeMode: "ALL_AUTHORIZED",
    authorizedBranchIds: [mockBranchA, mockBranchB],
    academicSessionId: mockSessionUnlocked,
    membershipId: "55555555-5555-4111-8111-555555555555",
    roleIds: ["role-1"],
    roleKeys: ["SCHOOL_OWNER"],
    roleNames: ["School Owner"],
    permissions: [],
    schoolWidePermissions: [],
    enabledFeatures: ["student-management", "admissions"],
    timezone: "UTC",
    locale: "en",
    currency: "USD",
    schoolStatus: "ACTIVE",
    hasSchoolWideAccess: true,
    policyVersion: 1,
  }),
}));

import {
  convertOnlineApplicationToStudent,
  createWalkInStudentAdmission,
} from "@/server/students/student-admissions.service";
import {
  transitionStudentLifecycle,
  transferStudentRecord,
} from "@/server/students/student-core.service";
import { executeBulkStudentPromotions } from "@/server/students/enrollment-promotion.service";

function createQuerySqlString(strings: TemplateStringsArray | string): string {
  return Array.isArray(strings) ? strings.join(" ") : String(strings);
}

describe("Phase 17 Admissions, Conversion & Student Lifecycle Services", () => {
  beforeEach(() => {
    __resetPhase17Mocks();
    __setMockActor({
      schoolId: mockSchoolId,
      hasSchoolWideAccess: true,
      authorizedBranchIds: [mockBranchA, mockBranchB],
    });
  });

  it("prevents duplicate online application conversion and enforces quota limits", async () => {
    const appId = "66666666-6666-4111-8111-666666666666";
    let convertedFlag = false;

    const tx = {
      $executeRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const sql = createQuerySqlString(strings);
        if (sql.includes('UPDATE "admission_applications"')) convertedFlag = true;
        return 1;
      }),
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const sql = createQuerySqlString(strings);
        if (sql.includes("current_setting('app.current_school_id'")) {
          return [{ school_id: mockSchoolId }];
        }
        if (sql.includes('FROM "academic_sessions"')) {
          return [{ id: mockSessionUnlocked, is_locked: false, status: "ACTIVE" }];
        }
        if (sql.includes('FROM "admission_applications"')) {
          return [
            {
              id: appId,
              reference_number: "APP-2027-001",
              preferred_branch_id: mockBranchA,
              academic_session: "2026-2027",
              applying_class: "Grade 4",
              student_name: "Ananya Verma",
              date_of_birth: "2016-06-15",
              guardian_name: "Rohan Verma",
              relationship: "Father",
              guardian_phone: "+15550101234",
              guardian_email: "rohan@example.test",
              contact_preference: "EMAIL",
              address_summary: "12 Oak St",
              previous_education: {},
              status: "ACCEPTED_FOR_NEXT_STEP",
              enrollment_converted: convertedFlag,
              form_version: 1,
            },
          ];
        }
        if (sql.includes('FROM "student_admissions"')) return [];
        if (sql.includes('FROM "school_subscriptions"')) {
          return [{ configuration: { limits: { activeStudents: "100" } } }];
        }
        if (sql.includes('COUNT(*)::int AS "cnt"')) return [{ cnt: 2 }];
        if (sql.includes('FROM "number_series"')) {
          return [];
        }
        if (sql.includes('INSERT INTO "number_series"')) {
          return [{ current_value: 1 }];
        }
        if (sql.includes('UPDATE "number_series"')) {
          return [{ current_value: 1 }];
        }
        return [];
      }),
      featureDefinition: {
        findMany: vi.fn(async () => [{ id: "feat-stu", key: "student-management", name: "Student Management", defaultEnabled: true }]),
      },
      schoolFeatureOverride: { findMany: vi.fn(async () => []) },
      schoolSubscription: {
        findFirst: vi.fn(async () => ({
          status: "ACTIVE",
          planVersion: { configuration: { features: ["student-management", "admissions"], limits: { activeStudents: "100" } } },
        })),
      },
      schoolEntitlementOverride: {
        findMany: vi.fn(async () => []),
      },
      featureFlag: { findMany: vi.fn(async () => []) },
    };

    __setMockTx(tx);

    const first = await convertOnlineApplicationToStudent(appId, {
      branchId: mockBranchA,
      academicSessionId: mockSessionUnlocked,
      intendedClass: "Grade 4",
      assignPlacementNow: true,
    });
    expect(first.admissionNumber).toContain("ADM-");
    expect(recordedAuditEvents.some((e) => e.action === "APPLICATION_CONVERTED_TO_STUDENT")).toBe(true);

    // Second click must reject atomically with ALREADY_CONVERTED
    await expect(
      convertOnlineApplicationToStudent(appId, {
        branchId: mockBranchA,
        academicSessionId: mockSessionUnlocked,
        intendedClass: "Grade 4",
        assignPlacementNow: true,
      }),
    ).rejects.toMatchObject({ code: "ALREADY_CONVERTED", status: 409 });
  });

  it("blocks walk-in admission when active student quota is exceeded", async () => {
    const tx = {
      $executeRaw: vi.fn(async () => 1),
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const sql = createQuerySqlString(strings);
        if (sql.includes("current_setting('app.current_school_id'")) {
          return [{ school_id: mockSchoolId }];
        }
        if (sql.includes('FROM "academic_sessions"')) {
          return [{ id: mockSessionUnlocked, is_locked: false, status: "ACTIVE" }];
        }
        if (sql.includes('FROM "branches"')) return [{ id: mockBranchA }];
        if (sql.includes('COUNT(*)::int AS "cnt"')) return [{ cnt: 5 }];
        if (sql.includes('FROM "school_subscriptions"')) {
          return [{ configuration: { limits: { activeStudents: "5" } } }];
        }
        return [];
      }),
      featureDefinition: {
        findMany: vi.fn(async () => [{ id: "feat-stu", key: "student-management", name: "Student Management", defaultEnabled: true }]),
      },
      schoolFeatureOverride: { findMany: vi.fn(async () => []) },
      schoolSubscription: {
        findFirst: vi.fn(async () => ({
          status: "ACTIVE",
          planVersion: { configuration: { features: ["student-management"], limits: { activeStudents: "5" } } },
        })),
      },
      schoolEntitlementOverride: { findMany: vi.fn(async () => []) },
      featureFlag: { findMany: vi.fn(async () => []) },
    };

    __setMockTx(tx);

    await expect(
      createWalkInStudentAdmission({
        admission: {
          admissionDate: "2026-12-10",
          branchId: mockBranchA,
          academicSessionId: mockSessionUnlocked,
          intendedClass: "Grade 1",
        },
        student: { firstName: "Mira", lastName: "Patel", dateOfBirth: "2019-04-01" },
        guardians: [{ fullName: "Sonal Patel", relationshipType: "MOTHER", phoneE164: "+15550105555" }],
        enrollment: { assignPlacementNow: true },
      }),
    ).rejects.toMatchObject({ code: "STUDENT_CAPACITY_EXCEEDED", status: 409 });
  });

  it("validates lifecycle transitions, branch transfers, and blocks promotions into locked academic sessions", async () => {
    const stuId = "77777777-7777-4111-8111-777777777777";
    const tx = {
      $executeRaw: vi.fn(async () => 1),
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const sql = createQuerySqlString(strings);
        if (sql.includes('FROM "academic_sessions"')) {
          return [{ id: mockSessionLocked, is_locked: true, status: "COMPLETED" }];
        }
        if (sql.includes('FROM "students" s')) {
          return [
            {
              id: stuId,
              school_id: mockSchoolId,
              admission_number: "ADM-2026-0010",
              first_name: "Kabir",
              middle_name: null,
              last_name: "Nair",
              preferred_display_name: "Kabir Nair",
              date_of_birth: "2015-03-10",
              gender: "MALE",
              photo_asset_id: null,
              admission_date: "2026-04-01",
              status: "TRANSFERRED",
              current_branch_id: mockBranchA,
              branch_name: "Main",
              branch_code: "MAIN",
              legacy_identifier: null,
              archived_at: null,
            },
          ];
        }
        return [];
      }),
    };

    __setMockTx(tx);

    await expect(
      transitionStudentLifecycle(stuId, {
        targetStatus: "ACTIVE",
        effectiveDate: "2026-12-10",
        reason: "Invalid restore from transferred",
      }),
    ).rejects.toMatchObject({ code: "INVALID_STATUS_TRANSITION", status: 409 });

    // Authorized branch transfer to Branch B
    const txActive = {
      ...tx,
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const sql = createQuerySqlString(strings);
        if (sql.includes('FROM "academic_sessions"')) {
          return [{ id: mockSessionLocked, is_locked: true, status: "COMPLETED" }];
        }
        if (sql.includes('FROM "students" s')) {
          return [
            {
              id: stuId,
              school_id: mockSchoolId,
              admission_number: "ADM-2026-0010",
              first_name: "Kabir",
              last_name: "Nair",
              preferred_display_name: "Kabir Nair",
              status: "ACTIVE",
              current_branch_id: mockBranchA,
            },
          ];
        }
        if (sql.includes('FROM "student_enrollments"')) {
          return [{ id: "88888888-8888-4111-8111-888888888888", academic_session_id: mockSessionUnlocked, class_name: "Grade 5", section_name: "A" }];
        }
        return [];
      }),
    };
    __setMockTx(txActive);

    const xfer = await transferStudentRecord(stuId, {
      transferType: "INTERNAL_BRANCH",
      toBranchId: mockBranchB,
      effectiveDate: "2026-12-10",
      reason: "Family relocated near Branch B",
    });
    expect(xfer.transferType).toBe("INTERNAL_BRANCH");

    // Promotion into locked session must reject with SESSION_LOCKED
    await expect(
      executeBulkStudentPromotions({
        idempotencyKey: "promo-locked-1",
        sourceAcademicSessionId: mockSessionUnlocked,
        targetAcademicSessionId: mockSessionLocked,
        targetBranchId: mockBranchA,
        decisions: [{ studentId: stuId, decision: "PROMOTE", targetClassName: "Grade 6" }],
      }),
    ).rejects.toMatchObject({ code: "SESSION_LOCKED", status: 409 });
  });
});
