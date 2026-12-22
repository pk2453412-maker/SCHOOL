import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { generateAttendancePdf } from "../../packages/attendance/src/index";
import {
  generateEmployeeCertificatePdf,
  generateEmployeeIdCardsPdf,
  generateHrReportPdf,
  generateOfferLetterPdf,
} from "../../packages/hrms/src/index";
import { buildPayslipSnapshot, renderPayslipPdfBuffer } from "../../packages/payroll/src/index";

const outDir = resolve(process.cwd(), "artifacts/qa/hr-mobile-phase3/docs");

function assertValidPdf(buf: Buffer, label: string) {
  expect(buf.length, `${label} is unexpectedly tiny`).toBeGreaterThan(800);
  expect(buf.subarray(0, 5).toString("utf8"), `${label} missing %PDF- header`).toBe("%PDF-");
  const tail = buf.subarray(Math.max(0, buf.length - 64)).toString("latin1");
  expect(tail, `${label} missing %%EOF trailer`).toContain("%%EOF");
  const text = buf.toString("latin1");
  expect(text, `${label} contains raw undefined token`).not.toContain("(undefined)");
  expect(text, `${label} contains raw NaN token`).not.toContain("(NaN)");
}

describe("HR Phase 3 fictional PDF document generation & structural verification", () => {
  it("generates all 6 fictional HR PDFs cleanly and writes evidence artifacts", async () => {
    await mkdir(outDir, { recursive: true });

    // 1. Fictional Payslip PDF (exact Scenario E: 25,000 + 5,000 + 2,000 - 2,500 = 29,500)
    const payslipSnap = buildPayslipSnapshot({
      schoolName: "Sunrise Public School (QA Demo)",
      schoolAddress: "Sector 12, Demo City",
      branchName: "Main Campus",
      payslipNumber: "PAY-QA-202612-0001",
      periodLabel: "December 2026",
      payDateIso: "2027-01-05",
      employeeCode: "EMP-QA-1001",
      employeeName: "Rohan Kulkarni (Fictional)",
      departmentName: "Mathematics",
      designationName: "Senior Teacher",
      currency: "INR",
      payableUnits: 30,
      denominatorUnits: 30,
      earnings: [
        { code: "BASIC", name: "Basic Salary", amountMinor: 2_500_000n },
        { code: "ALLOW", name: "Configured Allowance", amountMinor: 500_000n },
        { code: "BONUS", name: "Approved Bonus", amountMinor: 200_000n },
      ],
      deductions: [{ code: "DED", name: "Configured Deductions", amountMinor: 250_000n }],
      employerContributions: [],
      grossEarningsMinor: 3_200_000n,
      totalDeductionsMinor: 250_000n,
      netSalaryMinor: 2_950_000n,
      paymentStatus: "PAID",
      paidDateIso: "2027-01-05",
    });
    const payslipPdf = await renderPayslipPdfBuffer(payslipSnap);
    assertValidPdf(payslipPdf, "fictional-payslip.pdf");
    await writeFile(resolve(outDir, "fictional-payslip.pdf"), payslipPdf);

    // 2. Portrait Employee ID Card PDF
    const idPortrait = await generateEmployeeIdCardsPdf(
      [
        {
          cardNumber: "ID-QA-0001",
          employeeName: "Meera Nair (Fictional)",
          employeeCode: "EMP-QA-1002",
          designationName: "Science Teacher",
          departmentName: "Science",
          branchName: "Main Campus",
          schoolName: "Sunrise Public School (QA)",
          schoolCode: "SPS-DEMO-001",
          emergencyPhone: "+91 0000000001",
          qrVerifyUrl: "https://example.invalid/verify/id-card?ref=QA0001",
          qrReferenceCode: "QA0001",
          issuedAt: "2026-12-21",
          expiresAt: "2027-03-31",
        },
      ],
      { orientation: "PORTRAIT", includeQrCode: true, primaryColorHex: "#4F46E5" },
    );
    assertValidPdf(idPortrait, "fictional-employee-id-portrait.pdf");
    await writeFile(resolve(outDir, "fictional-employee-id-portrait.pdf"), idPortrait);

    // 3. Landscape Employee ID Card PDF
    const idLandscape = await generateEmployeeIdCardsPdf(
      [
        {
          cardNumber: "ID-QA-0002",
          employeeName: "Vikram Rao (Fictional)",
          employeeCode: "EMP-QA-1003",
          designationName: "Librarian",
          departmentName: "Library",
          branchName: "Main Campus",
          schoolName: "Sunrise Public School (QA)",
          schoolCode: "SPS-DEMO-001",
          emergencyPhone: null,
          qrVerifyUrl: "https://example.invalid/verify/id-card?ref=QA0002",
          qrReferenceCode: "QA0002",
          issuedAt: "2026-12-21",
          expiresAt: "2027-03-31",
        },
      ],
      { orientation: "LANDSCAPE", includeQrCode: true, primaryColorHex: "#0F766E" },
    );
    assertValidPdf(idLandscape, "fictional-employee-id-landscape.pdf");
    await writeFile(resolve(outDir, "fictional-employee-id-landscape.pdf"), idLandscape);

    // 4. Experience Certificate PDF
    const certPdf = await generateEmployeeCertificatePdf({
      certificateNumber: "CERT-QA-2026-001",
      certificateType: "EXPERIENCE_CERTIFICATE",
      schoolName: "Sunrise Public School (QA Demo)",
      schoolCode: "SPS-DEMO-001",
      branchName: "Main Campus",
      employeeName: "Asha Singh (Fictional)",
      employeeCode: "EMP-QA-1004",
      designationName: "Senior Lecturer",
      departmentName: "English",
      joiningDate: "2022-04-01",
      lastWorkingDate: "2026-12-21",
      issuedDate: "2026-12-21",
      signatoryName: "Dr. Kavita Sharma",
      signatoryTitle: "Principal",
      remarks: "Issued strictly for isolated QA layout verification.",
    });
    assertValidPdf(certPdf, "fictional-experience-certificate.pdf");
    await writeFile(resolve(outDir, "fictional-experience-certificate.pdf"), certPdf);

    // 5. Offer Letter PDF
    const offerPdf = await generateOfferLetterPdf({
      offerNumber: "OFF-QA-2026-001",
      schoolName: "Sunrise Public School (QA Demo)",
      schoolCode: "SPS-DEMO-001",
      branchName: "Main Campus",
      candidateName: "Ananya Joshi (Fictional)",
      positionTitle: "Mathematics Teacher",
      departmentName: "Mathematics",
      employmentType: "PERMANENT",
      proposedJoiningDate: "2027-01-15",
      validUntilDate: "2027-01-05",
      annualGrossMinor: "38400000",
      currency: "INR",
      probationMonths: 6,
      signatoryName: "Neha HR (Fictional)",
      signatoryTitle: "HR Manager",
    });
    assertValidPdf(offerPdf, "fictional-offer-letter.pdf");
    await writeFile(resolve(outDir, "fictional-offer-letter.pdf"), offerPdf);

    // 6. Attendance Register PDF
    const attPdf = await generateAttendancePdf({
      schoolName: "Sunrise Public School (QA Demo)",
      branchName: "Main Campus",
      sessionOrPeriodLabel: "December 2026",
      reportTitle: "Employee Attendance Register (QA)",
      reportKind: "EMPLOYEE_REGISTER",
      policySummary: "Standard Shift Policy (Grace 10m)",
      reportStatus: "FINALIZED",
      generatedAt: "2026-12-21T12:00:00Z",
      rows: [
        {
          identifierCode: "EMP-QA-1001",
          displayName: "Rohan Kulkarni",
          dateOrPeriodLabel: "2026-12",
          statusLabel: "FINALIZED",
          metricsSummary: "22 Present / 2 Paid Leave / 0 Unpaid",
        },
      ],
    });
    assertValidPdf(attPdf.buffer, "fictional-attendance-register.pdf");
    await writeFile(resolve(outDir, "fictional-attendance-register.pdf"), attPdf.buffer);

    // 7. Workforce Summary PDF
    const reportPdf = await generateHrReportPdf({
      title: "HR Workforce Summary (QA Demo)",
      schoolName: "Sunrise Public School (QA Demo)",
      generatedAt: "2026-12-21",
      columns: ["Department", "Employees", "Status"],
      rows: [
        ["Academics", "28", "ACTIVE"],
        ["Library", "2", "ACTIVE"],
      ],
    });
    assertValidPdf(reportPdf, "fictional-hr-report.pdf");
    await writeFile(resolve(outDir, "fictional-hr-report.pdf"), reportPdf);

    await writeFile(
      resolve(outDir, "pdf-manifest.json"),
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          files: [
            { name: "fictional-payslip.pdf", bytes: payslipPdf.length },
            { name: "fictional-employee-id-portrait.pdf", bytes: idPortrait.length },
            { name: "fictional-employee-id-landscape.pdf", bytes: idLandscape.length },
            { name: "fictional-experience-certificate.pdf", bytes: certPdf.length },
            { name: "fictional-offer-letter.pdf", bytes: offerPdf.length },
            { name: "fictional-attendance-register.pdf", bytes: attPdf.buffer.length },
            { name: "fictional-hr-report.pdf", bytes: reportPdf.length },
          ],
        },
        null,
        2,
      ),
    );
  });
});
