import { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleSchoolPaymentWebhook } from "@/server/finance/gateway.service";
import { FinanceServiceError } from "@/server/finance/finance-auth";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ provider: string; endpointId: string }> },
) {
  try {
    const { provider, endpointId } = await context.params;
    const rawBody = await req.text();
    const signatureHeader =
      req.headers.get("x-razorpay-signature") ??
      req.headers.get("x-webhook-signature") ??
      "";
    const webhookTimestamp = req.headers.get("x-webhook-timestamp") ?? "";
    const result = await handleSchoolPaymentWebhook({
      provider,
      endpointId,
      rawBody,
      signatureHeader,
      webhookTimestamp,
    });
    return successResponse(result);
  } catch (error) {
    if (error instanceof FinanceServiceError) {
      return errorResponse(error.code, error.message, error.status);
    }
    return errorResponse("WEBHOOK_ERROR", "Webhook verification or processing failed.", 500);
  }
}
