import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  getGuardianHostelRequests,
  decideGuardianHostelConsent,
} from "@/server/operations/hostel-consent.service";
export async function GET(request: NextRequest) {
  try {
    return successResponse(
      await getGuardianHostelRequests(request.nextUrl.searchParams.get("studentId") ?? ""),
    );
  } catch (e) {
    return handleSchoolApiError(e);
  }
}
export async function POST(request: NextRequest) {
  try {
    const { studentId, ...body } = await request.json();
    return successResponse(await decideGuardianHostelConsent(studentId, body));
  } catch (e) {
    return handleSchoolApiError(e);
  }
}
