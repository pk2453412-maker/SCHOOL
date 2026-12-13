import { NextResponse } from "next/server";
import { reviewAdmissionApplication } from "@/server/cms/admissions-intake.service";
import { handleCmsApiError, parseSafeJson } from "@/server/cms/cms-api-helpers";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await parseSafeJson(request);
    return NextResponse.json({ data: await reviewAdmissionApplication(id, body) });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
