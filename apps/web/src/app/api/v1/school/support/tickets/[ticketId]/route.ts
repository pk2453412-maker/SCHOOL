import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolSupportTicket, SchoolSupportError } from "@/server/school/school-support.service";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ ticketId: string }> }) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try { const { ticketId } = await params; return successResponse(await getSchoolSupportTicket(actor,ticketId)); }
  catch (error) { if (error instanceof SchoolSupportError) return errorResponse(error.code,error.message,error.status); throw error; }
}
