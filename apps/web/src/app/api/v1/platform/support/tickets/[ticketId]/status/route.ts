import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { PlatformSupportError, setPlatformSupportTicketStatus } from "@/server/platform/platform-support.service";

export async function POST(request: NextRequest, context: { params: Promise<{ ticketId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  const { ticketId } = await context.params;
  try {
    return successResponse(await setPlatformSupportTicketStatus(actor, ticketId, await request.json().catch(() => null)));
  } catch (error) {
    if (error instanceof PlatformSupportError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
