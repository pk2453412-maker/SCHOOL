import { describe, expect, it } from "vitest";
import {
  buildXlsxBuffer,
  evaluateGuardianRelationshipAccess,
  executeStudentBackgroundJob,
  findDuplicateStudentCandidates,
  formatAdmissionNumber,
  generateSampleImportCsv,
  generateSampleImportXlsx,
  generateStudentCertificatePdf,
  generateStudentIdCardsPdf,
  generateStudentReportPdf,
  isBillableStudentLifecycleStatus,
  isValidStudentLifecycleTransition,
  parseCsvTable,
  parseXlsxBuffer,
  sanitizeSpreadsheetCell,
  serializeCsvTable,
  validateCustomFieldValue,
} from "../src/index";

describe("@arclivo/students core policies, parsers, and PDF generators", () => {
  it("enforces explicit student lifecycle state transitions and billable status rules", () => {
    expect(isValidStudentLifecycleTransition("PENDING_ADMISSION", "ACTIVE")).toBe(true);
    expect(isValidStudentLifecycleTransition("ACTIVE", "TRANSFERRED")).toBe(true);
    expect(isValidStudentLifecycleTransition("TRANSFERRED", "ACTIVE")).toBe(false);
    expect(isValidStudentLifecycleTransition("GRADUATED", "ACTIVE")).toBe(false);
    expect(isBillableStudentLifecycleStatus("ACTIVE")).toBe(true);
    expect(isBillableStudentLifecycleStatus("ON_LEAVE")).toBe(true);
    expect(isBillableStudentLifecycleStatus("WITHDRAWN")).toBe(false);
  });

  it("formats configurable admission numbers deterministically", () => {
    expect(formatAdmissionNumber({ prefix: "ADM", includeYear: true, sequenceLength: 4, separator: "-" }, 1, 2027)).toBe(
      "ADM-2027-0001",
    );
    expect(formatAdmissionNumber({ prefix: "sps", includeYear: false, sequenceLength: 6, separator: "-" }, 125, 2027)).toBe(
      "SPS-000125",
    );
  });

  it("scores weighted duplicate candidates without auto-merging on matching surname alone", () => {
    const candidates = findDuplicateStudentCandidates(
      {
        firstName: "Aarav",
        lastName: "Sharma",
        dateOfBirth: "2016-05-14",
        guardianPhones: ["+15550104001"],
      },
      [
        {
          studentId: "11111111-1111-1111-1111-111111111111",
          admissionNumber: "ADM-2026-0001",
          displayName: "Aarav Sharma",
          dateOfBirth: "2016-05-14",
          branchName: "Main",
          lifecycleStatus: "ACTIVE",
          guardianPhones: ["+15550104001"],
        },
        {
          studentId: "22222222-2222-2222-2222-222222222222",
          admissionNumber: "ADM-2026-0002",
          displayName: "Priya Sharma",
          dateOfBirth: "2015-01-10",
          branchName: "Main",
          lifecycleStatus: "ACTIVE",
          guardianPhones: ["+15550999999"],
        },
      ],
    );

    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.confidenceScore).toBeGreaterThanOrEqual(0.85);
    expect(candidates[0]?.matchedSignals).toContain("normalized_name_and_dob");
  });

  it("evaluates granular guardian relationship permissions and blocks revoked relationships", () => {
    const activeRel = {
      relationshipType: "Mother",
      isPrimaryContact: true,
      isEmergencyContact: true,
      isAuthorizedPickup: false,
      canViewAcademic: true,
      canViewAttendance: true,
      canViewFees: false,
      canReceiveNotifications: true,
      isRevoked: false,
    };
    expect(evaluateGuardianRelationshipAccess(activeRel, "ACADEMIC")).toBe(true);
    expect(evaluateGuardianRelationshipAccess(activeRel, "FEES")).toBe(false);
    expect(evaluateGuardianRelationshipAccess(activeRel, "PICKUP")).toBe(false);
    expect(evaluateGuardianRelationshipAccess({ ...activeRel, isRevoked: true }, "ACADEMIC")).toBe(false);
  });

  it("parses and serializes CSV & XLSX preserving leading zeros while neutralizing formula injection", () => {
    expect(sanitizeSpreadsheetCell("=CMD|'/C calc'!A0")).toBe("'=CMD|'/C calc'!A0");
    expect(sanitizeSpreadsheetCell("+15550104001")).toBe("'+15550104001");
    expect(sanitizeSpreadsheetCell("000125")).toBe("000125");

    const sampleCsv = generateSampleImportCsv();
    const parsedCsv = parseCsvTable(sampleCsv);
    expect(parsedCsv.rows).toHaveLength(2);
    expect(parsedCsv.rows[0]?.roll_number).toBe("005");
    expect(parsedCsv.rows[0]?.postal_code).toBe("06270");

    const exportedCsv = serializeCsvTable(["adm", "formula"], [["00042", "=SUM(A1:A2)"]]);
    expect(exportedCsv).toContain("'=SUM(A1:A2)");

    const sampleXlsx = generateSampleImportXlsx();
    const parsedXlsx = parseXlsxBuffer(sampleXlsx);
    expect(parsedXlsx.headers).toContain("admission_number");
    expect(parsedXlsx.rows).toHaveLength(2);
    expect(parsedXlsx.rows[0]?.roll_number).toBe("005");
    expect(parsedXlsx.rows[1]?.postal_code).toBe("06271");

    const roundTrip = parseXlsxBuffer(
      buildXlsxBuffer("Test", ["admission_number", "unsafe"], [["00077", "=1+1"]]),
    );
    expect(roundTrip.rows[0]?.admission_number).toBe("00077");
    expect(roundTrip.rows[0]?.unsafe).toBe("'=1+1");
  });

  it("generates real PDF buffers for student ID cards, certificates, and reports", async () => {
    const idCardPdf = await generateStudentIdCardsPdf(
      [
        {
          cardNumber: "IDC-2027-0001",
          studentName: "Aarav Verma",
          admissionNumber: "ADM-2027-0101",
          classSection: "Grade 5 - A",
          academicSessionName: "2026-2027",
          branchName: "Main Campus",
          schoolName: "Sunrise Public School",
          schoolCode: "SPS01",
          emergencyPhone: "+15550104001",
          qrVerifyUrl: "https://school.example.test/api/v1/public/id-cards/verify?ref=tok_123",
          qrShortCode: "VRF-001",
          issuedAt: "2026-12-10",
          expiresAt: "2027-12-10",
        },
      ],
      {
        orientation: "PORTRAIT",
        primaryColorHex: "#4F46E5",
        accentColorHex: "#101828",
        headerText: "STUDENT IDENTITY CARD",
        footerText: "Return to school office if found.",
        visibleFields: ["photo", "admissionNumber", "classSection", "academicSession", "emergencyPhone"],
        includeQrCode: true,
      },
    );
    expect(idCardPdf.subarray(0, 5).toString("utf8")).toBe("%PDF-");

    const certPdf = await generateStudentCertificatePdf({
      certificateNumber: "CERT-2027-0001",
      certificateType: "BONAFIDE",
      schoolName: "Sunrise Public School",
      schoolCode: "SPS01",
      branchName: "Main Campus",
      studentName: "Aarav Verma",
      admissionNumber: "ADM-2027-0101",
      dateOfBirth: "2016-05-14",
      academicSessionName: "2026-2027",
      className: "Grade 5",
      sectionName: "A",
      guardianPrimaryName: "Rohan Verma",
      admissionDate: "2026-12-01",
      issuedAt: "2026-12-10",
      signatoryTitle: "Principal",
      signatoryName: "Dr. Meena Rao",
      remarks: null,
      bodyText: "This is to certify that Aarav Verma is a bonafide student of Grade 5 at Sunrise Public School.",
    });
    expect(certPdf.subarray(0, 5).toString("utf8")).toBe("%PDF-");

    const reportPdf = await generateStudentReportPdf({
      title: "Class-wise Strength Report",
      schoolName: "Sunrise Public School",
      generatedAtIso: "2026-12-10T10:00:00.000Z",
      headers: ["Adm No", "Student", "Class", "Status"],
      rows: [["ADM-2027-0101", "Aarav Verma", "Grade 5", "ACTIVE"]],
    });
    expect(reportPdf.subarray(0, 5).toString("utf8")).toBe("%PDF-");
  });

  it("validates custom field inputs and handles SMTP-less invitation jobs honestly", async () => {
    expect(
      validateCustomFieldValue(
        { fieldKey: "bus_stop", fieldType: "SELECT", isRequired: true, allowedOptions: ["North Gate", "East Square"] },
        "North Gate",
      ),
    ).toEqual({ ok: true, normalized: "North Gate" });

    expect(
      validateCustomFieldValue(
        { fieldKey: "bus_stop", fieldType: "SELECT", isRequired: true, allowedOptions: ["North Gate"] },
        "DROP TABLE students",
      ).ok,
    ).toBe(false);

    const jobResult = await executeStudentBackgroundJob("students.send-account-invitation", {
      schoolId: "11111111-1111-4111-8111-111111111111",
      entityId: "22222222-2222-4111-8111-222222222222",
      accountType: "GUARDIAN",
    });
    expect(jobResult.status).toBe("DEFERRED_NO_SMTP");
  });
});
