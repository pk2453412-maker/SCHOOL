import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { respondPlatformError } from "@/server/platform/platform-api";
import { getPlatformDashboard } from "@/server/platform/platform-reporting.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const data = await getPlatformDashboard(actor, {
      period: request.nextUrl.searchParams.get("period") ?? "30d",
      months: request.nextUrl.searchParams.get("months") ?? "12",
    });
    return successResponse(data);
  } catch (error) {
    return respondPlatformError(error);
  }
}
