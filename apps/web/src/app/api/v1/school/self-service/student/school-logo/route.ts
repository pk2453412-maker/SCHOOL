import { NextResponse } from "next/server";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { readOwnStudentBinaryAsset } from "@/server/workspace/student-portal.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const asset = await readOwnStudentBinaryAsset("SCHOOL_LOGO");
    return new NextResponse(new Uint8Array(asset.buffer), {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType,
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
