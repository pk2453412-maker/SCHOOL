import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getOwnEmployeeAttendance } from "@/server/workspace/self-service.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    return successResponse({
      attendance: await getOwnEmployeeAttendance(
        request.nextUrl.searchParams.get("month") ?? undefined,
      ),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
