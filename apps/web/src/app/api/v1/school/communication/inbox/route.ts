import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { processCurrentSchoolOutbox } from "@/server/communication/campaigns-dispatch.service";
import { listInboxConversations } from "@/server/communication/inbox-announcements.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    return successResponse(
      await listInboxConversations({
        status: sp.get("status") ?? undefined,
        channel: (sp.get("channel") as never) ?? undefined,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST() {
  try {
    return successResponse(await processCurrentSchoolOutbox());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
