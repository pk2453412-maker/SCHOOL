import { getReportingPeriod } from "@/features/platform/reporting-period";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { companyTransaction } from "@/server/platform/company-access";
import { getCompanyDashboard } from "@/server/platform/company-dashboard.service";
import { respondPlatformError } from "@/server/platform/platform-api";

export async function GET(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to export the business summary.", 401);
  const query = new URL(request.url).searchParams;
  const range = getReportingPeriod(Object.fromEntries(query.entries()));
  if (range.error) return errorResponse("INVALID_INPUT", range.error, 400);
  try {
    await companyTransaction(actor, "platform.dashboard.view", async () => undefined);
    const report = await getCompanyDashboard(actor, range, { page: 0 });
    if (query.get("format") === "json") return successResponse({ period: range, ...report });
    const rows: (string | number)[][] = [
      ["Metric", "Currency", "Value", "Basis"],
      ["Start", "", range.start.toISOString(), "UTC inclusive"],
      ["End", "", range.end.toISOString(), "UTC exclusive"],
      ["Total schools", "", report.network?.schools.total ?? "Unavailable", "Current records"],
      ["Active schools", "", report.network?.schools.active ?? "Unavailable", "Current records"],
      ["Trial schools", "", report.network?.schools.trial ?? "Unavailable", "Current records"],
      ["Suspended schools", "", report.network?.schools.suspended ?? "Unavailable", "Current records"],
      ["New schools", "", report.growth?.reduce((sum, row) => sum + row.current, 0) ?? "Unavailable", "Selected period"],
      ["Upcoming renewals", "", report.plans?.soon ?? "Unavailable", "Next 30 days"],
      ["Pending payment verifications", "", report.pendingPayments ?? "Unavailable", "Current records"],
      ["Active sales partners", "", report.sales?.partners ?? "Unavailable", "Current records"],
    ];
    function add(label: string, amounts: { currency: string; minor: string }[] | null, basis: string) {
      if (!amounts?.length) rows.push([label, "", amounts ? "0" : "Unavailable", basis]);
      for (const row of amounts ?? []) rows.push([label, row.currency, row.minor, basis]);
    }
    add("Monthly recurring revenue", report.plans?.mrr ?? null, "Current subscription snapshot in minor units");
    add("Collection after refunds and reversals", report.payments, "Selected period in minor units");
    add("Captured payments", report.payments?.map((row) => ({ currency: row.currency, minor: row.collectedMinor })) ?? null, "Selected period in minor units");
    add("Completed refunds", report.payments?.map((row) => ({ currency: row.currency, minor: row.refundedMinor })) ?? null, "Selected period in minor units");
    add("Issued invoice value", report.invoices?.map((row) => ({ currency: row.currency, minor: row.issued })) ?? null, "Selected period in minor units");
    add("Outstanding invoices", report.invoices?.map((row) => ({ currency: row.currency, minor: row.outstanding })) ?? null, "Current balances in minor units");
    return new Response(rows.map((row) => row.map((value) => '"' + String(value).replaceAll('"', '""') + '"').join(",")).join("\r\n"), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="arclivo-business-summary.csv"', "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return respondPlatformError(error);
  }
}
