import "server-only";
import PDFDocument from "pdfkit";
import {
  BARCODE_LABEL_PRESETS,
  encodeCode128B,
  getCode128Bars,
  type BarcodeLabelPresetId,
} from "@arclivo/library/barcode";

const MM_TO_PT = 72 / 25.4;

export interface BarcodeLabelItem {
  accessionNumber: string;
  barcode: string;
  title: string;
  libraryName: string;
  schoolName: string;
  rack: string | null;
  shelf: string | null;
}

export async function generateBarcodeLabelsPdf(input: {
  items: BarcodeLabelItem[];
  preset: BarcodeLabelPresetId;
  showTitle: boolean;
  showLocation: boolean;
}): Promise<Buffer> {
  const cfg = BARCODE_LABEL_PRESETS[input.preset];
  const isSingle = input.preset === "SINGLE";
  const pageWidthPt = isSingle ? 50 * MM_TO_PT : 210 * MM_TO_PT;
  const pageHeightPt = isSingle ? 25 * MM_TO_PT : 297 * MM_TO_PT;

  const marginPt = cfg.marginMm * MM_TO_PT;
  const gapXPt = cfg.gapXMm * MM_TO_PT;
  const gapYPt = cfg.gapYMm * MM_TO_PT;
  const usableW = pageWidthPt - marginPt * 2 - gapXPt * (cfg.cols - 1);
  const usableH = pageHeightPt - marginPt * 2 - gapYPt * (cfg.rows - 1);
  const cellW = usableW / cfg.cols;
  const cellH = usableH / cfg.rows;
  const perPage = cfg.cols * cfg.rows;

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: [pageWidthPt, pageHeightPt],
      margin: 0,
      autoFirstPage: true,
      info: {
        Title: "Arclivo Library Barcode Labels",
        Producer: "Arclivo School Cloud",
      },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    input.items.forEach((item, index) => {
      if (index > 0 && index % perPage === 0) {
        doc.addPage({ size: [pageWidthPt, pageHeightPt], margin: 0 });
      }
      const pageIndex = index % perPage;
      const col = pageIndex % cfg.cols;
      const row = Math.floor(pageIndex / cfg.cols);
      const x = marginPt + col * (cellW + gapXPt);
      const y = marginPt + row * (cellH + gapYPt);
      const pad = isSingle ? 4 : 6;

      // Subtle cut-guide border on A4 sheets
      if (!isSingle) {
        doc
          .save()
          .lineWidth(0.35)
          .strokeColor("#cbd5d0")
          .roundedRect(x, y, cellW, cellH, 3)
          .stroke()
          .restore();
      }

      // Header: library / school identity
      doc
        .font("Helvetica-Bold")
        .fontSize(isSingle ? 5.5 : 6.2)
        .fillColor("#18221e")
        .text(`${item.schoolName} · ${item.libraryName}`, x + pad, y + pad, {
          width: cellW - pad * 2,
          lineBreak: false,
          ellipsis: true,
        });

      let cursorY = y + pad + (isSingle ? 7 : 8.5);
      if (input.showTitle) {
        doc
          .font("Helvetica")
          .fontSize(isSingle ? 5.2 : 6)
          .fillColor("#4b5a53")
          .text(item.title, x + pad, cursorY, {
            width: cellW - pad * 2,
            lineBreak: false,
            ellipsis: true,
          });
        cursorY += isSingle ? 6.5 : 8;
      }

      // Crisp vector Code 128B bars (never stretched out of quiet zone)
      const encoded = encodeCode128B(item.barcode);
      const bars = getCode128Bars(encoded);
      const quietModules = 10;
      const maxBarcodeW = cellW - pad * 2;
      const moduleW = Math.max(0.45, Math.min(1.4, maxBarcodeW / (encoded.totalModules + quietModules * 2)));
      const symbolW = encoded.totalModules * moduleW;
      const barStartX = x + (cellW - symbolW) / 2;
      const footerReserve = input.showLocation && !isSingle ? 18 : 11;
      const barH = Math.max(14, Math.min(34, y + cellH - pad - footerReserve - cursorY));

      doc.save().fillColor("#000000");
      for (const bar of bars) {
        doc.rect(barStartX + bar.x * moduleW, cursorY, bar.width * moduleW, barH).fill();
      }
      doc.restore();

      const textY = cursorY + barH + 2;
      doc
        .font("Helvetica-Bold")
        .fontSize(isSingle ? 5.8 : 6.5)
        .fillColor("#111815")
        .text(`${item.barcode}  (${item.accessionNumber})`, x + pad, textY, {
          width: cellW - pad * 2,
          align: "center",
          lineBreak: false,
          ellipsis: true,
        });

      if (input.showLocation && !isSingle) {
        const loc = [item.rack, item.shelf].filter(Boolean).join(" / ");
        if (loc) {
          doc
            .font("Helvetica")
            .fontSize(5.4)
            .fillColor("#58665f")
            .text(loc, x + pad, textY + 7.5, {
              width: cellW - pad * 2,
              align: "center",
              lineBreak: false,
              ellipsis: true,
            });
        }
      }
    });

    doc.end();
  });
}
