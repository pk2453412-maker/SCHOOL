import { errorResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPartnerFinancialStatementCsv, getPartnerFinancialStatementPdf, PartnerFinancialError } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to download your financial statement.", 401);
  const url = new URL(request.url);
  const now = new Date();
  const defaultTo = now.toISOString().slice(0, 10);
  const defaultFromDate = new Date(now);
  defaultFromDate.setUTCDate(defaultFromDate.getUTCDate() - 29);
  const from = url.searchParams.get("from") ?? defaultFromDate.toISOString().slice(0, 10);
  const to = url.searchParams.get("to") ?? defaultTo;
  const format = url.searchParams.get("format") ?? "csv";
  try {
    if (format === "pdf") {
      const bytes = await getPartnerFinancialStatementPdf(actor, from, to);
      return new Response(Uint8Array.from(bytes), { headers: {
        "content-type": "application/pdf", "cache-control": "private, no-store",
        "content-disposition": `attachment; filename="arclivo-partner-statement-${from}-${to}.pdf"`,
      } });
    }
    if (format !== "csv") return errorResponse("INVALID_FORMAT", "Choose a CSV or PDF statement format.", 400);
    const csv = await getPartnerFinancialStatementCsv(actor, from, to);
    return new Response(csv, { headers: {
      "content-type": "text/csv; charset=utf-8", "cache-control": "private, no-store",
      "content-disposition": `attachment; filename="arclivo-partner-statement-${from}-${to}.csv"`,
    } });
  } catch (error) {
    if (error instanceof PartnerFinancialError) return errorResponse(error.code, error.message, error.status);
    return errorResponse("PARTNER_STATEMENT_FAILED", "Could not create this statement.", 500);
  }
}
