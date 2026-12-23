import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { markDriverNotificationsRead } from "@/server/operations/driver-portal-extensions.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    return successResponse(await markDriverNotificationsRead(await request.json()));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
