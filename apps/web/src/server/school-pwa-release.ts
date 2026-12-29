import "server-only";
import {effectivePlan} from "@arclivo/database/school-plan";
import { headers } from "next/headers";
import { z } from "zod";
import { generatePwaManifest } from "@arclivo/app-generator";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { resolveDistributionDomain } from "@/server/mobile-app-distribution.service";

const icon = z.object({
  src: z.string(),
  sizes: z.string(),
  type: z.literal("image/png"),
  purpose: z.enum(["any", "maskable"]),
});

const manifestSchema = z.object({
  id: z.string(),
  name: z.string(),
  short_name: z.string(),
  description: z.string(),
  start_url: z.string(),
  scope: z.string(),
  display: z.literal("standalone"),
  background_color: z.string().regex(/^#[a-f0-9]{6}$/i),
  theme_color: z.string().regex(/^#[a-f0-9]{6}$/i),
  icons: z.array(icon).min(1),
});

export interface ResolvedSchoolPwa {
  id: string;
  source: "PUBLISHED_RELEASE" | "CONFIGURED_MANIFEST";
  version: string;
  assetVersion: number;
  schoolId: string;
  schoolCode: string;
  schoolName: string;
  manifest: z.infer<typeof manifestSchema>;
  logoAssetId: string | null;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  supportEmail: string | null;
  supportPhone: string | null;
}

export async function loadSchoolPwaRelease(schoolSlug: string): Promise<ResolvedSchoolPwa | null> {
  const cleanSlug = schoolSlug.trim().toLowerCase();
  if (!/^[a-z0-9-]+$/.test(cleanSlug)) return null;

  const headerStore = await headers();
  const hostname = headerStore.get("x-arclivo-public-hostname");
  const domain = hostname ? await resolveDistributionDomain(hostname).catch(() => null) : null;

  // Prevent cross-school manifest leakage when accessed from a different school's verified domain.
  if (hostname && (!domain || domain.schoolSlug !== cleanSlug)) {
    return null;
  }

  const prisma = getPrismaClient();
  let schoolId = domain?.schoolId ?? null;
  if (!schoolId) {
    const school = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.public_domain_resolution', 'enabled', true)`;
      return tx.school.findFirst({
        where: { slug: cleanSlug, status: { in: ["ACTIVE", "TRIAL"] } },
        select: { id: true },
      });
    });
    if (!school) return null;
    schoolId = school.id;
  }

  return withTenantTransaction(prisma, { schoolId }, async (tx) => {
    const plan = await effectivePlan(tx, schoolId);
    if (plan && !plan.features.includes("mobile-app")) return null;
    // 1. Check active Phase 2 published iPhone release when served on verified distribution domain
    if (domain) {
      const releaseRows = await tx.$queryRaw<
        Array<{
          id: string;
          manifest: unknown;
          version: string;
          schoolCode: string;
          logoAssetId: string | null;
          primaryColor: string | null;
          secondaryColor: string | null;
          backgroundColor: string | null;
          supportEmail: string | null;
          supportPhone: string | null;
          assetVersion: number | null;
        }>
      >`
        SELECT r.id, r.immutable_snapshot->'pwaManifest' AS manifest, r.version_name AS version, s.school_code AS "schoolCode",
          r.immutable_snapshot->>'pwaLogoAssetId' AS "logoAssetId",
          b.primary_color AS "primaryColor", b.secondary_color AS "secondaryColor", b.background_color AS "backgroundColor",
          b.support_email AS "supportEmail", b.support_phone AS "supportPhone",
          pm.asset_version AS "assetVersion"
        FROM application_distribution_configurations dc
        JOIN school_application_releases r ON r.id = dc.active_iphone_release_id AND r.school_id = dc.school_id
          AND r.application_id = dc.application_id AND r.platform = 'IPHONE_PWA' AND r.status = 'PUBLISHED'
        JOIN schools s ON s.id = dc.school_id AND s.status IN ('ACTIVE', 'TRIAL')
        JOIN school_applications app ON app.id = dc.application_id AND app.school_id = dc.school_id
          AND app.status NOT IN ('SUSPENDED', 'ARCHIVED')
        LEFT JOIN school_application_brandings b ON b.application_id = app.id AND b.school_id = app.school_id
        LEFT JOIN pwa_manifest_configurations pm ON pm.application_id = app.id AND pm.school_id = app.school_id
        WHERE dc.school_id = ${domain.schoolId}::uuid AND dc.public_downloads_enabled
          AND r.immutable_snapshot->>'pwaStartUrl' = ${"https://" + domain.hostname + "/app/" + cleanSlug + "/launch"}
      `;
      const row = releaseRows[0];
      const parsed = manifestSchema.safeParse(row?.manifest);
      const scope = `/app/${cleanSlug}/`;
      if (
        row &&
        parsed.success &&
        parsed.data.id === scope &&
        parsed.data.start_url === `${scope}launch` &&
        parsed.data.scope === scope &&
        !parsed.data.icons.some(
          ({ src }) => ![`${scope}icons/icon-192.png`, `${scope}icons/icon-512.png`, `${scope}icons/maskable-512.png`].includes(src),
        )
      ) {
        return {
          id: row.id,
          source: "PUBLISHED_RELEASE",
          version: row.version,
          assetVersion: row.assetVersion ?? 1,
          schoolId: domain.schoolId,
          schoolCode: row.schoolCode,
          schoolName: domain.schoolName,
          manifest: parsed.data,
          logoAssetId: row.logoAssetId,
          primaryColor: row.primaryColor ?? parsed.data.theme_color,
          secondaryColor: row.secondaryColor ?? parsed.data.theme_color,
          backgroundColor: row.backgroundColor ?? parsed.data.background_color,
          supportEmail: row.supportEmail,
          supportPhone: row.supportPhone,
        };
      }
    }

    // 2. Phase 1 fallback: resolve configured PWAManifestConfiguration generated via /generate-pwa
    const app = await tx.schoolApplication.findUnique({
      where: { schoolId },
      include: {
        school: { select: { name: true, schoolCode: true, slug: true, status: true } },
        identifier: true,
        branding: true,
        configuration: true,
        pwaManifest: true,
      },
    });
    if (!app || !app.pwaManifest || !app.branding) return null;
    if (!["ACTIVE", "TRIAL"].includes(app.school.status)) return null;
    if (["SUSPENDED", "ARCHIVED"].includes(app.status)) return null;

    const generated = generatePwaManifest(
      {
        schoolId: app.schoolId,
        applicationId: app.id,
        appName: app.applicationName,
        shortName: app.shortName,
        androidPackage: app.identifier?.androidPackage ?? `com.arclivolabs.school.${cleanSlug.replace(/[^a-z0-9]/g, "")}`,
        version: app.configuration?.applicationVersion ?? "1.0.0",
        versionCode: app.configuration?.androidVersionCode ?? 1,
        primaryColor: app.branding.primaryColor,
        secondaryColor: app.branding.secondaryColor,
        backgroundColor: app.branding.backgroundColor,
        apiBaseUrl: app.configuration?.apiBaseUrl ?? "https://api.school.arclivolabs.com",
        startUrl: `/app/${cleanSlug}/`,
        features: [],
      },
      app.pwaManifest.stableId,
      cleanSlug,
    );

    const parsed = manifestSchema.safeParse(app.pwaManifest.manifestJson);
    const scope = `/app/${cleanSlug}/`;
    const validManifest =
      parsed.success && parsed.data.id === app.pwaManifest.stableId && parsed.data.scope === scope && parsed.data.start_url === `${scope}launch` &&
      parsed.data.icons.every(({ src }) => generated.icons.some((icon) => icon.src === src))
        ? parsed.data
        : generated;

    return {
      id: app.pwaManifest.id,
      source: "CONFIGURED_MANIFEST",
      version: app.configuration?.applicationVersion ?? "1.0.0",
      assetVersion: app.pwaManifest.assetVersion,
      schoolId: app.schoolId,
      schoolCode: app.school.schoolCode,
      schoolName: app.school.name,
      manifest: validManifest,
      logoAssetId: null,
      primaryColor: app.branding.primaryColor,
      secondaryColor: app.branding.secondaryColor,
      backgroundColor: app.branding.backgroundColor,
      supportEmail: app.branding.supportEmail,
      supportPhone: app.branding.supportPhone,
    };
  });
}
