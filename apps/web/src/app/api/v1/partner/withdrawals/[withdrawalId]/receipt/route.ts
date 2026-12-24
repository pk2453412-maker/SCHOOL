import { errorResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPartnerWithdrawalReceiptCsv, PartnerFinancialError } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ withdrawalId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to download this receipt.", 401);
  try {
    const csv = await getPartnerWithdrawalReceiptCsv(actor, (await context.params).withdrawalId);
    return new Response(csv, { headers: {
      "content-type": "text/csv; charset=utf-8", "cache-control": "private, no-store",
      "content-disposition": "attachment; filename=arclivo-payout-receipt.csv",
    } });
  } catch (error) {
    if (error instanceof PartnerFinancialError) return errorResponse(error.code, error.message, error.status);
    return errorResponse("PARTNER_RECEIPT_FAILED", "Could not create this payout receipt.", 500);
  }
}
