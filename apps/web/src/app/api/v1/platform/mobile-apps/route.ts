import { z } from "zod";
import { type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import { createSchoolMobileApp, listMobileAppsOverview } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  try {
    const filter = z.uuid().optional().safeParse(request.nextUrl.searchParams.get("schoolId") ?? undefined);
    if (!filter.success) return errorResponse("INVALID_INPUT", "Enter a valid school ID.", 400);
    const overview = await listMobileAppsOverview(actor, filter.data);
    return successResponse(overview);
  } catch (error) {
    return handleMobileAppApiError(error, "MOBILE_APPS_LIST_FAILED", "Failed to load school applications.");
  }
}

export async function POST(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  try {
    const body: unknown = await request.json();
    const created = await createSchoolMobileApp(actor, body);
    return successResponse(created, 201);
  } catch (error) {
    return handleMobileAppApiError(error, "MOBILE_APP_CREATE_FAILED", "Failed to create school application.");
  }
}
