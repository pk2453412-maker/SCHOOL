import { errorResponse } from "@/server/api-response";
import { financeRegisters, readFinancePeriod } from "@/features/platform/finance-period";
import { z } from "zod";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { exportCompanyJournalRegisterCsv } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try {
    const query = new URL(request.url).searchParams;
    const report = z.enum([...financeRegisters, "profit-loss"]).safeParse(query.get("report") ?? "transactions");
    const period = query.size ? readFinancePeriod(Object.fromEntries(query)) : undefined;
    if (!report.success || period === null || [...query.keys()].some((key) => query.getAll(key).length > 1)) {
      return errorResponse("INVALID_FILTERS", "Check the report, dates and currency.", 400);
    }
    const csv = await exportCompanyJournalRegisterCsv(actor, period, report.data);
    return new Response(csv, { headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="company-${report.data === "transactions" ? "journal-register" : report.data}${period ? "-" + period.from + "-" + period.through : ""}.csv"`,
      "Cache-Control": "private, no-store",
    } });
  } catch (error) { return respondSalesApiError(error, "COMPANY_JOURNAL_EXPORT_FAILED", "Could not export the company journal register."); }
}
