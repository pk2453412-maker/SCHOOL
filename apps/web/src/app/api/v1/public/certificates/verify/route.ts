import { NextResponse, type NextRequest } from "next/server";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { verifyPublicStudentCertificateQr } from "@/server/students/student-docs-cards-certs.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const ref = sp.get("ref") ?? "";
    const token = sp.get("t") ?? "";
    const callerKey =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "anonymous";
    const result = await verifyPublicStudentCertificateQr(ref, token, callerKey);
    return NextResponse.json(
      { data: result, error: null },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
