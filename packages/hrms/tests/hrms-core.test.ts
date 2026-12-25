import { describe, expect, it } from "vitest";
import {
  assertNoCircularHierarchy,
  buildXlsxBuffer,
  calculateCompensationBreakdownMinor,
  decryptSensitiveBankField,
  encryptSensitiveBankField,
  executeHrmsBackgroundJob,
  employeeTransferPromotionSchema,
  findDuplicateEmployeeCandidates,
  formatEmployeeCode,
  generateEmployeeCertificatePdf,
  generateEmployeeIdCardsPdf,
  generateOfferLetterPdf,
  generateSampleEmployeeImportCsv,
  generateSampleEmployeeImportXlsx,
  hasOverlappingCompensationPeriod,
  isValidEmployeeLifecycleTransition,
  isValidRecruitmentStageTransition,
  maskBankAccountNumber,
  parseCsvTable,
  parseXlsxBuffer,
  sanitizeSpreadsheetCell,
} from "../src/index";

describe("@arclivo/hrms core domain policies, crypto, PDFs, imports & jobs", () => {
  it("requires a destination branch for branch transfer actions", () => {
    const base = {
      actionKind: "BRANCH_TRANSFER" as const,
      effectiveDate: "2026-12-25",
      reason: "Approved branch reassignment",
    };

    expect(employeeTransferPromotionSchema.safeParse(base).success).toBe(false);
    expect(
      employeeTransferPromotionSchema.safeParse({
        ...base,
        toBranchId: "11111111-1111-4111-8111-111111111111",
      }).success,
    ).toBe(true);
  });

  it("enforces employee lifecycle and recruitment stage state machines", () => {
    expect(isValidEmployeeLifecycleTransition("ONBOARDING", "ACTIVE")).toBe(true);
    expect(isValidEmployeeLifecycleTransition("TERMINATED", "ACTIVE")).toBe(false);
    expect(isValidEmployeeLifecycleTransition("RESIGNED", "ACTIVE")).toBe(true);
    expect(isValidRecruitmentStageTransition("APPLIED", "SHORTLISTED")).toBe(true);
    expect(isValidRecruitmentStageTransition("APPLIED", "HIRED")).toBe(false);
  });

  it("blocks self-referencing and circular department or reporting hierarchies", () => {
    const graph = new Map<string, string | null>([
      ["dept-a", null],
      ["dept-b", "dept-a"],
      ["dept-c", "dept-b"],
    ]);
    expect(() => assertNoCircularHierarchy(graph, "dept-b", "dept-b", "Department")).toThrow(/itself/);
    expect(() => assertNoCircularHierarchy(graph, "dept-a", "dept-c", "Department")).toThrow(/Circular/);
    expect(() => assertNoCircularHierarchy(graph, "dept-d", "dept-c", "Department")).not.toThrow();
  });

  it("computes minor-unit compensation breakdowns without floats and detects period overlaps", () => {
    const breakdown = calculateCompensationBreakdownMinor(
      [
        { key: "BASIC", label: "Basic Salary", kind: "EARNING", amountMinor: "5000000" },
        { key: "HRA", label: "House Rent Allowance", kind: "EARNING", amountMinor: "2000000" },
        { key: "PF_EMP", label: "Provident Fund", kind: "DEDUCTION", amountMinor: "360000" },
        { key: "PF_EMPR", label: "Employer PF", kind: "EMPLOYER_CONTRIBUTION", amountMinor: "360000" },
      ],
      "INR",
      "MONTHLY",
    );
    expect(breakdown.earningsTotalMinor).toBe("7000000");
    expect(breakdown.deductionsTotalMinor).toBe("360000");
    expect(breakdown.estimatedNetMinor).toBe("6640000");
    expect(breakdown.estimatedAnnualGrossMinor).toBe("84000000");

    expect(
      hasOverlappingCompensationPeriod(
        [{ id: "c1", effectiveFrom: "2026-04-01", effectiveTo: "2027-03-31", status: "SUPERSEDED" }],
        "2026-10-01",
        null,
      ),
    ).toBe(true);
    expect(
      hasOverlappingCompensationPeriod(
        [{ id: "c1", effectiveFrom: "2026-04-01", effectiveTo: "2026-09-30", status: "SUPERSEDED" }],
        "2026-10-01",
        null,
      ),
    ).toBe(false);
  });

  it("encrypts and decrypts bank accounts with AES-256-GCM and masks last 4 digits", () => {
    const cipher = encryptSensitiveBankField("000912345678");
    expect(cipher.startsWith("v1:")).toBe(true);
    expect(cipher).not.toContain("000912345678");
    expect(decryptSensitiveBankField(cipher)).toBe("000912345678");
    expect(maskBankAccountNumber("5678")).toBe("•••• 5678");
  });

  it("formats employee codes cleanly and scores weighted duplicate employees", () => {
    expect(formatEmployeeCode({ prefix: "TCH", includeYear: true, padding: 4 }, 14, 2027)).toBe("TCH-2027-0014");
    const dupes = findDuplicateEmployeeCandidates(
      { firstName: "Meera", lastName: "Kulkarni", officialEmail: "meera.kulkarni@school.test", dateOfBirth: "1990-08-19" },
      [
        {
          employeeId: "e-1",
          employeeCode: "TCH-2027-0001",
          displayName: "Meera Kulkarni",
          normalizedOfficialEmail: "meera.kulkarni@school.test",
          normalizedPhone: "15550108001",
          dateOfBirth: "1990-08-19",
          branchName: "Main Campus",
          status: "ACTIVE",
        },
      ],
    );
    expect(dupes).toHaveLength(1);
    expect(dupes[0]!.matchedSignals).toContain("OFFICIAL_EMAIL_MATCH");
    expect(dupes[0]!.matchedSignals).toContain("NAME_AND_DOB_MATCH");
  });

  it("preserves leading zeros on CSV/XLSX imports and neutralizes spreadsheet formulas", () => {
    const sampleCsv = generateSampleEmployeeImportCsv();
    const parsedCsv = parseCsvTable(sampleCsv);
    expect(parsedCsv.rows).toHaveLength(2);
    expect(parsedCsv.rows[0]!.employee_code).toBe("TCH-2027-0101");

    const xlsx = generateSampleEmployeeImportXlsx();
    const parsedXlsx = parseXlsxBuffer(xlsx);
    expect(parsedXlsx.rows[0]!.employee_code).toBe("TCH-2027-0101");

    expect(sanitizeSpreadsheetCell("=cmd|' /C calc'!A0")).toBe("'=cmd|' /C calc'!A0");
    const safeCsv = parseCsvTable("code\n=1+1\n00042\n");
    expect(safeCsv.rejectedFormulasCount).toBe(1);
    expect(safeCsv.rows[1]!.code).toBe("00042");

    const sanitizedXlsx = buildXlsxBuffer("Test", ["code"], [["=1+1"], ["00042"]]);
    const safeXlsx = parseXlsxBuffer(sanitizedXlsx);
    expect(safeXlsx.rows[0]!.code).toBe("'=1+1");
    expect(safeXlsx.rows[1]!.code).toBe("00042");
  });

  it("generates real PDFs for Offer Letters, Employee ID Cards, and Certificates", async () => {
    const offerPdf = await generateOfferLetterPdf({
      offerNumber: "OFR-2027-0001",
      schoolName: "Sunrise Public School",
      schoolCode: "SPS01",
      branchName: "Main Campus",
      candidateName: "Meera Kulkarni",
      candidateCode: "CAN-0001",
      positionTitle: "Senior Mathematics Teacher",
      departmentName: "Mathematics",
      designationName: "Senior Teacher",
      employmentType: "PERMANENT",
      proposedJoiningDate: "2027-01-10",
      validUntilDate: "2027-01-05",
      annualGrossMinor: "84000000",
      currency: "INR",
      probationMonths: 6,
      signatoryName: "Dr. R. Sharma",
      signatoryTitle: "Principal",
    });
    expect(offerPdf.subarray(0, 5).toString("utf8")).toBe("%PDF-");

    const cardPdf = await generateEmployeeIdCardsPdf(
      [
        {
          cardNumber: "ECARD-0001",
          employeeName: "Meera Kulkarni",
          employeeCode: "TCH-2027-0001",
          designationName: "Senior Teacher",
          departmentName: "Mathematics",
          branchName: "Main Campus",
          schoolName: "Sunrise Public School",
          schoolCode: "SPS01",
          emergencyPhone: "+15550108001",
          qrVerifyUrl: "https://sps.arclivo.test/api/v1/public/employee-id-cards/verify?code=XYZ",
          qrReferenceCode: "XYZ123",
          issuedAt: "2027-01-01",
          expiresAt: "2028-03-31",
        },
      ],
      { orientation: "LANDSCAPE", includeQrCode: true },
    );
    expect(cardPdf.subarray(0, 5).toString("utf8")).toBe("%PDF-");

    const certPdf = await generateEmployeeCertificatePdf({
      certificateNumber: "ECERT-2027-0001",
      certificateType: "EXPERIENCE_CERTIFICATE",
      schoolName: "Sunrise Public School",
      schoolCode: "SPS01",
      branchName: "Main Campus",
      employeeCode: "TCH-2027-0001",
      employeeName: "Meera Kulkarni",
      designationName: "Senior Teacher",
      departmentName: "Mathematics",
      employmentType: "PERMANENT",
      joiningDate: "2022-04-01",
      lastWorkingDate: "2026-12-31",
      issuedDate: "2027-01-02",
      signatoryName: "Dr. R. Sharma",
      signatoryTitle: "Principal",
      remarks: null,
    });
    expect(certPdf.subarray(0, 5).toString("utf8")).toBe("%PDF-");
  });

  it("rejects raw credential/document fields in BullMQ HRMS background job payloads", async () => {
    await expect(
      executeHrmsBackgroundJob("hrms.generate-offer-letter", {
        schoolId: "11111111-1111-4111-8111-111111111111",
        password: "secret",
      }),
    ).rejects.toThrow();

    const result = await executeHrmsBackgroundJob("hrms.send-account-invitation", {
      schoolId: "11111111-1111-4111-8111-111111111111",
      entityId: "22222222-2222-4222-8222-222222222222",
    });
    expect(result.status).toBe("DEFERRED_NO_SMTP");
  });
});
