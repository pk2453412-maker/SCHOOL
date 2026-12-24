import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse } from "@/server/api-response";
import { getPlatformCollectionReport, PlatformBillingError } from "@/server/platform/platform-billing.service";
import { generateBrandedReportPdfBuffer, generateCsvExportBuffer, generateExcelExportBuffer } from "@arclivo/reporting/exports";

export async function GET(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to export collections.", 401);
  const params = new URL(request.url).searchParams;
  const format = params.get("format") ?? "csv";
  if (format !== "csv" && format !== "pdf" && format !== "xlsx") return errorResponse("INVALID_INPUT", "Select CSV, PDF or Excel.", 400);
  const from = params.get("from"), through = params.get("through"), currency = params.get("currency") || undefined;
  try {
    const rows = await getPlatformCollectionReport(actor, { from, through, currency });
    if (format === "pdf" && rows.length > 500) return errorResponse("INVALID_INPUT", "Narrow the date range for PDF export.", 400);
    const payload = {
      schoolName: "Arclivo School Cloud", reportTitle: "Daily collections", generatedByName: "Company Admin",
      freshnessLabel: "Recorded billing transactions", appliedFiltersSummary: [from, through, currency].filter(Boolean).join(" · "),
      headers: ["UTC date", "Currency", "Collected minor units", "Refunded minor units", "Net minor units"],
      rows: rows.map((row) => [row.day, row.currency, row.collected, row.refunded, row.net]),
      confidentialityLabel: "CONFIDENTIAL — COMPANY BILLING",
    };
    const content = format === "pdf" ? await generateBrandedReportPdfBuffer(payload) : format === "xlsx"
      ? generateExcelExportBuffer(payload) : generateCsvExportBuffer(payload);
    const type = { pdf: "application/pdf", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", csv: "text/csv; charset=utf-8" };
    return new Response(Uint8Array.from(content), { headers: { "Content-Type": type[format],
      "Content-Disposition": 'attachment; filename="daily-collections.' + format + '"', "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof PlatformBillingError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
