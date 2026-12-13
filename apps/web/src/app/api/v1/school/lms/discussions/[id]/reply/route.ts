import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createDiscussionThreadOrReply } from "@/server/lms/lms-operations.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const message = await createDiscussionThreadOrReply(body, id);
    return successResponse({ message }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
