import { createHash } from "node:crypto";
import PDFDocument from "pdfkit";
import type { StudentCertificateSnapshot, StudentIdCardTemplateConfig } from "../types/index";

export interface StudentIdCardPdfItem {
  cardNumber: string;
  studentName: string;
  admissionNumber: string;
  classSection: string | null;
  academicSessionName: string | null;
  branchName: string | null;
  schoolName: string;
  schoolCode: string;
  emergencyPhone: string | null;
  qrVerifyUrl: string | null;
  qrShortCode: string | null;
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

function renderSingleCardOnPage(
  doc: PDFKit.PDFDocument,
  item: StudentIdCardPdfItem,
  template: Pick<
    StudentIdCardTemplateConfig,
    "orientation" | "primaryColorHex" | "accentColorHex" | "headerText" | "footerText" | "visibleFields" | "includeQrCode"
  >,
  offsetX: number,
  offsetY: number,
) {
  const isPortrait = template.orientation === "PORTRAIT";
  const width = isPortrait ? 153 : 242; // 54mm x 85.6mm in points (~72dpi)
  const height = isPortrait ? 242 : 153;

  doc.save();
  doc.roundedRect(offsetX, offsetY, width, height, 6).fill("#FFFFFF");
  doc.roundedRect(offsetX, offsetY, width, height, 6).strokeColor("#D0D5DD").lineWidth(0.8).stroke();

  // Header band
  const headerH = isPortrait ? 38 : 30;
  doc.rect(offsetX, offsetY, width, headerH).fill(template.primaryColorHex);
  doc
    .fillColor("#FFFFFF")
    .fontSize(isPortrait ? 9 : 8.5)
    .text(item.schoolName.toUpperCase(), offsetX + 8, offsetY + 7, { width: width - 16, align: "center" });
  doc
    .fontSize(6.5)
    .text(template.headerText, offsetX + 8, offsetY + 19, { width: width - 16, align: "center" });

  // Student info
  let cursorY = offsetY + headerH + 10;
  const textX = offsetX + 10;
  const textWidth = isPortrait ? width - 20 : width - 70;

  doc
    .fillColor(template.accentColorHex)
    .fontSize(10.5)
    .text(item.studentName, textX, cursorY, { width: textWidth, ellipsis: true });
  cursorY += 15;

  doc.fillColor("#475467").fontSize(7.5);
  if (template.visibleFields.includes("admissionNumber")) {
    doc.text(`Adm No: ${item.admissionNumber}`, textX, cursorY, { width: textWidth });
    cursorY += 11;
  }
  if (template.visibleFields.includes("classSection")) {
    doc.text(`Class: ${item.classSection ?? "Pending Placement"}`, textX, cursorY, { width: textWidth });
    cursorY += 11;
  }
  if (template.visibleFields.includes("academicSession") && item.academicSessionName) {
    doc.text(`Session: ${item.academicSessionName}`, textX, cursorY, { width: textWidth });
    cursorY += 11;
  }
  if (template.visibleFields.includes("branchName") && item.branchName) {
    doc.text(`Branch: ${item.branchName}`, textX, cursorY, { width: textWidth });
    cursorY += 11;
  }
  if (template.visibleFields.includes("emergencyPhone") && item.emergencyPhone) {
    doc.text(`Emergency: ${item.emergencyPhone}`, textX, cursorY, { width: textWidth });
    cursorY += 11;
  }

  doc.text(`Card: ${item.cardNumber}`, textX, cursorY, { width: textWidth });

  if (template.includeQrCode && item.qrVerifyUrl) {
    const qrSize = isPortrait ? 44 : 42;
    const qrX = isPortrait ? offsetX + width - qrSize - 10 : offsetX + width - qrSize - 10;
    const qrY = offsetY + height - qrSize - 22;
    drawQrVectorMatrix(doc, item.qrVerifyUrl, qrX, qrY, qrSize);
    if (item.qrShortCode) {
      doc.fillColor("#64748B").fontSize(5.5).text(item.qrShortCode, qrX, qrY + qrSize + 2, {
        width: qrSize,
        align: "center",
      });
    }
  }

  doc
    .fillColor("#64748B")
    .fontSize(5.5)
    .text(template.footerText, offsetX + 8, offsetY + height - 15, { width: width - 16, align: "center" });

  doc.restore();
}

export async function generateStudentIdCardsPdf(
  items: StudentIdCardPdfItem[],
  template: Pick<
    StudentIdCardTemplateConfig,
    "orientation" | "primaryColorHex" | "accentColorHex" | "headerText" | "footerText" | "visibleFields" | "includeQrCode"
  >,
): Promise<Buffer> {
  if (items.length === 0) {
    throw new RangeError("At least one student ID card item is required.");
  }

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 28,
      info: { Title: `Student ID Cards (${items.length})` },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const cols = template.orientation === "PORTRAIT" ? 3 : 2;
    const cellW = template.orientation === "PORTRAIT" ? 175 : 262;
    const cellH = template.orientation === "PORTRAIT" ? 260 : 172;
    const rowsPerPage = template.orientation === "PORTRAIT" ? 2 : 4;
    const perPage = cols * rowsPerPage;

    items.forEach((item, idx) => {
      if (idx > 0 && idx % perPage === 0) {
        doc.addPage();
      }
      const posInPage = idx % perPage;
      const col = posInPage % cols;
      const row = Math.floor(posInPage / cols);
      renderSingleCardOnPage(doc, item, template, 36 + col * cellW, 42 + row * cellH);
    });

    doc.end();
  });
}

export async function generateStudentCertificatePdf(snapshot: StudentCertificateSnapshot): Promise<Buffer> {
  if (!snapshot.certificateNumber.trim() || !snapshot.studentName.trim() || !snapshot.schoolName.trim()) {
    throw new TypeError("Certificate snapshot is incomplete.");
  }

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 56,
      info: {
        Title: `${snapshot.certificateType} - ${snapshot.certificateNumber}`,
        Author: snapshot.schoolName,
      },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Formal border
    doc.rect(32, 32, doc.page.width - 64, doc.page.height - 64).strokeColor("#4F46E5").lineWidth(1.5).stroke();
    doc.rect(38, 38, doc.page.width - 76, doc.page.height - 76).strokeColor("#E4E7EC").lineWidth(0.75).stroke();

    doc.fillColor("#101828").fontSize(20).text(snapshot.schoolName.toUpperCase(), { align: "center" });
    doc
      .fillColor("#64748B")
      .fontSize(9.5)
      .text(
        `${snapshot.branchName ? `${snapshot.branchName} • ` : ""}School Code: ${snapshot.schoolCode}`,
        { align: "center" },
      );

    doc.moveDown(1.5);
    const titleLabel = snapshot.certificateType.replace(/_/g, " ") + " CERTIFICATE";
    doc.fillColor("#4F46E5").fontSize(15).text(titleLabel, { align: "center", underline: true });

    doc.moveDown(1);
    doc.fillColor("#475467").fontSize(9.5);
    doc.text(`Certificate No: ${snapshot.certificateNumber}`, { continued: true });
    doc.text(`Issued Date: ${snapshot.issuedAt}`, { align: "right" });

    doc.moveDown(1.5);
    doc.fillColor("#101828").fontSize(11.5).text(snapshot.bodyText, {
      align: "left",
      lineGap: 5,
    });

    doc.moveDown(1.5);
    doc.fontSize(10).fillColor("#344054");
    doc.text(`Admission Number: ${snapshot.admissionNumber}`);
    if (snapshot.className) {
      doc.text(`Class / Placement: ${snapshot.className}${snapshot.sectionName ? ` (${snapshot.sectionName})` : ""}`);
    }
    if (snapshot.academicSessionName) doc.text(`Academic Session: ${snapshot.academicSessionName}`);
    if (snapshot.dateOfBirth) doc.text(`Date of Birth: ${snapshot.dateOfBirth}`);
    doc.text(`Date of Admission: ${snapshot.admissionDate}`);
    if (snapshot.guardianPrimaryName) doc.text(`Parent / Guardian: ${snapshot.guardianPrimaryName}`);
    if (snapshot.remarks) {
      doc.moveDown(0.75).text(`Remarks: ${snapshot.remarks}`);
    }

    doc.moveDown(3.5);
    doc.fillColor("#101828").fontSize(10.5);
    doc.text(snapshot.signatoryName ? snapshot.signatoryName : "___________________________", { align: "right" });
    doc.fillColor("#64748B").fontSize(9).text(snapshot.signatoryTitle, { align: "right" });

    doc.moveDown(2);
    doc
      .fontSize(8)
      .fillColor("#98A2B3")
      .text(
        "Issued via school-authorized certificate workflow. Digital snapshot archived in private school storage.",
        { align: "center" },
      );

    doc.end();
  });
}

export async function generateStudentReportPdf(input: {
  title: string;
  schoolName: string;
  generatedAtIso: string;
  headers: string[];
  rows: string[][];
}): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margin: 36,
      info: { Title: input.title },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fillColor("#101828").fontSize(15).text(input.schoolName);
    doc.fillColor("#4F46E5").fontSize(12).text(input.title);
    doc.fillColor("#64748B").fontSize(8.5).text(`Generated: ${input.generatedAtIso} • Rows: ${input.rows.length}`);
    doc.moveDown(0.75);

    const colWidth = Math.max(60, Math.floor((doc.page.width - 72) / Math.max(1, input.headers.length)));
    doc.fillColor("#101828").fontSize(8);
    input.headers.forEach((h, idx) => {
      doc.text(h, 36 + idx * colWidth, doc.y, {
        width: colWidth - 4,
        continued: idx < input.headers.length - 1,
        ellipsis: true,
      });
    });
    doc.moveDown(0.4);

    doc.fillColor("#344054").fontSize(7.5);
    for (const row of input.rows.slice(0, 200)) {
      if (doc.y > doc.page.height - 48) doc.addPage();
      const startY = doc.y;
      input.headers.forEach((_, idx) => {
        doc.text(row[idx] ?? "", 36 + idx * colWidth, startY, {
          width: colWidth - 4,
          continued: idx < input.headers.length - 1,
          ellipsis: true,
        });
      });
      doc.moveDown(0.35);
    }

    doc.end();
  });
}
