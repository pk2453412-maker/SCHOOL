import { errorResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPartnerPayoutBatchInstructionsCsv, PartnerFinancialError } from "@/server/billing/partner-financial.service";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ batchId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to export payout instructions.", 401);
  try {
    const csv = await getPartnerPayoutBatchInstructionsCsv(actor, (await context.params).batchId);
    return new Response(csv, { headers: {
      "content-type": "text/csv; charset=utf-8", "cache-control": "private, no-store",
      "content-disposition": "attachment; filename=arclivo-payout-instructions.csv",
    } });
  } catch (error) {
    if (error instanceof PartnerFinancialError) return errorResponse(error.code, error.message, error.status);
    return errorResponse("PAYOUT_BATCH_EXPORT_FAILED", "Could not export payout instructions.", 500);
  }
}
