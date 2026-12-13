import { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { ingestAttendanceDeviceEvent } from "@/server/attendance/attendance-employee.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const schoolId = req.headers.get("x-school-id")?.trim();
    const deviceCode = req.headers.get("x-device-code")?.trim();
    const rawApiKey = req.headers.get("x-device-api-key")?.trim();

    if (!schoolId || !deviceCode || !rawApiKey) {
      return errorResponse(
        "MISSING_DEVICE_CREDENTIALS",
        "x-school-id, x-device-code, and x-device-api-key headers are required.",
        401,
      );
    }

    const payload = await req.json();
    const result = await ingestAttendanceDeviceEvent({
      schoolId,
      deviceCode,
      rawApiKey,
      payload,
    });
    return successResponse(result, result.deduplicated ? 200 : 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
