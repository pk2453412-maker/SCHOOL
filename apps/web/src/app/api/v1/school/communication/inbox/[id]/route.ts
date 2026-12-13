import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  assignOrUpdateConversation,
  getInboxConversationThread,
  sendInboxConversationReply,
} from "@/server/communication/inbox-announcements.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    return successResponse(await getInboxConversationThread(id));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    return successResponse(await assignOrUpdateConversation(id, body));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    return successResponse(
      await sendInboxConversationReply({
        ...body,
        conversationId: id,
      }),
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
