import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { verifyPublicEmployeeIdCardQr } from "@/server/hrms/hrms-lifecycle-comp.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const code = new URL(request.url).searchParams.get("code")?.trim();
    if (!code) {
      return errorResponse("CODE_REQUIRED", "Verification code query parameter is required.", 400);
    }
    const requesterIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const result = await verifyPublicEmployeeIdCardQr(code, requesterIp);
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
