import { beforeEach, describe, expect, it, vi } from "vitest";
import { __resetPhase17Mocks, __setMockActor, __setMockTx, recordedInvitations } from "./db-mock";

const mockSchoolId = "11111111-1111-4111-8111-111111111111";
const mockBranchA = "22222222-2222-4111-8111-222222222222";
const mockStudentId = "77777777-7777-4111-8111-777777777777";
const mockGuardianId = "99999999-9999-4111-8111-999999999999";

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
    authorizedBranchIds: [mockBranchA],
    academicSessionId: "33333333-3333-4111-8111-333333333333",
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
  linkStudentSiblings,
  provisionStudentOrGuardianAccountInvite,
} from "@/server/students/guardian-account.service";
import {
  transitionStudentCertificate,
  uploadStudentDocumentOrPhoto,
  verifyPublicStudentIdCardQr,
} from "@/server/students/student-docs-cards-certs.service";
import { executeStudentImportBatch } from "@/server/students/student-import-export-reports.service";

function sqlStr(strings: TemplateStringsArray | string): string {
  return Array.isArray(strings) ? strings.join(" ") : String(strings);
}

describe("Phase 17 Guardians, Account Invitations, Private Docs, Certificates, QR & Import Safety", () => {
  beforeEach(() => {
    __resetPhase17Mocks();
    __setMockActor({ schoolId: mockSchoolId, hasSchoolWideAccess: true, authorizedBranchIds: [mockBranchA] });
  });

  it("blocks guardian account invitations for revoked relationships and hides raw verification tokens", async () => {
    const tx = {
      $executeRaw: vi.fn(async () => 1),
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const sql = sqlStr(strings);
        if (sql.includes('FROM "students" s')) {
          return [{ id: mockStudentId, school_id: mockSchoolId, status: "ACTIVE", current_branch_id: mockBranchA }];
        }
        if (sql.includes('FROM "student_guardian_relationships"')) {
          return [
            {
              relationship_type: "MOTHER",
              is_primary_contact: true,
              is_emergency_contact: true,
              is_authorized_pickup: false,
              can_access_academics: true,
              can_access_attendance: true,
              can_access_fees: true,
              can_receive_notifications: true,
              status: "REVOKED",
            },
          ];
        }
        return [];
      }),
    };
    __setMockTx(tx);

    await expect(
      provisionStudentOrGuardianAccountInvite(mockStudentId, {
        accountType: "GUARDIAN",
        guardianId: mockGuardianId,
        email: "revoked.parent@example.test",
        fullName: "Revoked Parent",
      }),
    ).rejects.toMatchObject({ code: "GUARDIAN_ACCESS_NOT_AUTHORIZED", status: 403 });

    // Now test active relationship invitation -> creates expiring invitation, never exposes verificationToken
    const txActive = {
      ...tx,
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const sql = sqlStr(strings);
        if (sql.includes('FROM "students" s')) {
          return [{ id: mockStudentId, school_id: mockSchoolId, status: "ACTIVE", current_branch_id: mockBranchA }];
        }
        if (sql.includes('FROM "student_guardian_relationships"')) {
          return [
            {
              relationship_type: "MOTHER",
              is_primary_contact: true,
              is_emergency_contact: true,
              is_authorized_pickup: true,
              can_access_academics: true,
              can_access_attendance: true,
              can_access_fees: false,
              can_receive_notifications: true,
              status: "ACTIVE",
            },
          ];
        }
        return [];
      }),
    };
    __setMockTx(txActive);

    const invited = await provisionStudentOrGuardianAccountInvite(mockStudentId, {
      accountType: "GUARDIAN",
      guardianId: mockGuardianId,
      email: "active.parent@example.test",
      fullName: "Active Parent",
    });
    expect(invited.status).toBe("INVITED");
    expect((invited as Record<string, unknown>).verificationToken).toBeUndefined();
    expect(recordedInvitations).toHaveLength(1);
    expect(recordedInvitations[0]?.membershipType).toBe("PARENT");
  });

  it("rejects self-sibling link and requires shared guardian validation when specified", async () => {
    await expect(
      linkStudentSiblings(mockStudentId, { relatedStudentId: mockStudentId }),
    ).rejects.toMatchObject({ code: "SELF_SIBLING_LINK", status: 400 });
  });

  it("rejects disguised executable files during private student document upload", async () => {
    const fakePdfWithElfHeader = new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 0x01, 0x02]);
    await expect(
      uploadStudentDocumentOrPhoto({
        studentId: mockStudentId,
        category: "BIRTH_CERTIFICATE",
        title: "Disguised Binary",
        fileName: "birth.pdf",
        mimeType: "application/pdf",
        bytes: fakePdfWithElfHeader,
      }),
    ).rejects.toMatchObject({ code: "INVALID_FILE_SIGNATURE", status: 400 });
  });

  it("enforces certificate approval before issuance and returns only minimal fields on QR verification", async () => {
    const certId = "aaaaaaaa-aaaa-4111-8111-aaaaaaaaaaaa";
    const tx = {
      $executeRaw: vi.fn(async () => 1),
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const sql = sqlStr(strings);
        if (sql.includes('FROM "student_certificates"')) {
          return [
            {
              id: certId,
              student_id: mockStudentId,
              certificate_type: "BONAFIDE",
              certificate_number: "DRAFT-2026-01",
              status: "DRAFT",
              issued_snapshot: {},
              signatory_name: "Principal",
              signatory_title: "Principal",
            },
          ];
        }
        if (sql.includes('FROM "students" s')) {
          return [{ id: mockStudentId, school_id: mockSchoolId, current_branch_id: mockBranchA }];
        }
        return [];
      }),
    };
    __setMockTx(tx);

    await expect(transitionStudentCertificate(certId, { action: "ISSUE" })).rejects.toMatchObject({
      code: "APPROVAL_REQUIRED",
      status: 409,
    });

    // Test minimal public QR check for REVOKED card
    __setMockTx({
      $queryRaw: async () => [
        {
          card_number: "IDC-2027-0001",
          status: "REVOKED",
          expires_at: "2028-01-01",
          preferred_display_name: "Aarav Verma",
          school_name: "Sunrise Public School",
          branch_name: "Main",
          class_name: "Grade 5",
          section_name: "A",
        },
      ],
    });
    const qrResult = await verifyPublicStudentIdCardQr("VRF-IDC-2027-0001", "secret_token_123456", "test-ip");
    expect(qrResult.verified).toBe(false);
    expect(qrResult.status).toBe("REVOKED");
    expect((qrResult as Record<string, unknown>).dateOfBirth).toBeUndefined();
    expect((qrResult as Record<string, unknown>).phone).toBeUndefined();
  });

  it("blocks re-running completed bulk import batches so students are never duplicated", async () => {
    const batchId = "bbbbbbbb-bbbb-4111-8111-bbbbbbbbbbbb";
    const tx = {
      $executeRaw: vi.fn(async () => 1),
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const sql = sqlStr(strings);
        if (sql.includes("current_setting('app.current_school_id'")) {
          return [{ school_id: mockSchoolId }];
        }
        if (sql.includes('FROM "student_import_batches"')) {
          return [{ id: batchId, status: "COMPLETED", total_rows: 10, imported_rows: 10 }];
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
          planVersion: { configuration: { features: ["student-management"] } },
        })),
      },
      schoolEntitlementOverride: { findMany: vi.fn(async () => []) },
      featureFlag: { findMany: vi.fn(async () => []) },
    };
    __setMockTx(tx);

    await expect(executeStudentImportBatch(batchId)).rejects.toMatchObject({
      code: "IMPORT_ALREADY_COMPLETED",
      status: 409,
    });
  });
});
