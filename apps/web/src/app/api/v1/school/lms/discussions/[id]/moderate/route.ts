import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { moderateDiscussion } from "@/server/lms/lms-operations.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const event = await moderateDiscussion(id, { action: body.action, reason: body.reason }, body.messageId);
    return successResponse({ event });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
