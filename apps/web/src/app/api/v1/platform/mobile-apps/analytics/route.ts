import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { schoolAppAnalyticsWindow } from "@/server/school-app-analytics-window";

export async function GET(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor?.platformMembershipId) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const range = schoolAppAnalyticsWindow(new URL(request.url).searchParams);
  if (!range) return errorResponse("INVALID_RANGE", "Choose a valid UTC date range of up to 366 days.", 400);
  const rows = await withPlatformTransaction(getPrismaClient(), { userId: actor.userId, platformMembershipId: actor.platformMembershipId }, async tx => {
    if (!(await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.mobile.analytics" })).allowed) return null;
    await tx.$queryRaw`SELECT set_config('app.mobile_app_directory_read','enabled',true)`;
    return tx.$queryRaw`
      SELECT s.name AS "school", e.event_type AS "event", count(*)::integer AS count
      FROM application_download_events e JOIN schools s ON s.id=e.school_id
      WHERE e.occurred_at>=${range.start} AND e.occurred_at<${range.end}
      GROUP BY s.id,s.name,e.event_type ORDER BY s.name,e.event_type LIMIT 500
    `;
  });
  if (!rows) return errorResponse("FORBIDDEN", "Distribution analytics access denied.", 403);
  const result = successResponse(rows);
  result.headers.set("Cache-Control", "private, no-store");
  return result;
}
