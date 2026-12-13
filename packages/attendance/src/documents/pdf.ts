import { createHash } from "node:crypto";
import PDFDocument from "pdfkit";

export interface AttendancePdfRow {
  identifierCode: string;
  displayName: string;
  dateOrPeriodLabel: string;
  statusLabel: string;
  metricsSummary: string;
  notes?: string | null;
}

export interface AttendancePdfPayload {
  schoolName: string;
  branchName: string;
  sessionOrPeriodLabel: string;
  reportTitle: string;
  reportKind: "CLASS_REGISTER" | "STUDENT_MONTHLY" | "EMPLOYEE_REGISTER" | "WORKING_HOURS" | "LEAVE_SUMMARY" | "FINALIZED_PAYROLL_STATEMENT";
  policySummary: string;
  reportStatus: "FINALIZED" | "PROVISIONAL";
  generatedAt: string;
  rows: AttendancePdfRow[];
}

export async function generateAttendancePdf(
  payload: AttendancePdfPayload,
): Promise<{ buffer: Buffer; snapshotHash: string }> {
  const snapshotHash = createHash("sha256")
    .update(JSON.stringify({
      title: payload.reportTitle,
      kind: payload.reportKind,
      period: payload.sessionOrPeriodLabel,
      status: payload.reportStatus,
      rows: payload.rows,
    }))
    .digest("hex");

  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 36 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", (err) => reject(err));

    doc.rect(36, 32, doc.page.width - 72, 54).fill("#4F46E5");
    doc.fillColor("#FFFFFF").fontSize(14).font("Helvetica-Bold").text(payload.schoolName, 48, 42);
    doc
      .fontSize(9.5)
      .font("Helvetica")
      .text(
        `${payload.branchName}  |  ${payload.sessionOrPeriodLabel}  |  Status: ${payload.reportStatus}  |  Policy: ${payload.policySummary}`,
        48,
        62,
      );

    doc.fillColor("#101828").fontSize(12).font("Helvetica-Bold").text(payload.reportTitle, 36, 98);
    doc
      .fillColor("#64748B")
      .fontSize(8.5)
      .font("Helvetica")
      .text(`Type: ${payload.reportKind}  |  Generated: ${payload.generatedAt}  |  Checksum: ${snapshotHash.slice(0, 12)}`, 36, 114);

    let y = 136;
    const drawHeader = () => {
      doc.rect(36, y, doc.page.width - 72, 22).fill("#F1F5F9").strokeColor("#CBD5E1").lineWidth(0.5).stroke();
      doc.fillColor("#0F172A").fontSize(8.5).font("Helvetica-Bold");
      doc.text("Code", 42, y + 6, { width: 90 });
      doc.text("Name", 136, y + 6, { width: 165 });
      doc.text("Date / Period", 304, y + 6, { width: 110 });
      doc.text("Status", 418, y + 6, { width: 110 });
      doc.text("Metrics Summary", 532, y + 6, { width: 145 });
      doc.text("Notes", 680, y + 6, { width: 90 });
      y += 22;
    };

    drawHeader();

    for (let i = 0; i < payload.rows.length; i += 1) {
      if (y > doc.page.height - 54) {
        doc.addPage({ size: "A4", layout: "landscape", margin: 36 });
        y = 36;
        drawHeader();
      }
      const r = payload.rows[i]!;
      doc
        .rect(36, y, doc.page.width - 72, 20)
        .fill(i % 2 === 0 ? "#FFFFFF" : "#F8FAFC")
        .strokeColor("#E2E8F0")
        .lineWidth(0.4)
        .stroke();

      doc.fillColor("#1E293B").fontSize(8).font("Helvetica");
      doc.text(r.identifierCode, 42, y + 5, { width: 90, ellipsis: true });
      doc.text(r.displayName, 136, y + 5, { width: 165, ellipsis: true });
      doc.text(r.dateOrPeriodLabel, 304, y + 5, { width: 110, ellipsis: true });
      doc.text(r.statusLabel, 418, y + 5, { width: 110, ellipsis: true });
      doc.text(r.metricsSummary, 532, y + 5, { width: 145, ellipsis: true });
      doc.text(r.notes ?? "", 680, y + 5, { width: 90, ellipsis: true });
      y += 20;
    }

    doc.end();
  });

  return { buffer, snapshotHash };
}
