import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { publishWorkflowVersion } from "@/server/automation/workflow-registry.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = (await request.json().catch(() => ({}))) as { versionId?: string };
    return successResponse(await publishWorkflowVersion(id, body.versionId));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
