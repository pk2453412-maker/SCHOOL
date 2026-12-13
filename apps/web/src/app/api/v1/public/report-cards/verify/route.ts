import { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { verifyPublicReportCardQr } from "@/server/examinations/report-cards.service";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const schoolId = sp.get("schoolId") ?? "";
  const reportCardNumber = sp.get("reportCardNumber") ?? "";
  const digest = sp.get("digest") ?? "";

  if (!schoolId || !reportCardNumber || !digest) {
    return errorResponse("INVALID_PARAMS", "schoolId, reportCardNumber, and digest parameters are required.", 400);
  }
  const verification = await verifyPublicReportCardQr({
    schoolId,
    reportCardNumber,
    digest,
  });
  if (!verification.verified) {
    return errorResponse("INVALID_QR_VERIFICATION", verification.reason ?? "Invalid verification.", 401);
  }
  return successResponse(verification);
}
