import { beforeEach, describe, expect, it, vi } from "vitest";
import { __resetPhase18Mocks, __setMockActor, __setMockTx, recordedAuditEvents } from "./db-mock";

const schoolId = "11111111-1111-4111-8111-111111111111";
const branchA = "22222222-2222-4111-8111-222222222222";
const empId = "77777777-7777-4777-8777-111111111111";
const candId = "88888888-8888-4888-8888-111111111111";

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
    schoolName: "Green Valley Academy",
    schoolCode: "GVA01",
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
    hasSchoolWideAccess: true,
    policyVersion: 1,
  }),
}));

import { uploadEmployeePrivateDocument } from "@/server/hrms/hrms-employee.service";
import { convertCandidateToEmployee } from "@/server/hrms/hrms-recruitment.service";
import {
  assignEmployeeCompensation,
  getMaskedEmployeeBankDetails,
  initiateEmployeeSeparation,
  issueEmployeeCertificate,
  upsertEmployeeBankDetails,
  verifyPublicEmployeeIdCardQr,
} from "@/server/hrms/hrms-lifecycle-comp.service";

function sqlStr(strings: TemplateStringsArray | string): string {
  return Array.isArray(strings) ? strings.join(" ") : String(strings);
}

describe("Phase 18 Recruitment Conversion, Compensation, Encrypted Bank, Separation & Files", () => {
  beforeEach(() => {
    __resetPhase18Mocks();
    __setMockActor({
      schoolId,
      hasSchoolWideAccess: true,
      authorizedBranchIds: [branchA],
      permissions: [
        "hr.recruitment.approve",
        "hr.compensation.manage",
        "hr.bank_details.view",
        "hr.bank_details.manage",
        "hr.separation.approve",
        "hr.certificates.issue",
        "employees.manage_documents",
      ],
    });
  });

  it("converts eligible candidates once cleanly and blocks duplicate retry conversions", async () => {
    let convertedOnce = false;
    __setMockTx({
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const s = sqlStr(strings);
        if (s.includes("current_setting")) return [{ school_id: schoolId }];
        if (s.includes('FROM "employee_categories"')) return [{ id: "cat-1" }];
        if (s.includes('FROM "hr_departments"')) return [{ id: "dept-1" }];
        if (s.includes('FROM "hr_designations"')) return [{ id: "desig-1" }];
        if (s.includes('FROM "recruitment_candidates"')) {
          return [
            {
              id: candId,
              full_name: "Raghav Menon",
              email: "raghav.menon@example.test",
              phone: "+15550109911",
              stage: convertedOnce ? "HIRED" : "OFFER_ACCEPTED",
              converted_employee_id: convertedOnce ? empId : null,
            },
          ];
        }
        return [];
      }),
      $executeRaw: vi.fn(async () => 1),
    });

    const first = await convertCandidateToEmployee(candId, {
      branchId: branchA,
      categoryKey: "TEACHING",
      employmentType: "PERMANENT",
      joiningDate: "2027-02-01",
    });
    expect(first.employeeCode).toMatch(/^TCH-/);
    convertedOnce = true;

    await expect(
      convertCandidateToEmployee(candId, {
        branchId: branchA,
        categoryKey: "TEACHING",
        employmentType: "PERMANENT",
        joiningDate: "2027-02-01",
      }),
    ).rejects.toMatchObject({ code: "ALREADY_CONVERTED", status: 409 });
  });

  it("prevents overlapping effective compensation dates and encrypts bank numbers by default", async () => {
    __setMockTx({
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const s = sqlStr(strings);
        if (s.includes("current_setting")) return [{ school_id: schoolId }];
        if (s.includes('FROM "employees" e')) {
          return [{ id: empId, employee_code: "EMP-0001", display_name: "Raghav Menon", status: "ACTIVE", current_branch_id: branchA }];
        }
        if (s.includes('FROM "employee_compensations"')) {
          return [{ id: "comp-old", effective_from: "2027-01-01", effective_to: "2027-06-30", status: "SUPERSEDED" }];
        }
        return [];
      }),
      $executeRaw: vi.fn(async () => 1),
    });

    await expect(
      assignEmployeeCompensation(empId, {
        effectiveFrom: "2027-03-01",
        paymentFrequency: "MONTHLY",
        currency: "INR",
        components: [{ key: "BASIC", label: "Basic", kind: "EARNING", amountMinor: "6000000" }],
        revisionReason: "Invalid mid-term overlap",
      }),
    ).rejects.toMatchObject({ code: "COMPENSATION_PERIOD_OVERLAP", status: 409 });

    let storedCipher = "";
    __setMockTx({
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const s = sqlStr(strings);
        if (s.includes("current_setting")) return [{ school_id: schoolId }];
        if (s.includes('FROM "employees" e')) {
          return [{ id: empId, employee_code: "EMP-0001", display_name: "Raghav Menon", status: "ACTIVE", current_branch_id: branchA }];
        }
        if (s.includes('FROM "employee_bank_details"')) {
          return [
            {
              account_holder_name: "Raghav Menon",
              bank_name: "State Bank",
              account_number_encrypted: storedCipher,
              account_last4: "4321",
              routing_code_encrypted: storedCipher,
              routing_last4: "0123",
              verification_status: "PENDING",
              updated_at: "2027-01-01",
            },
          ];
        }
        return [];
      }),
      $executeRaw: vi.fn(async (_strings: TemplateStringsArray, ...vals: unknown[]) => {
        const enc = vals.find((v) => typeof v === "string" && v.startsWith("v1:"));
        if (typeof enc === "string") storedCipher = enc;
        return 1;
      }),
    });

    const saved = await upsertEmployeeBankDetails(empId, {
      accountHolderName: "Raghav Menon",
      bankName: "State Bank",
      accountNumber: "00011223344321",
      routingCode: "SBIN0000123",
    });
    expect(saved.maskedAccountNumber).toBe("•••• 4321");
    expect(storedCipher.startsWith("v1:")).toBe(true);

    const maskedView = await getMaskedEmployeeBankDetails(empId, false);
    expect(maskedView?.maskedAccountNumber).toBe("•••• 4321");
    expect(maskedView?.decryptedAccountNumber).toBeUndefined();

    const revealed = await getMaskedEmployeeBankDetails(empId, true);
    expect(revealed?.decryptedAccountNumber).toBe("00011223344321");
    expect(recordedAuditEvents.some((e) => e.action === "HRMS_BANK_DETAILS_DECRYPTED")).toBe(true);
  });

  it("revokes school membership & sessions immediately upon separation while keeping audit history, and verifies files & QR safety", async () => {
    const executedSql: string[] = [];
    __setMockTx({
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const s = sqlStr(strings);
        if (s.includes("current_setting")) return [{ school_id: schoolId }];
        if (s.includes('FROM "employees" e')) {
          return [{ id: empId, employee_code: "EMP-0001", display_name: "Raghav Menon", employment_type: "PERMANENT", joining_date: "2024-04-01", status: "ACTIVE", current_branch_id: branchA }];
        }
        if (s.includes('FROM "employee_account_links"')) {
          return [{ id: "lnk-1", membership_id: "mem-1", user_id: "usr-1" }];
        }
        if (s.includes('FROM "employee_identity_cards"')) {
          return [
            {
              card_number: "ECARD-000001",
              status: "ACTIVE",
              expires_at: "2028-12-31",
              display_name: "Raghav Menon",
              employee_code: "EMP-0001",
              employee_status: "ACTIVE",
              school_name: "Green Valley Academy",
              school_code: "GVA01",
              designation_name: "Senior Teacher",
            },
          ];
        }
        return [];
      }),
      $executeRaw: vi.fn(async (strings: TemplateStringsArray) => {
        executedSql.push(sqlStr(strings));
        return 1;
      }),
    });

    const sepRes = await initiateEmployeeSeparation(empId, {
      separationType: "RESIGNATION",
      noticeDate: "2027-01-01",
      lastWorkingDate: "2027-01-31",
      reason: "Relocating to another city",
      finalizeAccessRevocationNow: true,
    });
    expect(sepRes.accessRevoked).toBe(true);
    expect(executedSql.some((q) => q.includes('UPDATE "school_memberships" SET "status" = \'REVOKED\''))).toBe(true);
    expect(executedSql.some((q) => q.includes('UPDATE "sessions"') && q.includes('"active_school_id"'))).toBe(true);
    expect(executedSql.some((q) => q.includes('DELETE FROM "users"'))).toBe(false);

    // Rejects mismatched file signature bytes cleanly
    await expect(
      uploadEmployeePrivateDocument({
        employeeId: empId,
        category: "EMPLOYMENT",
        title: "Malicious script masquerading as PDF",
        fileName: "contract.pdf",
        mimeType: "application/pdf",
        bytes: Buffer.from("<script>alert(1)</script>", "utf8"),
      }),
    ).rejects.toMatchObject({ code: "INVALID_FILE_SIGNATURE", status: 400 });

    // Generates valid experience certificate PDF
    const cert = await issueEmployeeCertificate(empId, {
      certificateType: "EXPERIENCE_CERTIFICATE",
      signatoryName: "Dr. Anjali Rao",
      signatoryTitle: "Principal",
      issueImmediately: true,
    });
    expect(cert.certificateNumber).toMatch(/^ECERT-/);
    expect(cert.snapshot.schoolName).toBe("Green Valley Academy");

    // Public QR verification returns minimum approved fields without PII
    const qrCheck = await verifyPublicEmployeeIdCardQr("EVABC123", "10.0.0.1");
    expect(qrCheck.valid).toBe(true);
    expect(qrCheck.employeeCode).toBe("EMP-0001");
    expect((qrCheck as Record<string, unknown>).personalPhone).toBeUndefined();
    expect((qrCheck as Record<string, unknown>).earningsTotalMinor).toBeUndefined();
  });
});
