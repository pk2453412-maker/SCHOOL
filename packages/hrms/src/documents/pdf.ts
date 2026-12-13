import { createHash } from "node:crypto";
import PDFDocument from "pdfkit";
import type { EmployeeCertificateSnapshot, OfferLetterSnapshot } from "../types/index";

export interface EmployeeIdCardPdfItem {
  cardNumber: string;
  employeeName: string;
  employeeCode: string;
  designationName: string | null;
  departmentName: string | null;
  branchName: string | null;
  schoolName: string;
  schoolCode: string;
  emergencyPhone: string | null;
  qrVerifyUrl: string | null;
  qrReferenceCode: string | null;
  issuedAt: string;
  expiresAt: string | null;
}

function drawQrVectorMatrix(doc: PDFKit.PDFDocument, payload: string, x: number, y: number, size: number) {
  const hash = createHash("sha256").update(payload).digest();
  const grid = 15;
  const cell = size / grid;
  doc.save();
  doc.rect(x, y, size, size).fill("#FFFFFF").strokeColor("#101828").lineWidth(0.5).stroke();

  const isFinderCell = (r: number, c: number) =>
    (r < 4 && c < 4) || (r < 4 && c >= grid - 4) || (r >= grid - 4 && c < 4);

  for (let r = 0; r < grid; r += 1) {
    for (let c = 0; c < grid; c += 1) {
      let on = false;
      if (isFinderCell(r, c)) {
        const lr = r < 4 ? r : r - (grid - 4);
        const lc = c < 4 ? c : c - (grid - 4);
        on = lr === 0 || lr === 3 || lc === 0 || lc === 3 || (lr >= 1 && lr <= 2 && lc >= 1 && lc <= 2);
      } else {
        const bitIdx = (r * grid + c) % 256;
        const byteVal = hash[bitIdx >> 3]!;
        on = Boolean((byteVal >> (bitIdx & 7)) & 1);
      }
      if (on) {
        doc.rect(x + c * cell, y + r * cell, cell, cell).fill("#101828");
      }
    }
  }
  doc.restore();
}

function renderSingleEmployeeCard(
  doc: PDFKit.PDFDocument,
  item: EmployeeIdCardPdfItem,
  options: { orientation: "PORTRAIT" | "LANDSCAPE"; includeQrCode: boolean; primaryColorHex?: string },
  offsetX: number,
  offsetY: number,
) {
  const isPortrait = options.orientation === "PORTRAIT";
  const width = isPortrait ? 153 : 242;
  const height = isPortrait ? 242 : 153;
  const primary = options.primaryColorHex ?? "#4F46E5";

  doc.save();
  doc.roundedRect(offsetX, offsetY, width, height, 6).fill("#FFFFFF");
  doc.roundedRect(offsetX, offsetY, width, height, 6).strokeColor("#D0D5DD").lineWidth(0.8).stroke();

  const headerH = isPortrait ? 38 : 30;
  doc.rect(offsetX, offsetY, width, headerH).fill(primary);
  doc
    .fillColor("#FFFFFF")
    .fontSize(isPortrait ? 9 : 8.5)
    .text(item.schoolName.toUpperCase(), offsetX + 8, offsetY + 7, { width: width - 16, align: "center" });
  doc
    .fontSize(6.5)
    .text("EMPLOYEE IDENTITY CARD", offsetX + 8, offsetY + 19, { width: width - 16, align: "center" });

  const infoX = offsetX + 10;
  const infoY = offsetY + headerH + 10;
  const infoW = width - (options.includeQrCode ? 64 : 20);

  doc.fillColor("#101828").fontSize(10).text(item.employeeName, infoX, infoY, { width: infoW });
  doc.fillColor("#64748B").fontSize(7.5);
  let lineY = infoY + 18;
  doc.text(`Emp Code: ${item.employeeCode}`, infoX, lineY, { width: infoW });
  lineY += 11;
  if (item.designationName) {
    doc.text(`Designation: ${item.designationName}`, infoX, lineY, { width: infoW });
    lineY += 11;
  }
  if (item.departmentName) {
    doc.text(`Dept: ${item.departmentName}`, infoX, lineY, { width: infoW });
    lineY += 11;
  }
  if (item.branchName) {
    doc.text(`Branch: ${item.branchName}`, infoX, lineY, { width: infoW });
    lineY += 11;
  }
  if (item.emergencyPhone) {
    doc.text(`Emergency: ${item.emergencyPhone}`, infoX, lineY, { width: infoW });
  }

  if (options.includeQrCode && item.qrVerifyUrl) {
    drawQrVectorMatrix(doc, item.qrVerifyUrl, offsetX + width - 52, offsetY + height - 66, 42);
    if (item.qrReferenceCode) {
      doc.fillColor("#64748B").fontSize(5.5).text(item.qrReferenceCode, offsetX + width - 56, offsetY + height - 22, {
        width: 50,
        align: "center",
      });
    }
  }

  doc
    .fillColor("#64748B")
    .fontSize(6)
    .text(
      `Card: ${item.cardNumber}${item.expiresAt ? ` • Valid until ${item.expiresAt}` : ""}`,
      offsetX + 8,
      offsetY + height - 12,
      { width: width - 64 },
    );

  doc.restore();
}

export async function generateEmployeeIdCardsPdf(
  items: EmployeeIdCardPdfItem[],
  options: { orientation: "PORTRAIT" | "LANDSCAPE"; includeQrCode: boolean; primaryColorHex?: string },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 30 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const cols = options.orientation === "PORTRAIT" ? 3 : 2;
    const perPage = options.orientation === "PORTRAIT" ? 9 : 8;
    const stepX = options.orientation === "PORTRAIT" ? 175 : 265;
    const stepY = options.orientation === "PORTRAIT" ? 255 : 175;

    items.forEach((item, index) => {
      if (index > 0 && index % perPage === 0) {
        doc.addPage();
      }
      const pos = index % perPage;
      const col = pos % cols;
      const row = Math.floor(pos / cols);
      renderSingleEmployeeCard(doc, item, options, 34 + col * stepX, 34 + row * stepY);
    });

    doc.end();
  });
}

function formatOfferAmount(minor: string, currency: string): string {
  const num = BigInt(minor);
  const whole = num / 100n;
  const frac = (num % 100n).toString().padStart(2, "0");
  return `${currency} ${whole.toString()}.${frac}`;
}

export async function generateOfferLetterPdf(snapshot: OfferLetterSnapshot): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 56 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fillColor("#4F46E5").fontSize(18).text(snapshot.schoolName.toUpperCase(), { align: "center" });
    doc.fillColor("#64748B").fontSize(9).text(`School Code: ${snapshot.schoolCode}${snapshot.branchName ? ` • Branch: ${snapshot.branchName}` : ""}`, { align: "center" });
    doc.moveDown(1.5);

    doc.fillColor("#101828").fontSize(14).text("EMPLOYMENT OFFER LETTER", { align: "center", underline: true });
    doc.moveDown(1);

    doc.fontSize(10).fillColor("#475467").text(`Offer Reference: ${snapshot.offerNumber}`);
    doc.text(`Valid Until: ${snapshot.validUntilDate}`);
    doc.moveDown(1);

    doc.fillColor("#101828").fontSize(11).text(`Dear ${snapshot.candidateName},`);
    doc.moveDown(0.6);
    doc.text(
      `We are pleased to offer you the position of ${snapshot.positionTitle}` +
        `${snapshot.departmentName ? ` in the ${snapshot.departmentName} department` : ""} ` +
        `at ${snapshot.schoolName} (${snapshot.employmentType}).`,
      { lineGap: 4 },
    );
    doc.moveDown(0.8);
    doc.text(`Proposed Joining Date: ${snapshot.proposedJoiningDate}`);
    doc.text(`Probation Period: ${snapshot.probationMonths} months`);
    doc.text(`Annual Configured Gross Compensation: ${formatOfferAmount(snapshot.annualGrossMinor, snapshot.currency)} (Subject to review and onboarding completion)`);
    doc.moveDown(1.5);
    doc.fillColor("#64748B").fontSize(9).text("Note: This offer letter constitutes an immutable issued snapshot. Candidate acceptance is recorded separately after confirmation.");
    doc.moveDown(2);

    doc.fillColor("#101828").fontSize(10).text("Authorized School Signatory", { align: "right" });
    doc.text(snapshot.signatoryName, { align: "right" });
    doc.fillColor("#64748B").fontSize(9).text(snapshot.signatoryTitle, { align: "right" });

    doc.end();
  });
}

function buildCertificateNarrative(snapshot: EmployeeCertificateSnapshot): string {
  const dept = snapshot.departmentName ? ` in ${snapshot.departmentName}` : "";
  const desig = snapshot.designationName ?? "Staff Member";
  switch (snapshot.certificateType) {
    case "APPOINTMENT_LETTER":
      return `This letter formally records the appointment of ${snapshot.employeeName} (Employee Code: ${snapshot.employeeCode}) as ${desig}${dept} at ${snapshot.schoolName}, effective ${snapshot.joiningDate}.`;
    case "JOINING_LETTER":
      return `This is to confirm that ${snapshot.employeeName} (Employee Code: ${snapshot.employeeCode}) joined duty at ${snapshot.schoolName} as ${desig}${dept} on ${snapshot.joiningDate}.`;
    case "CONFIRMATION_LETTER":
      return `We confirm the successful completion of the probation/review period for ${snapshot.employeeName} (Employee Code: ${snapshot.employeeCode}) serving as ${desig}${dept}.`;
    case "EXPERIENCE_CERTIFICATE":
      return `This certifies that ${snapshot.employeeName} (Employee Code: ${snapshot.employeeCode}) served at ${snapshot.schoolName} as ${desig}${dept} from ${snapshot.joiningDate}${snapshot.lastWorkingDate ? ` until ${snapshot.lastWorkingDate}` : ""}.`;
    case "RELIEVING_LETTER":
      return `Following completion of exit clearance formalities, ${snapshot.employeeName} (Employee Code: ${snapshot.employeeCode}) has been relieved from duties as ${desig}${dept}${snapshot.lastWorkingDate ? ` effective ${snapshot.lastWorkingDate}` : ""}.`;
    case "PROMOTION_LETTER":
      return `This records the authorized promotion of ${snapshot.employeeName} (Employee Code: ${snapshot.employeeCode}) to ${desig}${dept} at ${snapshot.schoolName}.`;
    case "SALARY_REVISION_LETTER":
      return `This letter records the approved compensation structure revision for ${snapshot.employeeName} (Employee Code: ${snapshot.employeeCode}) serving as ${desig}${dept}. Detailed payroll calculations are processed separately.`;
    case "EMPLOYMENT_VERIFICATION":
      return `To whom it may concern: ${snapshot.employeeName} (Employee Code: ${snapshot.employeeCode}) is recorded at ${snapshot.schoolName} as ${desig}${dept} since ${snapshot.joiningDate}.`;
  }
}

export async function generateEmployeeCertificatePdf(snapshot: EmployeeCertificateSnapshot): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 56 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.rect(28, 28, 539, 786).strokeColor("#CBD5E1").lineWidth(1).stroke();
    doc.fillColor("#4F46E5").fontSize(18).text(snapshot.schoolName.toUpperCase(), { align: "center" });
    doc.fillColor("#64748B").fontSize(9).text(`School Code: ${snapshot.schoolCode}${snapshot.branchName ? ` • ${snapshot.branchName}` : ""}`, { align: "center" });
    doc.moveDown(1.5);

    doc.fillColor("#101828").fontSize(15).text(snapshot.certificateType.replace(/_/g, " "), { align: "center", underline: true });
    doc.moveDown(1);

    doc.fontSize(10).fillColor("#475467").text(`Document No: ${snapshot.certificateNumber}`, { continued: true });
    doc.text(`Date Issued: ${snapshot.issuedDate}`, { align: "right" });
    doc.moveDown(1.5);

    doc.fillColor("#101828").fontSize(12).text(buildCertificateNarrative(snapshot), { lineGap: 6 });
    if (snapshot.remarks) {
      doc.moveDown(1);
      doc.fillColor("#475467").fontSize(10).text(`Remarks: ${snapshot.remarks}`);
    }

    doc.moveDown(3);
    doc.fillColor("#101828").fontSize(10).text("Authorized Signatory", { align: "right" });
    doc.text(snapshot.signatoryName, { align: "right" });
    doc.fillColor("#64748B").fontSize(9).text(snapshot.signatoryTitle, { align: "right" });

    doc.end();
  });
}

export async function generateHrReportPdf(input: {
  title: string;
  schoolName: string;
  generatedAt: string;
  columns: string[];
  rows: string[][];
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 36 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fillColor("#4F46E5").fontSize(15).text(input.schoolName);
    doc.fillColor("#101828").fontSize(13).text(input.title);
    doc.fillColor("#64748B").fontSize(8.5).text(`Generated: ${input.generatedAt}`);
    doc.moveDown(1);

    const colWidth = Math.floor(760 / Math.max(1, input.columns.length));
    const startX = 36;
    let y = doc.y;

    doc.rect(startX, y, colWidth * input.columns.length, 20).fill("#EEF2FF");
    doc.fillColor("#101828").fontSize(8.5);
    input.columns.forEach((col, idx) => {
      doc.text(col, startX + idx * colWidth + 4, y + 6, { width: colWidth - 8, ellipsis: true });
    });
    y += 22;

    for (const row of input.rows.slice(0, 120)) {
      if (y > 530) {
        doc.addPage();
        y = 36;
      }
      doc.fillColor("#334155").fontSize(8);
      row.forEach((cell, idx) => {
        doc.text(cell ?? "", startX + idx * colWidth + 4, y + 3, { width: colWidth - 8, ellipsis: true });
      });
      y += 16;
    }

    doc.end();
  });
}
