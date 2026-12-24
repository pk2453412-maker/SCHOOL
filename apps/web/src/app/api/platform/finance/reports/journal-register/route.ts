import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { exportCompanyJournalRegisterCsv } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try {
    const csv = await exportCompanyJournalRegisterCsv(actor);
    return new Response(csv, { headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="company-journal-register.csv"',
      "Cache-Control": "private, no-store",
    } });
  } catch (error) { return respondSalesApiError(error, "COMPANY_JOURNAL_EXPORT_FAILED", "Could not export the company journal register."); }
}
