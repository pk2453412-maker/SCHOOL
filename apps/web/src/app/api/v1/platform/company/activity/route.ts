import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { companyActivityCsv, getCompanyActivity } from "@/server/platform/company-activity.service";
import { platformQueryInput, respondPlatformError } from "@/server/platform/platform-api";

export async function GET(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to view company activity.", 401);
  const input = platformQueryInput(new URL(request.url).searchParams);
  const { format, ...filters } = input;
  try {
    if (format !== "csv") return successResponse(await getCompanyActivity(actor, filters));
    const result = await getCompanyActivity(actor, filters, true);
    return new Response(companyActivityCsv(result.items), { headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="arclivo-activity.csv"',
      "Cache-Control": "private, no-store",
      "X-Export-Total-Records": String(result.total),
    } });
  } catch (error) {
    return respondPlatformError(error);
  }
}
