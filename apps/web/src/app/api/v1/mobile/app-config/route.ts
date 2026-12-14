import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkPublicSubmissionRateLimit } from "@arclivo/cms";
import { getPublicSchoolAppConfig } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

const querySchema = z
  .object({
    schoolId: z.string().uuid().optional(),
    schoolSlug: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .regex(/^[a-z0-9-]+$/i)
      .optional(),
    androidPackage: z
      .string()
      .trim()
      .regex(/^com\.arclivolabs\.school\.[a-z][a-z0-9]{1,50}$/)
      .optional(),
  })
  .strict();

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = checkPublicSubmissionRateLimit(`mobile-app-config:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { data: null, error: { code: "RATE_LIMITED", message: "Too many app configuration lookups. Retry shortly." } },
      { status: 429 },
    );
  }

  const parsed = querySchema.safeParse({
    schoolId: request.nextUrl.searchParams.get("schoolId") ?? undefined,
    schoolSlug: request.nextUrl.searchParams.get("schoolSlug") ?? undefined,
    androidPackage: request.nextUrl.searchParams.get("androidPackage") ?? undefined,
  });
  if (!parsed.success || (!parsed.data.schoolId && !parsed.data.schoolSlug && !parsed.data.androidPackage)) {
    return NextResponse.json(
      { data: null, error: { code: "INVALID_REQUEST", message: "Valid schoolId, schoolSlug, or androidPackage is required." } },
      { status: 400 },
    );
  }

  const publicConfig = await getPublicSchoolAppConfig(parsed.data);
  if (!publicConfig) {
    return NextResponse.json(
      { data: null, error: { code: "NOT_FOUND", message: "School application not configured." } },
      { status: 404 },
    );
  }

  return NextResponse.json(
    { data: publicConfig, error: null },
    { headers: { "cache-control": "private, max-age=60, s-maxage=0", vary: "Host" } },
  );
}
