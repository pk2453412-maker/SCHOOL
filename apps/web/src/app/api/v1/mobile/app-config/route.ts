import { type NextRequest, NextResponse } from "next/server";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const schoolId = request.nextUrl.searchParams.get("schoolId");
  const schoolSlug = request.nextUrl.searchParams.get("schoolSlug");
  if (!schoolId && !schoolSlug) {
    return NextResponse.json({ data: null, error: { code: "INVALID_REQUEST", message: "School identity required." } }, { status: 400 });
  }

  let resolvedSchoolId = schoolId;
  if (!resolvedSchoolId && schoolSlug) {
    const school = await getPrismaClient().school.findUnique({
      where: { slug: schoolSlug },
      select: { id: true },
    });
    resolvedSchoolId = school?.id ?? null;
  }
  if (!resolvedSchoolId) {
    return NextResponse.json({ data: null, error: { code: "NOT_FOUND", message: "School not found." } }, { status: 404 });
  }

  const publicConfig = await withTenantTransaction(
    getPrismaClient(),
    { schoolId: resolvedSchoolId },
    async (tx) => {
      const application = await tx.schoolApplication.findUnique({
        where: { schoolId: resolvedSchoolId },
        select: {
          id: true,
          applicationName: true,
          shortName: true,
          schoolId: true,
          school: { select: { name: true, schoolCode: true } },
          identifier: { select: { androidPackage: true, pwaStableId: true } },
          branding: { select: { primaryColor: true, secondaryColor: true, backgroundColor: true, darkThemeEnabled: true } },
          features: { where: { enabled: true }, select: { featureKey: true } },
          configuration: { select: { applicationVersion: true, androidVersionCode: true, apiBaseUrl: true, approvedStartUrl: true } },
        },
      });
      if (!application) return null;
      return {
        schoolId: application.schoolId,
        schoolCode: application.school.schoolCode,
        schoolName: application.school.name,
        applicationId: application.id,
        applicationName: application.applicationName,
        shortName: application.shortName,
        androidPackage: application.identifier?.androidPackage ?? null,
        pwaStableId: application.identifier?.pwaStableId ?? null,
        version: application.configuration?.applicationVersion ?? "1.0.0",
        versionCode: application.configuration?.androidVersionCode ?? 1,
        branding: application.branding,
        startUrl: application.configuration?.approvedStartUrl ?? `/app/${schoolSlug ?? ""}/`,
        enabledFeatures: application.features.map((feature) => feature.featureKey),
      };
    },
  );
  if (!publicConfig) {
    return NextResponse.json({ data: null, error: { code: "NOT_FOUND", message: "School application not configured." } }, { status: 404 });
  }
  return NextResponse.json({ data: publicConfig, error: null }, {
    headers: { "cache-control": "private, max-age=60, s-maxage=0", vary: "Host" },
  });
}
