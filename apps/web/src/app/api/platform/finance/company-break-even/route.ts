import { successResponse } from "@/server/api-response";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { getCompanyBreakEvenInputs } from "@/server/platform/company-finance.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const currency = new URL(request.url).searchParams.get("currency") ?? "INR";
  try { return successResponse(await getCompanyBreakEvenInputs(actor, currency)); }
  catch (error) { return respondSalesApiError(error, "COMPANY_BREAK_EVEN_FAILED", "Could not calculate the company break-even inputs."); }
}
