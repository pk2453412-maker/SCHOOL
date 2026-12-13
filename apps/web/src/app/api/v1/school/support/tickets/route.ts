import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { createSchoolSupportTicket, listSchoolSupportTickets, SchoolSupportError } from "@/server/school/school-support.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try { return successResponse(await listSchoolSupportTickets(actor, Object.fromEntries(request.nextUrl.searchParams.entries()))); }
  catch (error) { if (error instanceof SchoolSupportError) return errorResponse(error.code,error.message,error.status); throw error; }
}

export async function POST(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  let body: unknown;
  try { body = await request.json(); } catch { return errorResponse("INVALID_INPUT","The request body must be valid JSON.",400); }
  try { return successResponse(await createSchoolSupportTicket(actor, body),201); }
  catch (error) { if (error instanceof SchoolSupportError) return errorResponse(error.code,error.message,error.status); throw error; }
}
