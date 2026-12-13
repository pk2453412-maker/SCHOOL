import PDFDocument from "pdfkit";
import { buildXlsxBuffer, serializeCsvTable } from "@arclivo/students/imports";
import { sanitizeSpreadsheetCell } from "@arclivo/students/policies";

export interface ReportExportPayload {
  schoolName: string;
  schoolCode?: string;
  reportTitle: string;
  generatedByName: string;
  generatedAtIso?: string;
  freshnessLabel: string;
  appliedFiltersSummary: string;
  headers: string[];
  rows: Array<Array<string | number | boolean | null | undefined>>;
  orientation?: "portrait" | "landscape";
  confidentialityLabel?: string;
}

export function generateCsvExportBuffer(payload: ReportExportPayload): Buffer {
  const safeHeaders = payload.headers.map((h) => sanitizeSpreadsheetCell(h));
  const csvBody = serializeCsvTable(safeHeaders, payload.rows);
  const metadataLines = [
    `# School: ${sanitizeSpreadsheetCell(payload.schoolName)}`,
    `# Report: ${sanitizeSpreadsheetCell(payload.reportTitle)}`,
    `# Freshness: ${sanitizeSpreadsheetCell(payload.freshnessLabel)}`,
    `# Filters: ${sanitizeSpreadsheetCell(payload.appliedFiltersSummary)}`,
    `# Generated At: ${sanitizeSpreadsheetCell(payload.generatedAtIso ?? new Date().toISOString())}`,
  ].join("\r\n");
  // UTF-8 BOM guarantees clean Excel rendering for Unicode INR/diacritics without formula activation
  return Buffer.from(`\uFEFF${metadataLines}\r\n${csvBody}`, "utf8");
}

export function generateExcelExportBuffer(payload: ReportExportPayload): Buffer {
  const safeRows: Array<Array<string | number | boolean | null | undefined>> = [
    ["School", payload.schoolName, "Report", payload.reportTitle],
    ["Generated At", payload.generatedAtIso ?? new Date().toISOString(), "Freshness", payload.freshnessLabel],
    ["Filters Applied", payload.appliedFiltersSummary, "Confidentiality", payload.confidentialityLabel ?? "SCHOOL_INTERNAL"],
    [],
    payload.headers.map((h) => sanitizeSpreadsheetCell(h)),
    ...payload.rows.map((r) => r.map((cell) => sanitizeSpreadsheetCell(cell))),
  ];
  return buildXlsxBuffer(payload.reportTitle, ["Column A", ...payload.headers.slice(1)], safeRows);
}

export async function generateBrandedReportPdfBuffer(payload: ReportExportPayload): Promise<Buffer> {
  const orientation = payload.orientation ?? (payload.headers.length > 6 ? "landscape" : "portrait");
  const doc = new PDFDocument({
    size: "A4",
    layout: orientation,
    margin: 36,
    info: {
      Title: payload.reportTitle,
      Author: payload.schoolName,
    },
  });

  const chunks: Buffer[] = [];
  const pdfDone = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer | Uint8Array) => chunks.push(Buffer.from(chunk)));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const left = doc.page.margins.left;
  const usableWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const generatedAt = payload.generatedAtIso ?? new Date().toISOString();

  doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(14).text(payload.schoolName, left, doc.y, { width: usableWidth });
  doc.fillColor("#1e293b").font("Helvetica-Bold").fontSize(11).text(payload.reportTitle, left, doc.y + 2, { width: usableWidth });
  doc.fillColor("#475569").font("Helvetica").fontSize(8.5).text(
    `Generated: ${generatedAt}  |  By: ${payload.generatedByName}  |  Freshness: ${payload.freshnessLabel}`,
    left,
    doc.y + 2,
    { width: usableWidth },
  );
  doc.text(`Filters: ${payload.appliedFiltersSummary}`, left, doc.y + 2, { width: usableWidth });
  doc.moveDown(0.5);

  const colCount = Math.max(payload.headers.length, 1);
  const colWidth = usableWidth / colCount;
  const rowHeight = 18;

  const drawHeaderRow = (yPos: number) => {
    doc.rect(left, yPos, usableWidth, rowHeight).fill("#e2e8f0");
    doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(8);
    payload.headers.forEach((h, i) => {
      doc.text(String(h).slice(0, 28), left + i * colWidth + 4, yPos + 5, {
        width: colWidth - 8,
        ellipsis: true,
      });
    });
  };

  drawHeaderRow(doc.y);
  let y = doc.y + rowHeight;

  for (const row of payload.rows) {
    if (y + rowHeight > doc.page.height - doc.page.margins.bottom - 24) {
      doc.addPage({ size: "A4", layout: orientation, margin: 36 });
      y = doc.page.margins.top;
      drawHeaderRow(y);
      y += rowHeight;
    }
    doc.fillColor("#1e293b").font("Helvetica").fontSize(8);
    payload.headers.forEach((_, idx) => {
      const val = row[idx];
      const text = val === null || val === undefined || val === "" ? "—" : String(val);
      doc.text(text.slice(0, 34), left + idx * colWidth + 4, y + 4, {
        width: colWidth - 8,
        ellipsis: true,
      });
    });
    y += rowHeight;
  }

  doc.fillColor("#64748b").font("Helvetica").fontSize(7.5).text(
    `${payload.confidentialityLabel ?? "CONFIDENTIAL — AUTHORIZED SCHOOL REPORT"}  |  Rows: ${payload.rows.length}`,
    left,
    doc.page.height - doc.page.margins.bottom - 12,
    { width: usableWidth, align: "center" },
  );

  doc.end();
  return pdfDone;
}
