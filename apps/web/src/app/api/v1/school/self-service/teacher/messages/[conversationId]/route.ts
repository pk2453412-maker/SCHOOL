import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  getTeacherModeratedThreadDetail,
  sendTeacherModeratedReply,
} from "@/server/workspace/teacher-portal.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ conversationId: string }> },
) {
  try {
    const { conversationId } = await context.params;
    return successResponse(await getTeacherModeratedThreadDetail(conversationId));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ conversationId: string }> },
) {
  try {
    const { conversationId } = await context.params;
    const body = (await request.json()) as { bodyText?: string };
    return successResponse(
      await sendTeacherModeratedReply(conversationId, body.bodyText ?? ""),
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
