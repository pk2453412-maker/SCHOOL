import { getPrismaClient } from "@arclivo/database/client";
import { errorResponse, successResponse } from "@/server/api-response";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ partnerId: string }> }) {
  const { partnerId } = await context.params;
  if (!/^ARC-SP-[0-9]{6,}$/.test(partnerId)) return errorResponse("NOT_FOUND", "Partner identity not found.", 404);
  try {
    const [identity] = await getPrismaClient().$queryRaw<Array<{
      partner_id: string; display_name: string; territory: string; verification_status: string;
    }>>`SELECT * FROM public.sales_partner_public_identity(${partnerId})`;
    if (!identity) return errorResponse("NOT_FOUND", "Partner identity not found.", 404);
    const response = successResponse({
      partnerId: identity.partner_id,
      displayName: identity.display_name,
      territory: identity.territory,
      verificationStatus: identity.verification_status,
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return errorResponse("UNAVAILABLE", "Partner verification is temporarily unavailable.", 503);
  }
}
