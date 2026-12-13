import { NextResponse, type NextRequest } from "next/server";
import { processIncomingProviderWebhook } from "@/server/communication/inbox-announcements.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { successResponse } from "@/server/api-response";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ endpointId: string }> },
) {
  try {
    const { endpointId } = await context.params;
    const sp = request.nextUrl.searchParams;
    const result = await processIncomingProviderWebhook({
      provider: "META_WHATSAPP",
      endpointId,
      headers: {},
      rawBody: "",
      query: {
        "hub.mode": sp.get("hub.mode") ?? undefined,
        "hub.verify_token": sp.get("hub.verify_token") ?? undefined,
        "hub.challenge": sp.get("hub.challenge") ?? undefined,
      },
    });
    return new NextResponse(result.challengeResponse ?? "", { status: 200 });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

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
    const res = await processIncomingProviderWebhook({
      provider: "META_WHATSAPP",
      endpointId,
      headers,
      rawBody,
    });
    return successResponse(res);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
