import { NextResponse } from "next/server";
import type { WebsiteCmsPrivateBucket } from "@arclivo/storage";
import { resolveVerifiedPublicSchoolContext } from "@/server/cms/cms-auth";
import { uploadPublicCmsPrivateFile } from "@/server/cms/admissions-intake.service";
import { getClientIp, handleCmsApiError } from "@/server/cms/cms-api-helpers";

const BUCKET_BY_FORM: Record<string, WebsiteCmsPrivateBucket> = {
  "admission-application": "admission-applications",
  "career-application": "career-applications",
  "alumni-registration": "alumni-registrations",
};

export async function POST(request: Request, context: { params: Promise<{ formKey: string }> }) {
  const ctx = await resolveVerifiedPublicSchoolContext();
  if (!ctx) {
    return NextResponse.json({ error: { code: "UNKNOWN_SCHOOL_HOST", message: "School domain unavailable." } }, { status: 404 });
  }
  const { formKey } = await context.params;
  const bucket = BUCKET_BY_FORM[formKey];
  if (!bucket) {
    return NextResponse.json({ error: { code: "UPLOAD_UNSUPPORTED", message: "Uploads are not enabled for this form." } }, { status: 400 });
  }
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: { code: "INVALID_INPUT", message: "Multipart form data required." } }, { status: 400 });
  }
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: { code: "INVALID_INPUT", message: "File attachment is required." } }, { status: 400 });
  }
  try {
    const uploaded = await uploadPublicCmsPrivateFile({
      schoolId: ctx.schoolId,
      bucket,
      file,
      clientIp: getClientIp(request),
    });
    return NextResponse.json({ data: uploaded }, { status: 201 });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
