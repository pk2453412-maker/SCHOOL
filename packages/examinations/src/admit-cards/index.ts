import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import PDFDocument from "pdfkit";

export interface AdmitCardRenderData {
  schoolName: string;
  branchName: string;
  academicSessionName: string;
  examName: string;
  cardNumber: string;
  studentName: string;
  admissionNumber: string;
  examRollNumber: string;
  className: string;
  sectionName: string | null;
  roomSummary: string | null;
  instructions: string;
  subjects: ReadonlyArray<{
    subjectCode: string;
    subjectName: string;
    examDateIso: string;
    timeSlot: string;
    roomName: string | null;
  }>;
}

/** Generates minimal non-PII HMAC verification hash for ExaminationAdmitCard QR checks. */
export function createAdmitCardQrHash(input: {
  schoolId: string;
  cardNumber: string;
  issuedDateIso: string;
  secret: string;
}): string {
  return createHmac("sha256", input.secret)
    .update(`${input.schoolId}:${input.cardNumber}:${input.issuedDateIso.slice(0, 10)}`)
    .digest("hex");
}

export function verifyAdmitCardQrHash(input: {
  schoolId: string;
  cardNumber: string;
  issuedDateIso: string;
  digest: string;
  secret: string;
}): boolean {
  const expected = createAdmitCardQrHash(input);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(input.digest.trim().toLowerCase(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Renders an A4 private PDF Examination Admit Card via pdfkit. */
export async function renderAdmitCardPdfBuffer(data: AdmitCardRenderData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 36 });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fontSize(16).text(data.schoolName, { align: "center" });
    doc.fontSize(10).text(`${data.branchName} • Session ${data.academicSessionName}`, { align: "center" });
    doc.moveDown(0.3);
    doc.fontSize(13).text(`ADMIT CARD — ${data.examName}`, { align: "center" });
    doc.moveDown(0.8);

    doc.fontSize(10);
    doc.text(`Admit Card No: ${data.cardNumber}`);
    doc.text(`Candidate Name: ${data.studentName}`);
    doc.text(`Admission No: ${data.admissionNumber}    |    Exam Roll No: ${data.examRollNumber}`);
    doc.text(`Class & Section: ${data.className}${data.sectionName ? ` - ${data.sectionName}` : ""}`);
    if (data.roomSummary) doc.text(`Allocated Hall: ${data.roomSummary}`);
    doc.moveDown(0.6);

    doc.fontSize(10).text("Examination Timetable:", { underline: true });
    doc.moveDown(0.3);
    for (const s of data.subjects) {
      doc.fontSize(9).text(`${s.examDateIso}  |  ${s.timeSlot}  |  ${s.subjectCode} - ${s.subjectName}${s.roomName ? ` (${s.roomName})` : ""}`);
    }

    doc.moveDown(0.8);
    doc.fontSize(8.5).text(`Instructions: ${data.instructions}`);
    doc.moveDown(1.2);
    doc.fontSize(9).text("Controller of Examinations                    Principal Signature", { align: "right" });
    doc.end();
  });
}

export function hashSnapshotObject(payload: unknown): string {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}
