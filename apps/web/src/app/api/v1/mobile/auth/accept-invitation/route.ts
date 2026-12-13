import { type NextRequest } from "next/server";
import { acceptSchoolInvitation } from "@arclivo/auth";
import { errorResponse, successResponse } from "@/server/api-response";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const result = await acceptSchoolInvitation(await request.json().catch(() => null));
    return successResponse(result, 200);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not activate account invitation.";
    return errorResponse("ACTIVATION_FAILED", message, 400);
  }
}
