import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  createOrRevokeServiceIdentity,
  listServiceIdentities,
} from "@/server/automation/workflow-registry.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await listServiceIdentities());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    return successResponse(await createOrRevokeServiceIdentity(body), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
