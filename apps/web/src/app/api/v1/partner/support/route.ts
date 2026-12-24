import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { createPartnerSupportTicket, listMyPartnerSupportTickets } from "@/server/marketing/sales-partner-support.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listMyPartnerSupportTickets(actor)); }
  catch (error) { return respondSalesApiError(error, "PARTNER_SUPPORT_FAILED", "Could not load partner support tickets."); }
}

export async function POST(request: NextRequest) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try { return successResponse(await createPartnerSupportTicket(actor, parsed.data), 201); }
  catch (error) { return respondSalesApiError(error, "PARTNER_SUPPORT_CREATE_FAILED", "Could not create a support ticket."); }
}
