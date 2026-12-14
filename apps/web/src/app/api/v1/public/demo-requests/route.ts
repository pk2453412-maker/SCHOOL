import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { checkPublicRateLimit, extractClientKey } from "@/server/marketing/rate-limiter";
import { SalesCrmError, submitPublicDemoRequest } from "@/server/marketing/sales-crm.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const clientKey = extractClientKey(request.headers);
  const limit = checkPublicRateLimit(`demo:${clientKey}`, 8, 60_000);
  if (!limit.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      `Too many requests. Try again in ${limit.retryAfterSeconds} seconds.`,
      429,
    );
  }

  try {
    const body: unknown = await request.json();
    const idempotencyHeader = request.headers.get("idempotency-key")?.trim();
    const payload =
      body && typeof body === "object" && !Array.isArray(body) && idempotencyHeader
        ? { ...(body as Record<string, unknown>), idempotencyKey: idempotencyHeader }
        : body;

    const result = await submitPublicDemoRequest(payload);
    return successResponse(result, result.duplicateReplay ? 200 : 201);
  } catch (err) {
    if (err instanceof SalesCrmError) {
      return errorResponse(err.code, err.message, err.status);
    }
    return errorResponse("DEMO_REQUEST_FAILED", "Invalid consultation submission payload.", 400);
  }
}
