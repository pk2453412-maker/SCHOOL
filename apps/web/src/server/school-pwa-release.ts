import "server-only";
import { headers } from "next/headers";
import { z } from "zod";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { resolveDistributionDomain } from "@/server/mobile-app-distribution.service";

const icon = z.object({ src: z.string(), sizes: z.string(), type: z.literal("image/png"), purpose: z.enum(["any", "maskable"]) });
const manifestSchema = z.object({
  id: z.string(), name: z.string(), short_name: z.string(), description: z.string(),
  start_url: z.string(), scope: z.string(), display: z.literal("standalone"),
  background_color: z.string().regex(/^#[a-f0-9]{6}$/i), theme_color: z.string().regex(/^#[a-f0-9]{6}$/i),
  icons: z.array(icon).min(1),
});
export async function loadSchoolPwaRelease(schoolSlug: string) {
  const hostname = (await headers()).get("x-arclivo-public-hostname");
  if (!hostname) return null;
  const domain = await resolveDistributionDomain(hostname);
  if (!domain || domain.schoolSlug !== schoolSlug) return null;
  const rows = await withTenantTransaction(getPrismaClient(), { schoolId: domain.schoolId }, (tx) =>
    tx.$queryRaw<Array<{ id: string; manifest: unknown; version: string; schoolCode: string; logoAssetId: string | null }>>`
      SELECT r.id, r.immutable_snapshot->'pwaManifest' AS manifest, r.version_name AS version, s.school_code AS "schoolCode",
        r.immutable_snapshot->>'pwaLogoAssetId' AS "logoAssetId"
      FROM application_distribution_configurations dc
      JOIN school_application_releases r ON r.id = dc.active_iphone_release_id AND r.school_id = dc.school_id
        AND r.application_id = dc.application_id AND r.platform = 'IPHONE_PWA' AND r.status = 'PUBLISHED'
      JOIN schools s ON s.id = dc.school_id
      JOIN school_applications app ON app.id=dc.application_id AND app.school_id=dc.school_id AND app.status NOT IN ('SUSPENDED','ARCHIVED')
      WHERE dc.school_id = ${domain.schoolId}::uuid AND dc.public_downloads_enabled
        AND r.immutable_snapshot->>'pwaStartUrl' = ${"https://" + domain.hostname + "/app/" + schoolSlug + "/launch"}
    `);
  const row = rows[0];
  const manifest = manifestSchema.safeParse(row?.manifest);
  if (!row || !manifest.success) return null;
  const scope = `/app/${schoolSlug}/`;
  if (manifest.data.id !== scope || manifest.data.start_url !== scope + "launch" || manifest.data.scope !== scope ||
      manifest.data.icons.some(({ src }) => ![`${scope}icons/icon-192.png`, `${scope}icons/icon-512.png`, `${scope}icons/maskable-512.png`].includes(src))) return null;
  return { id: row.id, version: row.version, schoolId: domain.schoolId, schoolCode: row.schoolCode,
    schoolName: domain.schoolName, manifest: manifest.data, logoAssetId: row.logoAssetId };
}
