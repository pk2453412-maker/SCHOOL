import { NextResponse } from "next/server";
import { resolveVerifiedPublicSchoolContext } from "@/server/cms/cms-auth";
import { submitPublicIntakeForm } from "@/server/cms/admissions-intake.service";
import { getClientIp, handleCmsApiError, parseSafeJson } from "@/server/cms/cms-api-helpers";

export async function POST(request: Request, context: { params: Promise<{ formKey: string }> }) {
  const ctx = await resolveVerifiedPublicSchoolContext();
  if (!ctx) {
    return NextResponse.json({ error: { code: "UNKNOWN_SCHOOL_HOST", message: "School domain unavailable." } }, { status: 404 });
  }
  try {
    const { formKey } = await context.params;
    const body = await parseSafeJson(request);
    const result = await submitPublicIntakeForm({
      schoolId: ctx.schoolId,
      formKey,
      rawBody: body,
      clientIp: getClientIp(request),
    });
    return NextResponse.json({ data: result }, { status: 201 });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
