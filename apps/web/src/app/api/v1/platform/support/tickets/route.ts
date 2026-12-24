import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { createCompanySupportTicket, listPlatformSupportTickets, PlatformSupportError } from "@/server/platform/platform-support.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED","Authentication required.",401);
  try { return successResponse(await listPlatformSupportTickets(actor,Object.fromEntries(request.nextUrl.searchParams.entries()))); }
  catch (error) { if (error instanceof PlatformSupportError) return errorResponse(error.code,error.message,error.status); throw error; }
}


export async function POST(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to create a support ticket.", 401);
  try {
    return successResponse(await createCompanySupportTicket(actor, await request.json().catch(() => null)), 201);
  } catch (error) {
    if (error instanceof PlatformSupportError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
