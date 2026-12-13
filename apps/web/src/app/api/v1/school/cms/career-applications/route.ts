import { NextResponse } from "next/server";
import { listCareerApplications } from "@/server/cms/admissions-intake.service";
import { handleCmsApiError } from "@/server/cms/cms-api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ data: await listCareerApplications() });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
