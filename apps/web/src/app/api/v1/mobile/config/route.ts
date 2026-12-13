import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getPublicMobileConfig } from "@/server/mobile/mobile-core.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const config = await getPublicMobileConfig({
      platform: sp.get("platform"),
      channel: sp.get("channel"),
    });
    return successResponse(config);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
