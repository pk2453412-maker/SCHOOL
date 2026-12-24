import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { markSalesPartnerNotificationsRead, listSalesPartnerNotifications } from "@/server/marketing/sales-partner-notifications.service";
import { respondSalesApiError } from "@/server/marketing/sales-api-handler";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to view partner notifications.", 401);
  try { return successResponse(await listSalesPartnerNotifications(actor)); }
  catch (error) { return respondSalesApiError(error, "PARTNER_NOTIFICATIONS_FAILED", "Could not load partner announcements."); }
}

export async function PATCH(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to update partner notifications.", 401);
  try { return successResponse(await markSalesPartnerNotificationsRead(actor, await request.json().catch(() => null))); }
  catch (error) { return respondSalesApiError(error, "PARTNER_NOTIFICATION_UPDATE_FAILED", "Could not update notification status."); }
}
