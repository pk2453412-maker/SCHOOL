import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listApprovals } from "@/server/automation/workflow-runtime.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const status = request.nextUrl.searchParams.get("status") ?? undefined;
    return successResponse(await listApprovals(status));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
