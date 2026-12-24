import PDFDocument from "pdfkit";

export interface FinancialStatementPdfSnapshot {
  documentNumber: string;
  partnerName: string;
  from: string;
  to: string;
  openingBalanceMinor: string;
  closingBalanceMinor: string;
  rows: ReadonlyArray<{
    date: string;
    reference: string;
    type: string;
    school: string;
    signedMinor: string;
  }>;
}

function formatInr(minorText: string) {
  if (!/^-?(0|[1-9][0-9]*)$/.test(minorText)) throw new RangeError("Statement amount is invalid");
  const amount = BigInt(minorText);
  const sign = amount < 0n ? "-" : "";
  const absolute = amount < 0n ? -amount : amount;
  return `${sign}INR ${(absolute / 100n).toLocaleString("en-IN")}.${String(absolute % 100n).padStart(2, "0")}`;
}

export async function generateFinancialStatementPdf(snapshot: FinancialStatementPdfSnapshot): Promise<Buffer> {
  if (!snapshot.documentNumber.trim() || !snapshot.partnerName.trim()) throw new TypeError("Statement identity is incomplete");
  return new Promise<Buffer>((resolve, reject) => {
    const document = new PDFDocument({
      size: "A4",
      margin: 38,
      info: { Title: `Financial statement ${snapshot.documentNumber}` },
    });
    const chunks: Buffer[] = [];
    document.on("data", (chunk: Buffer) => chunks.push(chunk));
    document.on("end", () => resolve(Buffer.concat(chunks)));
    document.on("error", reject);

    const drawHeader = () => {
      document.fontSize(19).fillColor("#0f2747").text("Arclivo School Cloud");
      document.moveDown(0.2).fontSize(15).text("Sales Partner Financial Statement");
      document.moveDown(0.3).fontSize(9).fillColor("#475569");
      document.text(`Statement: ${snapshot.documentNumber}`);
      document.text(`Partner: ${snapshot.partnerName}`);
      document.text(`Period: ${snapshot.from} to ${snapshot.to}`);
      document.moveDown(0.6);
      document.fontSize(9).fillColor("#0f172a").text(`Opening balance: ${formatInr(snapshot.openingBalanceMinor)}`);
      document.text(`Closing balance: ${formatInr(snapshot.closingBalanceMinor)}`);
      document.moveDown(0.6);
      drawColumns();
    };
    const drawColumns = () => {
      document.fontSize(8).fillColor("#334155");
      document.text("Date", 38, document.y, { width: 66, continued: true });
      document.text("Transaction / School", { width: 225, continued: true });
      document.text("Reference", { width: 105, continued: true });
      document.text("Amount", { width: 100, align: "right" });
      document.moveDown(0.25).moveTo(38, document.y).lineTo(557, document.y).strokeColor("#cbd5e1").stroke();
      document.moveDown(0.35);
    };

    drawHeader();
    for (const row of snapshot.rows) {
      if (document.y > 755) {
        document.addPage();
        drawColumns();
      }
      const startY = document.y;
      document.fontSize(8).fillColor("#475569").text(row.date, 38, startY, { width: 66 });
      document.fillColor("#0f172a").text(row.type.replaceAll("_", " "), 104, startY, { width: 225 });
      document.fontSize(7).fillColor("#64748b").text(row.school || "Platform", 104, document.y, { width: 225, ellipsis: true });
      document.fontSize(7).fillColor("#475569").text(row.reference, 329, startY, { width: 105, ellipsis: true });
      document.fontSize(8).fillColor(row.signedMinor.startsWith("-") ? "#b91c1c" : "#047857")
        .text(formatInr(row.signedMinor), 434, startY, { width: 123, align: "right" });
      document.y = Math.max(document.y, startY + 25) + 5;
    }
    document.moveDown(0.4).fontSize(8).fillColor("#64748b")
      .text("Generated from partner financial ledger records. Future estimates are excluded.");
    document.end();
  });
}
