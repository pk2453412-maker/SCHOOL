import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  listAttendanceDevices,
  registerAttendanceDevice,
  revokeAttendanceDevice,
} from "@/server/attendance/attendance-employee.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const devices = await listAttendanceDevices(req.nextUrl.searchParams.get("branchId"));
    return successResponse({ devices });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as
      | { action: "REVOKE"; deviceId: string }
      | { branchId: string; deviceCode: string; name: string; deviceType?: string; isSimulated?: boolean };
    if ("action" in body && body.action === "REVOKE") {
      const revoked = await revokeAttendanceDevice(body.deviceId);
      return successResponse({ device: revoked });
    }
    const created = await registerAttendanceDevice(
      body as { branchId: string; deviceCode: string; name: string; deviceType?: string; isSimulated?: boolean },
    );
    return successResponse(created, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
