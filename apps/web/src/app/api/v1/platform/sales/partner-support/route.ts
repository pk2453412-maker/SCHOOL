import { successResponse } from "@/server/api-response";
import { listAdminPartnerSupportTickets } from "@/server/marketing/sales-partner-support.service";
import { requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";

export const dynamic = "force-dynamic";

export async function GET() {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  try { return successResponse(await listAdminPartnerSupportTickets(actor)); }
  catch (error) { return respondSalesApiError(error, "PARTNER_SUPPORT_ADMIN_FAILED", "Could not load partner support tickets."); }
}
