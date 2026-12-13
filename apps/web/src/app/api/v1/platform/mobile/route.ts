import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import {
  getPlatformMobileOverview,
  updatePlatformMobilePolicy,
} from "@/server/mobile/mobile-admin.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  try {
    return successResponse(await getPlatformMobileOverview(actor));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  try {
    return successResponse(
      await updatePlatformMobilePolicy(actor, await request.json().catch(() => null)),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
