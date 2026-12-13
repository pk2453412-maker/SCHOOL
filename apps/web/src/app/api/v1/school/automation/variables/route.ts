import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  listSchoolVariables,
  upsertSchoolVariable,
} from "@/server/automation/workflow-registry.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await listSchoolVariables());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    return successResponse(await upsertSchoolVariable(body), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
