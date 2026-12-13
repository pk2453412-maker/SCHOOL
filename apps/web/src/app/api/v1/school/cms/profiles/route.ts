import { NextResponse } from "next/server";
import { importStaffProfilesFromCsv, listStaffProfiles, saveStaffProfileDraft } from "@/server/cms/cms.service";
import { handleCmsApiError, parseSafeJson } from "@/server/cms/cms-api-helpers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const group = new URL(request.url).searchParams.get("group") ?? undefined;
    return NextResponse.json({ data: await listStaffProfiles(group) });
  } catch (err) {
    return handleCmsApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await parseSafeJson(request)) as { csvText?: unknown };
    if (typeof body?.csvText === "string") {
      return NextResponse.json({ data: await importStaffProfilesFromCsv(body.csvText) }, { status: 201 });
    }
    return NextResponse.json({ data: await saveStaffProfileDraft(body) }, { status: 201 });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
