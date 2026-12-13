import { NextResponse } from "next/server";
import { createAdmissionFormDefinitionVersion, listAdmissionFormDefinitions } from "@/server/cms/admissions-intake.service";
import { handleCmsApiError, parseSafeJson } from "@/server/cms/cms-api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ data: await listAdmissionFormDefinitions() });
  } catch (err) {
    return handleCmsApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const body = await parseSafeJson(request);
    return NextResponse.json({ data: await createAdmissionFormDefinitionVersion(body) }, { status: 201 });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
