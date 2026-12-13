import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listTemplates } from "@/server/automation/workflow-registry.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const category = request.nextUrl.searchParams.get("domainCategory") ?? undefined;
    return successResponse(await listTemplates(category));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
