import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { revokeMobileDeviceContext } from "@/server/mobile/mobile-core.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    return successResponse(await revokeMobileDeviceContext(body));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
