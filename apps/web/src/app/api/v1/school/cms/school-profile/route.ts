import { NextResponse } from "next/server";
import { listSchoolProfiles, saveSchoolProfileDraft } from "@/server/cms/cms.service";
import { handleCmsApiError, parseSafeJson } from "@/server/cms/cms-api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ data: await listSchoolProfiles() });
  } catch (err) {
    return handleCmsApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const body = await parseSafeJson(request);
    return NextResponse.json({ data: await saveSchoolProfileDraft(body) });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
