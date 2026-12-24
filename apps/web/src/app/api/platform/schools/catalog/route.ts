import { generateBrandedReportPdfBuffer, generateExcelExportBuffer, type ReportExportPayload } from "@arclivo/reporting/exports";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { platformQueryInput, respondPlatformError } from "@/server/platform/platform-api";
import { getCompanySchoolCatalog, renderSchoolCsv } from "@/server/platform/school-catalog.service";

const contentTypes = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
};

export async function GET(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to view the school directory.", 401);
  const { format, ...filters } = platformQueryInput(new URL(request.url).searchParams);
  try {
    const download = format === "csv" || format === "xlsx" || format === "pdf" ? format : null;
    if (format && format !== "preview" && !download) return errorResponse("INVALID_INPUT", "Unknown school export format.", 400);
    const result = await getCompanySchoolCatalog(actor, filters, download === "pdf" ? "pdf" : download ? "export" : format === "preview" ? "preview" : "page");
    if (!download) return successResponse(result);
    const headers = {
      "Cache-Control": "private, no-store", "Content-Type": contentTypes[download],
      "Content-Disposition": 'attachment; filename="arclivo-schools.' + download + '"',
      "X-Export-Total-Records": String(result.total), "X-Export-Returned-Records": String(result.items.length),
    };
    if (download === "csv") return new Response("\uFEFF" + renderSchoolCsv(result.items), { headers });
    const freshnessLabel = "Current records · " + result.items.length + " of " + result.total + " matching";
    const payload: ReportExportPayload = {
      schoolName: "Arclivo School Cloud", reportTitle: "School directory", generatedByName: "Company Admin",
      freshnessLabel, appliedFiltersSummary: Object.entries(result.filters).map(([key, value]) => key + "=" + value).join(", ") || "All schools",
      confidentialityLabel: "CONFIDENTIAL — AUTHORIZED COMPANY REPORT",
      headers: download === "pdf" ? ["School", "Code", "Status", "State", "Plan", "Subscription", "Renewal"]
        : ["School", "Code", "Status", "Owner", "Email", "Phone", "City", "District", "State", "Board", "Branches", "Plan", "Subscription", "Renewal", "Registered", "Sales Partner"],
      rows: result.items.map((row) => download === "pdf"
        ? [row.name, row.code, row.status, row.state, row.plan, row.subscription, row.renewal?.slice(0, 10)]
        : [row.name, row.code, row.status, row.owner, row.email, row.phone, row.city, row.district, row.state,
            row.board, row.branches, row.plan, row.subscription, row.renewal, row.created_at, row.partner]),
    };
    const file = download === "pdf" ? await generateBrandedReportPdfBuffer(payload) : generateExcelExportBuffer(payload);
    return new Response(Uint8Array.from(file), { headers });
  } catch (error) {
    return respondPlatformError(error);
  }
}
