import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { verifyAndRecordQrScan } from "@/server/attendance/attendance-student.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const scan = await verifyAndRecordQrScan(body);
    return successResponse(scan);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
