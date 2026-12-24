import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { getMyPartnerSupportThread, replyToPartnerSupportTicket } from "@/server/marketing/sales-partner-support.service";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, context: { params: Promise<{ ticketId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await getMyPartnerSupportThread(actor, (await context.params).ticketId)); }
  catch (error) { return respondSalesApiError(error, "PARTNER_SUPPORT_THREAD_FAILED", "Could not load this support thread."); }
}

export async function POST(request: NextRequest, context: { params: Promise<{ ticketId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await replyToPartnerSupportTicket(actor, (await context.params).ticketId, parsed.data)); }
  catch (error) { return respondSalesApiError(error, "PARTNER_SUPPORT_REPLY_FAILED", "Could not reply to this support thread."); }
}
