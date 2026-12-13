import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { submitSchoolSupportFeedback, SchoolSupportError } from "@/server/school/school-support.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: Promise<{ ticketId: string }> }) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  let body: unknown;
  try { body = await request.json(); } catch { return errorResponse("INVALID_INPUT","The request body must be valid JSON.",400); }
  try { const { ticketId } = await params; return successResponse(await submitSchoolSupportFeedback(actor,ticketId,body)); }
  catch (error) { if (error instanceof SchoolSupportError) return errorResponse(error.code,error.message,error.status); throw error; }
}
