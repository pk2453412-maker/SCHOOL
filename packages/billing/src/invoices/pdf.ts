import "server-only";
import PDFDocument from "pdfkit";

export interface InvoicePdfSnapshot {
  documentKind: "INVOICE" | "RECEIPT" | "CREDIT_NOTE";
  documentNumber: string;
  supplierName: string;
  supplierAddress?: string;
  supplierGstin?: string;
  customerName: string;
  customerAddress?: string;
  customerGstin?: string;
  issueDate: string;
  currency: string;
  items: ReadonlyArray<{
    description: string;
    quantity: number;
    unitMinor: string;
    lineMinor: string;
  }>;
  subtotalMinor: string;
  discountMinor: string;
  taxMinor: string;
  totalMinor: string;
  paidMinor?: string;
  notes?: string;
}

export async function generateBillingPdf(snapshot: InvoicePdfSnapshot): Promise<Buffer> {
  if (!snapshot.documentNumber.trim() || !snapshot.supplierName.trim() || !snapshot.customerName.trim()) {
    throw new TypeError("PDF document identity is incomplete");
  }
  if (!/^[A-Z]{3}$/.test(snapshot.currency)) throw new TypeError("PDF currency must be uppercase");
  const major = (minor: string) => {
    if (!/^(0|[1-9]\d*)$/.test(minor)) throw new RangeError("PDF financial amount is invalid");
    const fractionDigits = new Intl.NumberFormat("en", { style: "currency", currency: snapshot.currency })
      .resolvedOptions().maximumFractionDigits ?? 2;
    const scale = 10n ** BigInt(fractionDigits);
    const amount = BigInt(minor);
    const fraction = fractionDigits ? "." + (amount % scale).toString().padStart(fractionDigits, "0") : "";
    return snapshot.currency + " " + (amount / scale).toString() + fraction;
  };

  return new Promise<Buffer>((resolve, reject) => {
    const document = new PDFDocument({ size: "A4", margin: 48, info: { Title: `${snapshot.documentKind} ${snapshot.documentNumber}` } });
    const chunks: Buffer[] = [];
    document.on("data", (chunk: Buffer) => chunks.push(chunk));
    document.on("end", () => resolve(Buffer.concat(chunks)));
    document.on("error", reject);

    document.fontSize(20).text(snapshot.supplierName);
    if (snapshot.supplierAddress) document.moveDown(0.25).fontSize(9).text(snapshot.supplierAddress);
    if (snapshot.supplierGstin) document.fontSize(9).text(`GSTIN: ${snapshot.supplierGstin}`);
    document.moveDown().fontSize(16).text(snapshot.documentKind);
    document.fontSize(10).text(`Number: ${snapshot.documentNumber}`);
    document.text(`Issue date: ${snapshot.issueDate}`);
    document.moveDown().fontSize(12).text("Bill to");
    document.fontSize(10).text(snapshot.customerName);
    if (snapshot.customerAddress) document.text(snapshot.customerAddress);
    if (snapshot.customerGstin) document.text(`GSTIN: ${snapshot.customerGstin}`);

    document.moveDown();
    document.fontSize(9).text("Description", 48, document.y, { continued: true, width: 300 });
    document.text("Qty", { continued: true, width: 50 });
    document.text("Unit", { continued: true, width: 90 });
    document.text("Amount");
    for (const item of snapshot.items) {
      if (!item.description.trim() || !Number.isSafeInteger(item.quantity) || item.quantity < 1) {
        reject(new RangeError("PDF invoice line is invalid"));
        document.end();
        return;
      }
      document.text(item.description, 48, document.y, { continued: true, width: 300 });
      document.text(String(item.quantity), { continued: true, width: 50 });
      document.text(major(item.unitMinor), { continued: true, width: 90 });
      document.text(major(item.lineMinor));
    }

    document.moveDown();
    document.text(`Subtotal: ${major(snapshot.subtotalMinor)}`);
    document.text(`Discount: ${major(snapshot.discountMinor)}`);
    document.text(`Tax: ${major(snapshot.taxMinor)}`);
    document.text(`Total: ${major(snapshot.totalMinor)}`, { underline: true });
    if (snapshot.paidMinor !== undefined) document.text(`Paid: ${major(snapshot.paidMinor)}`);
    if (snapshot.notes) document.moveDown().fontSize(8).text(snapshot.notes);
    document.end();
  });
}
