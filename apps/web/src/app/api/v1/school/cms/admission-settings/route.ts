import { NextResponse } from "next/server";
import { getSchoolAdmissionConfig, saveSchoolAdmissionConfig } from "@/server/cms/admissions-intake.service";
import { handleCmsApiError, parseSafeJson } from "@/server/cms/cms-api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ data: await getSchoolAdmissionConfig() });
  } catch (err) {
    return handleCmsApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const body = await parseSafeJson(request);
    return NextResponse.json({ data: await saveSchoolAdmissionConfig(body) });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
