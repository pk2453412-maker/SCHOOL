import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { processIncomingProviderWebhook } from "@/server/communication/inbox-announcements.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ endpointId: string }> },
) {
  try {
    const { endpointId } = await context.params;
    const rawBody = await request.text();
    const headers: Record<string, string | undefined> = {};
    request.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    return successResponse(
      await processIncomingProviderWebhook({
        provider: "SMS_DLT_GATEWAY",
        endpointId,
        headers,
        rawBody,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
