import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getVerifiedGuardianTransportAndHostel } from "@/server/workspace/parent-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    return successResponse(
      await getVerifiedGuardianTransportAndHostel(
        request.nextUrl.searchParams.get("studentId"),
      ),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
