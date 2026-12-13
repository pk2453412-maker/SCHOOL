import { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { verifyPublicAdmitCardQr } from "@/server/examinations/exams-setup-schedule.service";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const schoolId = sp.get("schoolId") ?? "";
  const cardNumber = sp.get("cardNumber") ?? "";
  const digest = sp.get("digest") ?? "";

  if (!schoolId || !cardNumber || !digest) {
    return errorResponse("INVALID_PARAMS", "schoolId, cardNumber, and digest parameters are required.", 400);
  }
  const verification = await verifyPublicAdmitCardQr({
    schoolId,
    cardNumber,
    digest,
  });
  if (!verification.verified) {
    return errorResponse("INVALID_QR_VERIFICATION", verification.reason ?? "Invalid verification.", 401);
  }
  return successResponse(verification);
}
