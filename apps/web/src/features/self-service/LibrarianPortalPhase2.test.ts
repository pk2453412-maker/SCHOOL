import { describe, expect, it } from "vitest";
import {
  ALL_LIBRARIAN_NAV_GROUPS,
  resolveLibrarianPageTitle,
} from "@/features/librarian-portal/librarian-portal-config";
import { generateBarcodeLabelsPdf } from "@/server/library/library-barcode-pdf.service";
import { buildLibraryCsvBuffer, buildLibraryReportPdf } from "@/server/library/library-export.service";

describe("Librarian Portal Phase 2 — Navigation, PDF Barcode Labels & Exports", () => {
  it("exposes all implemented Phase 2 operational routes with accurate page titles", () => {
    const keys = ALL_LIBRARIAN_NAV_GROUPS.flatMap((g) => g.items.map((i) => i.key));
    for (const required of [
      "categories",
      "locations",
      "barcodes",
      "overdue",
      "fines",
      "acquisition",
      "stock",
      "lost",
      "reports",
    ]) {
      expect(keys).toContain(required);
    }

    expect(resolveLibrarianPageTitle("/portal/library/catalog/123")).toBe("Book Details");
    expect(resolveLibrarianPageTitle("/portal/library/categories")).toBe("Categories");
    expect(resolveLibrarianPageTitle("/portal/library/barcodes")).toBe("Barcode Labels");
    expect(resolveLibrarianPageTitle("/portal/library/overdue")).toBe("Overdue Books");
    expect(resolveLibrarianPageTitle("/portal/library/fines")).toBe("Fines & Quotes");
    expect(resolveLibrarianPageTitle("/portal/library/acquisition")).toBe("Book Acquisition");
    expect(resolveLibrarianPageTitle("/portal/library/stock-verification")).toBe("Stock Verification");
    expect(resolveLibrarianPageTitle("/portal/library/lost-damaged")).toBe("Lost & Damaged");
    expect(resolveLibrarianPageTitle("/portal/library/reports")).toBe("Reports & Analytics");
  });

  it("generates valid vector Code 128B barcode label sheet PDFs via pdfkit", async () => {
    const pdf = await generateBarcodeLabelsPdf({
      preset: "A4_3x8",
      showTitle: true,
      showLocation: true,
      items: [
        {
          accessionNumber: "LIB-000001",
          barcode: "LIB000001",
          title: "Introduction to Science",
          libraryName: "Main Library",
          schoolName: "Sunrise Public School",
          rack: "Rack A",
          shelf: "Shelf 01",
        },
        {
          accessionNumber: "LIB-000002",
          barcode: "LIB000002",
          title: "Mathematics Exemplar",
          libraryName: "Main Library",
          schoolName: "Sunrise Public School",
          rack: "Rack B",
          shelf: "Shelf 02",
        },
      ],
    });
    expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(1500);
  });

  it("generates UTF-8 BOM safe CSV and valid PDF report exports", async () => {
    const csv = buildLibraryCsvBuffer(["Title", "Loans"], [["=Formula Title", 12], ["भौतिकी", 8]]);
    expect(csv.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
    expect(csv.toString("utf-8")).toContain("'=Formula Title");
    expect(csv.toString("utf-8")).toContain("भौतिकी");

    const pdf = await buildLibraryReportPdf({
      schoolName: "Sunrise Public School",
      reportTitle: "Library Summary Report",
      filterSummary: "Period: 2026-12-01 to 2026-12-20",
      headers: ["Metric", "Value"],
      rows: [["Book Titles", 1420], ["Physical Copies", 3845]],
      summaryMetrics: [{ label: "Titles", value: "1420" }],
    });
    expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(1500);
  });
});
