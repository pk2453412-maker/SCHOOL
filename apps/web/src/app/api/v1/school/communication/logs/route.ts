import { type NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import {
  listDeliveryLogs,
  retryFailedOutboundMessage,
} from "@/server/communication/campaigns-dispatch.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    return successResponse(
      await listDeliveryLogs({
        status: sp.get("status") ?? undefined,
        channel: (sp.get("channel") as never) ?? undefined,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { outboundMessageId } = z
      .object({ outboundMessageId: z.uuid() })
      .parse(await request.json());
    return successResponse(await retryFailedOutboundMessage(outboundMessageId));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
