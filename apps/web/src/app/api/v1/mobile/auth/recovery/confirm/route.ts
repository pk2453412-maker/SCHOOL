import { type NextRequest } from "next/server";
import { confirmPasswordRecovery } from "@arclivo/auth";
import { errorResponse, successResponse } from "@/server/api-response";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await confirmPasswordRecovery(await request.json().catch(() => null));
    return successResponse({
      reset: true,
      message: "Password updated. Sign in with your new password.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Password recovery failed.";
    return errorResponse("RECOVERY_FAILED", message, 400);
  }
}
