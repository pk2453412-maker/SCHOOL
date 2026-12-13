import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveVerifiedPublicSchoolContext } from "@/server/cms/cms-auth";
import { verifyPublicAdmissionStatus } from "@/server/cms/admissions-intake.service";
import { getClientIp, handleCmsApiError, parseSafeJson } from "@/server/cms/cms-api-helpers";

const lookupSchema = z
  .object({
    referenceNumber: z.string().trim().min(4).max(64),
    trackingToken: z.string().trim().min(16).max(200),
  })
  .strict();

export async function POST(request: Request) {
  const ctx = await resolveVerifiedPublicSchoolContext();
  if (!ctx) {
    return NextResponse.json({ error: { code: "UNKNOWN_SCHOOL_HOST", message: "School domain unavailable." } }, { status: 404 });
  }
  try {
    const parsed = lookupSchema.parse(await parseSafeJson(request));
    const status = await verifyPublicAdmissionStatus({
      schoolId: ctx.schoolId,
      referenceNumber: parsed.referenceNumber,
      trackingToken: parsed.trackingToken,
      clientIp: getClientIp(request),
    });
    return NextResponse.json({ data: status });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
