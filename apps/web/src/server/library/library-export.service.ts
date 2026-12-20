import "server-only";
import PDFDocument from "pdfkit";
import { neutralizeCsvCell } from "@arclivo/library/catalog";

export function buildLibraryCsvBuffer(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): Buffer {
  const lines = [
    headers.map(neutralizeCsvCell).join(","),
    ...rows.map((row) => row.map(neutralizeCsvCell).join(",")),
  ];
  // UTF-8 BOM ensures Excel opens Hindi/Devanagari titles cleanly.
  return Buffer.from(`\uFEFF${lines.join("\r\n")}\r\n`, "utf-8");
}

export async function buildLibraryReportPdf(input: {
  schoolName: string;
  reportTitle: string;
  filterSummary: string;
  headers: string[];
  rows: Array<Array<string | number | null | undefined>>;
  summaryMetrics?: Array<{ label: string; value: string }>;
}): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 40,
      info: {
        Title: input.reportTitle,
        Producer: "Arclivo School Cloud — Library Desk",
      },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Header
    doc.font("Helvetica-Bold").fontSize(11).fillColor("#1f5c43").text(input.schoolName);
    doc.font("Helvetica-Bold").fontSize(18).fillColor("#18221e").text(input.reportTitle);
    doc.moveDown(0.2);
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#58665f")
      .text(`${input.filterSummary} · Generated ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`);
    doc.moveDown(0.8);

    // Summary metrics row
    if (input.summaryMetrics && input.summaryMetrics.length > 0) {
      const boxW = (doc.page.width - 80) / Math.min(4, input.summaryMetrics.length);
      const startY = doc.y;
      input.summaryMetrics.slice(0, 4).forEach((m, idx) => {
        const bx = 40 + idx * boxW;
        doc.save().strokeColor("#dfe4df").roundedRect(bx + (idx > 0 ? 4 : 0), startY, boxW - 6, 40, 4).stroke().restore();
        doc.font("Helvetica").fontSize(8).fillColor("#58665f").text(m.label, bx + 10, startY + 7, { width: boxW - 20 });
        doc.font("Helvetica-Bold").fontSize(13).fillColor("#18221e").text(m.value, bx + 10, startY + 19, { width: boxW - 20 });
      });
      doc.y = startY + 56;
    }

    // Simple clean table
    const tableW = doc.page.width - 80;
    const colCount = Math.max(1, input.headers.length);
    const colW = tableW / colCount;

    const drawHeaderRow = () => {
      const y = doc.y;
      doc.save().fillColor("#edf2ef").rect(40, y, tableW, 20).fill().restore();
      input.headers.forEach((h, i) => {
        doc
          .font("Helvetica-Bold")
          .fontSize(8)
          .fillColor("#18221e")
          .text(h, 44 + i * colW, y + 6, { width: colW - 8, lineBreak: false, ellipsis: true });
      });
      doc.y = y + 22;
    };

    drawHeaderRow();
    for (const row of input.rows) {
      if (doc.y > doc.page.height - 60) {
        doc.addPage();
        drawHeaderRow();
      }
      const y = doc.y;
      row.forEach((cell, i) => {
        doc
          .font("Helvetica")
          .fontSize(8)
          .fillColor("#24302b")
          .text(String(cell ?? "—"), 44 + i * colW, y + 3, {
            width: colW - 8,
            lineBreak: false,
            ellipsis: true,
          });
      });
      doc.save().strokeColor("#eaedea").lineWidth(0.5).moveTo(40, y + 16).lineTo(40 + tableW, y + 16).stroke().restore();
      doc.y = y + 18;
    }

    if (input.rows.length === 0) {
      doc.moveDown(1);
      doc.font("Helvetica").fontSize(9).fillColor("#58665f").text("No records matched the selected filters.");
    }

    doc.end();
  });
}
