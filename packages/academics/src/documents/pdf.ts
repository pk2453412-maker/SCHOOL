import { createHash } from "node:crypto";
import PDFDocument from "pdfkit";

export interface TimetablePdfSlotRow {
  weekdayLabel: string;
  startTime: string;
  endTime: string;
  periodLabel: string;
  subjectLabel: string;
  sectionOrGroupLabel: string;
  teacherLabel: string;
  roomLabel: string;
  notes?: string | null;
}

export interface TimetablePdfDocumentPayload {
  schoolName: string;
  branchName: string;
  sessionName: string;
  timetableTitle: string;
  versionNumber: number;
  effectiveRange: string;
  viewType: "CLASS_TIMETABLE" | "TEACHER_TIMETABLE" | "ROOM_TIMETABLE" | "BRANCH_MASTER" | "DAILY_SUBSTITUTE_SHEET";
  subjectTitle: string;
  rows: TimetablePdfSlotRow[];
  generatedAt: string;
}

export interface GeneratedAcademicPdfResult {
  buffer: Buffer;
  snapshotHash: string;
}

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function formatWeekdayShort(weekday: number): string {
  return WEEKDAY_NAMES[weekday] ?? `Day ${weekday}`;
}

export async function generateTimetablePdf(payload: TimetablePdfDocumentPayload): Promise<GeneratedAcademicPdfResult> {
  const snapshotHash = createHash("sha256")
    .update(JSON.stringify({
      title: payload.timetableTitle,
      version: payload.versionNumber,
      viewType: payload.viewType,
      subjectTitle: payload.subjectTitle,
      rows: payload.rows,
    }))
    .digest("hex");

  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 36 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", (err) => reject(err));

    // Header strip
    doc.rect(36, 32, doc.page.width - 72, 54).fill("#4F46E5");
    doc.fillColor("#FFFFFF").fontSize(14).font("Helvetica-Bold").text(payload.schoolName, 48, 42);
    doc
      .fontSize(9.5)
      .font("Helvetica")
      .text(
        `${payload.branchName}  |  Session: ${payload.sessionName}  |  ${payload.timetableTitle} (v${payload.versionNumber})  |  Effective: ${payload.effectiveRange}`,
        48,
        62,
      );

    doc.fillColor("#101828").fontSize(12).font("Helvetica-Bold").text(payload.subjectTitle, 36, 98);
    doc
      .fillColor("#64748B")
      .fontSize(8.5)
      .font("Helvetica")
      .text(`View: ${payload.viewType}  |  Generated: ${payload.generatedAt}  |  Checksum: ${snapshotHash.slice(0, 12)}`, 36, 114);

    let y = 136;
    const drawTableHeader = () => {
      doc.rect(36, y, doc.page.width - 72, 22).fill("#F1F5F9").strokeColor("#CBD5E1").lineWidth(0.5).stroke();
      doc.fillColor("#0F172A").fontSize(8.5).font("Helvetica-Bold");
      doc.text("Day", 42, y + 6, { width: 52 });
      doc.text("Time", 96, y + 6, { width: 78 });
      doc.text("Period", 176, y + 6, { width: 70 });
      doc.text("Subject", 248, y + 6, { width: 150 });
      doc.text("Class / Group", 400, y + 6, { width: 130 });
      doc.text("Teacher", 532, y + 6, { width: 130 });
      doc.text("Room", 664, y + 6, { width: 100 });
      y += 22;
    };

    drawTableHeader();

    for (let idx = 0; idx < payload.rows.length; idx += 1) {
      if (y > doc.page.height - 54) {
        doc.addPage({ size: "A4", layout: "landscape", margin: 36 });
        y = 36;
        drawTableHeader();
      }
      const row = payload.rows[idx]!;
      doc
        .rect(36, y, doc.page.width - 72, 20)
        .fill(idx % 2 === 0 ? "#FFFFFF" : "#F8FAFC")
        .strokeColor("#E2E8F0")
        .lineWidth(0.4)
        .stroke();

      doc.fillColor("#1E293B").fontSize(8).font("Helvetica");
      doc.text(row.weekdayLabel, 42, y + 5, { width: 52, ellipsis: true });
      doc.text(`${row.startTime}-${row.endTime}`, 96, y + 5, { width: 78, ellipsis: true });
      doc.text(row.periodLabel, 176, y + 5, { width: 70, ellipsis: true });
      doc.text(row.subjectLabel, 248, y + 5, { width: 150, ellipsis: true });
      doc.text(row.sectionOrGroupLabel, 400, y + 5, { width: 130, ellipsis: true });
      doc.text(row.teacherLabel, 532, y + 5, { width: 130, ellipsis: true });
      doc.text(row.roomLabel, 664, y + 5, { width: 100, ellipsis: true });
      y += 20;
    }

    doc.end();
  });

  return { buffer, snapshotHash };
}
