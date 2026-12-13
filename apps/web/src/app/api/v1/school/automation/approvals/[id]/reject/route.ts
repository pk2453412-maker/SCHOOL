import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { decideAutomationApproval } from "@/server/automation/workflow-runtime.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = (await request.json().catch(() => ({}))) as { comment?: string };
    return successResponse(await decideAutomationApproval(id, "REJECTED", body.comment));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
