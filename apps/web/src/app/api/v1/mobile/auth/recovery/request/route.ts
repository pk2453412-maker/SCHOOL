import { type NextRequest } from "next/server";
import { requestPasswordRecovery } from "@arclivo/auth";
import { errorResponse, successResponse } from "@/server/api-response";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await requestPasswordRecovery(await request.json().catch(() => null));
    return successResponse({
      requested: true,
      message: "If an eligible account matches that email, recovery instructions have been issued.",
    });
  } catch {
    return errorResponse("INVALID_REQUEST", "Enter a valid email address.", 400);
  }
}
