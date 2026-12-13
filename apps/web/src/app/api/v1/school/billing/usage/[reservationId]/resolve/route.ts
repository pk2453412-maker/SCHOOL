import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { resolveSchoolUsageReservation, SchoolBillingError } from "@/server/school/school-billing.service";
import { z } from "zod";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ reservationId: string }> },
) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_INPUT", "The request body must be valid JSON.", 400);
  }
  const parsed = z.object({ action: z.enum(["COMMIT", "RELEASE"]) }).strict().safeParse(body);
  if (!parsed.success) return errorResponse("INVALID_INPUT", "The reservation action is invalid.", 400);
  try {
    const { reservationId } = await params;
    return successResponse(await resolveSchoolUsageReservation(actor, reservationId, parsed.data.action));
  } catch (error) {
    if (error instanceof SchoolBillingError) return errorResponse(error.code, error.message, error.status);
    throw error;
  }
}
