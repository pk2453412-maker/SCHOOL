import { createHmac, timingSafeEqual } from "node:crypto";
import PDFDocument from "pdfkit";
import type { FeeReceiptSnapshotData } from "../types/index";
import { formatMinorUnits } from "../money";

export type { FeeReceiptSnapshotData };

export function buildFeeReceiptSnapshot(data: FeeReceiptSnapshotData): FeeReceiptSnapshotData {
  if (!data.receiptNumber.trim()) {
    throw new Error("Receipt number is required before creating receipt snapshot");
  }
  if (data.paymentAmountMinor <= 0n) {
    throw new RangeError("Fee receipt requires a verified positive payment amount");
  }
  return {
    ...data,
    breakdown: data.breakdown.map((line) => ({ ...line })),
    cancelled: Boolean(data.cancelled),
    reprintCount: data.reprintCount ?? 0,
  };
}

export interface MinimalReceiptVerificationToken {
  receiptNumber: string;
  issuedDate: string;
  amountFormatted: string;
  status: "VALID" | "CANCELLED";
  signature: string;
}

/**
 * Generates a minimal non-PII verification token safe for QR encoding.
 * Never embeds complete student ledgers, guardian contacts, or full balances.
 */
export function createReceiptQrPayload(input: {
  schoolId: string;
  receiptNumber: string;
  issuedAtIso: string;
  amountFormatted: string;
  cancelled: boolean;
  secret: string;
}): string {
  const status = input.cancelled ? "CANCELLED" : "VALID";
  const body = `${input.schoolId}:${input.receiptNumber}:${input.issuedAtIso.slice(0, 10)}:${status}`;
  const sig = createHmac("sha256", input.secret).update(body).digest("hex").slice(0, 16);
  return JSON.stringify({
    v: 1,
    r: input.receiptNumber,
    d: input.issuedAtIso.slice(0, 10),
    a: input.amountFormatted,
    s: status,
    sig,
  });
}

export function verifyReceiptQrSignature(input: {
  schoolId: string;
  receiptNumber: string;
  issuedDate: string;
  cancelled: boolean;
  signature: string;
  secret: string;
}): boolean {
  const status = input.cancelled ? "CANCELLED" : "VALID";
  const body = `${input.schoolId}:${input.receiptNumber}:${input.issuedDate.slice(0, 10)}:${status}`;
  const expected = createHmac("sha256", input.secret).update(body).digest("hex").slice(0, 16);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(input.signature, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function renderFeeReceiptPdfBuffer(
  snapshot: FeeReceiptSnapshotData,
  options: { layout?: "A4" | "COMPACT_80MM"; duplicate?: boolean } = {},
): Promise<Buffer> {
  const layout = options.layout ?? "A4";
  const isCompact = layout === "COMPACT_80MM";
  const doc = new PDFDocument(
    isCompact
      ? { size: [226, 480], margin: 14, info: { Title: `Receipt ${snapshot.receiptNumber}` } }
      : { size: "A4", margin: 42, info: { Title: `Fee Receipt ${snapshot.receiptNumber}` } },
  );

  const chunks: Buffer[] = [];
  const pdfPromise = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (c: Buffer | Uint8Array) => chunks.push(Buffer.from(c)));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const left = doc.page.margins.left;
  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  if (snapshot.cancelled) {
    doc.save();
    doc.fillColor("#b91c1c").font("Helvetica-Bold").fontSize(isCompact ? 14 : 26);
    doc.text("CANCELLED RECEIPT", left, doc.y, { align: "center", width });
    doc.restore();
    doc.moveDown(0.3);
  } else if (options.duplicate || (snapshot.reprintCount ?? 0) > 0) {
    doc.fillColor("#4338ca").font("Helvetica-Bold").fontSize(isCompact ? 8 : 10);
    doc.text("DUPLICATE RECEIPT COPY", { align: "right" });
  }

  doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(isCompact ? 11 : 16);
  doc.text(snapshot.schoolName, left, doc.y, { width });
  doc.fillColor("#475569").font("Helvetica").fontSize(isCompact ? 7 : 9);
  doc.text(`${snapshot.branchName} • ${snapshot.schoolAddress}`, { width });
  doc.moveDown(0.5);

  doc
    .moveTo(left, doc.y)
    .lineTo(left + width, doc.y)
    .strokeColor("#e2e8f0")
    .lineWidth(1)
    .stroke();
  doc.moveDown(0.5);

  doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(isCompact ? 9 : 11);
  doc.text(`Official Fee Receipt: ${snapshot.receiptNumber}`);
  doc.font("Helvetica").fontSize(isCompact ? 7.5 : 9.5).fillColor("#334155");
  doc.text(`Student: ${snapshot.studentName} (${snapshot.admissionNumber})`);
  doc.text(
    `Class / Session: ${snapshot.className}${snapshot.sectionName ? ` - ${snapshot.sectionName}` : ""} | ${snapshot.academicSessionName}`,
  );
  doc.text(`Payment Date: ${snapshot.paymentDateIso.slice(0, 10)} | Method: ${snapshot.paymentMethod}`);
  doc.text(`Reference: ${snapshot.paymentReference || "N/A"} | Collector: ${snapshot.collectorName}`);
  doc.moveDown(0.6);

  doc.font("Helvetica-Bold").fontSize(isCompact ? 8 : 10).fillColor("#0f172a").text("Fee Breakdown");
  doc.moveDown(0.2);

  for (const item of snapshot.breakdown) {
    const rowY = doc.y;
    doc.font("Helvetica").fontSize(isCompact ? 7.5 : 9.5).fillColor("#1e293b");
    doc.text(`${item.categoryName} (${item.categoryCode})`, left, rowY, { width: width * 0.65 });
    doc.text(formatMinorUnits(item.amountMinor, snapshot.currency, "code"), left + width * 0.65, rowY, {
      width: width * 0.35,
      align: "right",
    });
    doc.moveDown(0.25);
  }

  if (snapshot.unappliedCreditMinor > 0n) {
    const rowY = doc.y;
    doc.font("Helvetica").fontSize(isCompact ? 7.5 : 9.5).fillColor("#0f172a");
    doc.text("Advance Credit Balance Retained", left, rowY, { width: width * 0.65 });
    doc.text(
      formatMinorUnits(snapshot.unappliedCreditMinor, snapshot.currency, "code"),
      left + width * 0.65,
      rowY,
      { width: width * 0.35, align: "right" },
    );
    doc.moveDown(0.3);
  }

  doc
    .moveTo(left, doc.y)
    .lineTo(left + width, doc.y)
    .strokeColor("#cbd5e1")
    .lineWidth(1)
    .stroke();
  doc.moveDown(0.4);

  const totalY = doc.y;
  doc.font("Helvetica-Bold").fontSize(isCompact ? 9 : 11).fillColor("#0f172a");
  doc.text("Total Paid", left, totalY, { width: width * 0.6 });
  doc.text(
    formatMinorUnits(snapshot.paymentAmountMinor, snapshot.currency, "code"),
    left + width * 0.6,
    totalY,
    { width: width * 0.4, align: "right" },
  );
  doc.moveDown(0.35);

  const remY = doc.y;
  doc.font("Helvetica").fontSize(isCompact ? 7.5 : 9).fillColor("#475569");
  doc.text("Remaining Student Balance", left, remY, { width: width * 0.6 });
  doc.text(
    formatMinorUnits(snapshot.remainingBalanceMinor, snapshot.currency, "code"),
    left + width * 0.6,
    remY,
    { width: width * 0.4, align: "right" },
  );

  doc.moveDown(1.2);
  doc.fontSize(isCompact ? 6.5 : 8).fillColor("#64748b");
  doc.text("System-generated immutable Arclivo School Cloud financial receipt.", { align: "center", width });

  doc.end();
  return pdfPromise;
}

export interface GenericStructuredPdfOptions {
  title: string;
  subtitle: string;
  metadataRows: Array<{ label: string; value: string }>;
  sections: Array<{
    heading: string;
    rows: Array<{ label: string; value: string }>;
  }>;
  footerNote?: string;
}

export async function renderStructuredFinancePdfBuffer(input: GenericStructuredPdfOptions): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: 42, info: { Title: input.title } });
  const chunks: Buffer[] = [];
  const pdfPromise = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (c: Buffer | Uint8Array) => chunks.push(Buffer.from(c)));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const left = doc.page.margins.left;
  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(15).text(input.title, left, doc.y, { width });
  doc.fillColor("#475569").font("Helvetica").fontSize(9.5).text(input.subtitle, { width });
  doc.moveDown(0.6);

  for (const meta of input.metadataRows) {
    doc.fillColor("#334155").font("Helvetica").fontSize(9).text(`${meta.label}: ${meta.value}`, { width });
  }
  doc.moveDown(0.6);

  for (const section of input.sections) {
    doc.fillColor("#1e293b").font("Helvetica-Bold").fontSize(11).text(section.heading, left, doc.y, { width });
    doc.moveDown(0.25);
    for (const row of section.rows) {
      const y = doc.y;
      doc.fillColor("#1e293b").font("Helvetica").fontSize(9.5).text(row.label, left, y, { width: width * 0.65 });
      doc.text(row.value, left + width * 0.65, y, { width: width * 0.35, align: "right" });
      doc.moveDown(0.2);
    }
    doc.moveDown(0.45);
  }

  if (input.footerNote) {
    doc.moveDown(0.8);
    doc.fillColor("#64748b").font("Helvetica").fontSize(8).text(input.footerNote, left, doc.y, { align: "center", width });
  }

  doc.end();
  return pdfPromise;
}
