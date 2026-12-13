import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  createWorkflow,
  listWorkflows,
} from "@/server/automation/workflow-registry.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    return successResponse(
      await listWorkflows({
        status: sp.get("status") ?? undefined,
        category: sp.get("category") ?? undefined,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    return successResponse(await createWorkflow(body), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
