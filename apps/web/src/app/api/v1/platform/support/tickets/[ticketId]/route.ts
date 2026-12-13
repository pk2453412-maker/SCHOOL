import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformSupportTicket, PlatformSupportError } from "@/server/platform/platform-support.service";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest,{params}:{params:Promise<{ticketId:string}>}) {
  const actor=await getVerifiedPlatformActor();
  if(!actor)return errorResponse("UNAUTHENTICATED","Authentication required.",401);
  try { const {ticketId}=await params; return successResponse(await getPlatformSupportTicket(actor,ticketId)); }
  catch(error){ if(error instanceof PlatformSupportError)return errorResponse(error.code,error.message,error.status); throw error; }
}
