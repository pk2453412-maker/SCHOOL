import { NextRequest, NextResponse } from "next/server";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getLibraryReports } from "@/server/library/library-phase2.service";
import { buildLibraryCsvBuffer, buildLibraryReportPdf } from "@/server/library/library-export.service";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const format = sp.get("format") === "pdf" ? "pdf" : "csv";
    const type = sp.get("type") ?? "summary";
    if(!["summary","categories","popular","circulation"].includes(type))return NextResponse.json({error:{message:"Unknown report type."}},{status:400});
    const report = await getLibraryReports({
      libraryId: sp.get("libraryId") || undefined,
      fromDate: sp.get("fromDate") || undefined,
      toDate: sp.get("toDate") || undefined,
    },true);

    let title = "Library Summary Report";
    let headers: string[] = ["Metric", "Value"];
    let rows: Array<Array<string | number>> = [];

    if (type === "categories") {
      title = "Library Category Inventory";
      headers = ["Category", "Registered Copies"];
      rows = report.categories.map((c) => [c.name, c.copyCount]);
    } else if (type === "popular") {
      title = "Popular Book Titles";
      headers = ["Book Title", "Loans in Range"];
      rows = report.circulation.popularTitles.map((t) => [t.title, t.loans]);
    } else if (type === "circulation") {
      title = "Daily Circulation Trend";
      headers = ["Date", "Issued", "Returned"];
      rows = report.circulation.dailyTrend.map((d) => [d.date, d.issued, d.returned]);
    } else {
      rows = [
        ["Book Titles", report.inventory.titles],
        ["Total Physical Copies", report.inventory.totalCopies],
        ["Currency", report.currencyCode],
        ["Acquisition cost (minor units)", report.inventory.acquisitionTotalMinor],
        ["Available Copies", report.inventory.available],
        ["On Loan Copies", report.inventory.onLoan],
        ["Reserved Copies", report.inventory.reserved],
        ["Damaged Copies", report.inventory.damaged],
        ["Under Repair Copies", report.inventory.underRepair],
        ["Lost Copies", report.inventory.lost],
        ["Withdrawn Copies", report.inventory.withdrawn],
        ["Issued in Date Range", report.circulation.issuedInRange],
        ["Returned in Date Range", report.circulation.returnedInRange],
        ["Currently Overdue Loans", report.circulation.overdueActive],
        ["Quoted Fines in Range (minor units)", report.circulation.quotedFinesInRangeMinor],
        ["Accrued Overdue Quotes (minor units)", report.circulation.accruedOverdueFineMinor],
      ];
    }

    const filterSummary = `Period: ${report.fromDate} to ${report.toDate}`;
    if (format === "pdf") {
      const pdf = await buildLibraryReportPdf({
        schoolName: report.schoolName,
        reportTitle: title,
        filterSummary,
        headers,
        rows,
        summaryMetrics: [
          { label: "Book Titles", value: String(report.inventory.titles) },
          { label: "Physical Copies", value: String(report.inventory.totalCopies) },
          { label: "Available", value: String(report.inventory.available) },
          { label: "Overdue Loans", value: String(report.circulation.overdueActive) },
        ],
      });
      return new NextResponse(new Uint8Array(pdf), {
        status: 200,
        headers: {
          "content-type": "application/pdf",
          "content-disposition": `attachment; filename="library-${type}-report.pdf"`,
          "cache-control": "no-store",
        },
      });
    }

    const csv = buildLibraryCsvBuffer(headers, rows);
    return new NextResponse(new Uint8Array(csv), {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="library-${type}-report.csv"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
