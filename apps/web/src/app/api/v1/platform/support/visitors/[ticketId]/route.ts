import type { NextRequest } from "next/server";
import { z } from "zod";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { SalesCrmError } from "@/server/marketing/sales-crm.service";
import { visitorAction, updateVisitorTicket } from "@/server/marketing/visitor-operations.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ ticketId: string }> },
) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (
    !host ||
    (origin !== "https://" + host &&
      !(process.env.NODE_ENV === "development" && origin === "http://" + host))
  )
    return errorResponse("FORBIDDEN", "Use the platform dashboard.", 403);
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("FORBIDDEN", "Sign in to manage tickets.", 403);
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json" ||
    Number(request.headers.get("content-length")) > 12000
  )
    return errorResponse("INVALID_FORMAT", "Expected a small JSON request.", 400);
  const id = z.uuid().safeParse((await context.params).ticketId);
  const input = visitorAction.safeParse(await request.json().catch(() => null));
  if (!id.success || !input.success)
    return errorResponse("INVALID_INPUT", "Check the action and reply text.", 400);
  try {
    const response = successResponse(await updateVisitorTicket(actor, id.data, input.data));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    if (error instanceof SalesCrmError)
      return errorResponse(error.code, error.message, error.status);
    return errorResponse("UNAVAILABLE", "Refresh to check whether the change was saved.", 503);
  }
}
