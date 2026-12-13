import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getPrismaClient } from "@arclivo/database/client";
import { writeAuditEvent } from "@arclivo/database/audit";
import {
  buildSchoolSitemapEntries,
  generateSchoolRobotsTxt,
  matchActiveRedirect,
  normalizePageSlug,
  renderSitemapXml,
  runDeterministicSeoAudit,
  safeTextSchema,
  validateRedirectCandidate,
  verificationInputSchema,
  type WebsiteRedirectRule,
} from "@arclivo/website-builder";
import { invalidatePublishedWebsiteCache } from "@/server/public-website.service";
import { assembleReleaseSnapshotFromDatabase } from "@/server/website-snapshot";
import { runAuthorizedWebsiteTx, WebsitePublishingError } from "./publishing-auth";

const websiteSeoUpdateSchema = z
  .object({
    displayTitle: safeTextSchema.max(200).optional(),
    titleTemplate: safeTextSchema.max(120).optional(),
    defaultDescription: safeTextSchema.max(320).optional(),
    defaultLanguage: z.string().min(2).max(16).optional(),
    allowSearchIndexing: z.boolean().optional(),
    organizationType: z.enum(["School", "EducationalOrganization", "Organization"]).optional(),
    defaultOgImageAssetId: z.uuid().nullable().optional(),
  })
  .strict();

const pageSeoUpdateSchema = z
  .object({
    websitePageId: z.uuid(),
    seoTitle: safeTextSchema.max(200).optional(),
    metaDescription: safeTextSchema.max(320).optional(),
    canonicalPath: safeTextSchema.max(200).optional(),
    noIndex: z.boolean().optional(),
    noFollow: z.boolean().optional(),
    ogTitle: safeTextSchema.max(200).optional(),
    ogDescription: safeTextSchema.max(320).optional(),
    ogImageAssetId: z.uuid().nullable().optional(),
    alternateLanguages: z.record(z.string().max(16), z.string().max(200)).optional(),
  })
  .strict();

export async function getWebsiteSeoConfiguration(websiteId: string) {
  return runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.manage_seo", platformPermission: "platform.websites.manage_seo" },
    async (tx, ctx) => {
      const [website, settingsRows, pages, pageSeoRows, verificationRows, auditRows, redirects] = await Promise.all([
        tx.website.findUnique({
          where: { id: ctx.websiteId },
          include: { primaryDomain: { select: { hostname: true } } },
        }),
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "website_seo_settings" WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid LIMIT 1
        `.catch(() => []),
        tx.websitePage.findMany({
          where: { schoolId: ctx.schoolId, websiteId: ctx.websiteId, status: { not: "ARCHIVED" } },
          orderBy: { sortOrder: "asc" },
          select: { id: true, title: true, slug: true, seoTitle: true, seoDescription: true, status: true },
        }),
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "website_page_seo" WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid
        `.catch(() => []),
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "website_verification_records" WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid
        `.catch(() => []),
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "website_seo_audits" WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid
          ORDER BY "created_at" DESC LIMIT 1
        `.catch(() => []),
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "website_redirects" WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid
          ORDER BY "created_at" DESC
        `.catch(() => []),
      ]);

      let latestAuditFindings: Array<Record<string, unknown>> = [];
      if (auditRows[0]?.id) {
        latestAuditFindings = await tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "website_seo_issues" WHERE "school_id" = ${ctx.schoolId}::uuid AND "audit_id" = ${String(auditRows[0].id)}::uuid
        `.catch(() => []);
      }

      const sitemapEntries = buildSchoolSitemapEntries({
        canonicalHostname: website?.primaryDomain?.hostname ?? null,
        websitePublished: website?.publicationStatus === "PUBLISHED",
        allowSearchIndexing: settingsRows[0]?.allow_search_indexing !== false,
        entries: pages.map((p) => ({
          slug: p.slug,
          isDraftOrPrivate: p.status !== "PUBLISHED",
          priority: p.slug === "" ? 1.0 : 0.8,
        })),
        redirectSourcePaths: redirects.filter((r) => Boolean(r.is_enabled)).map((r) => String(r.source_path)),
      });

      return {
        website,
        seoSettings: settingsRows[0] ?? null,
        pages,
        pageSeoRows,
        verificationRows,
        redirects,
        latestAudit: auditRows[0] ?? null,
        latestAuditFindings,
        sitemapXmlPreview: renderSitemapXml(sitemapEntries),
      };
    },
  );
}

export async function updateWebsiteSeoSettings(websiteId: string, rawInput: unknown) {
  const input = websiteSeoUpdateSchema.parse(rawInput);
  const res = await runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.manage_seo", platformPermission: "platform.websites.manage_seo" },
    async (tx, ctx) => {
      await tx.$executeRaw`
        INSERT INTO "website_seo_settings" (
          "id", "school_id", "website_id", "display_title", "title_template", "default_description",
          "default_language", "default_og_image_asset_id", "allow_search_indexing", "organization_type", "updated_at"
        ) VALUES (
          ${randomUUID()}::uuid, ${ctx.schoolId}::uuid, ${ctx.websiteId}::uuid,
          ${input.displayTitle ?? ""}, ${input.titleTemplate ?? "%s"}, ${input.defaultDescription ?? null},
          ${input.defaultLanguage ?? "en"}, ${input.defaultOgImageAssetId ?? null}::uuid,
          ${input.allowSearchIndexing ?? true}, ${input.organizationType ?? "School"}, CURRENT_TIMESTAMP
        )
        ON CONFLICT ("website_id") DO UPDATE SET
          "display_title" = COALESCE(${input.displayTitle ?? null}, "website_seo_settings"."display_title"),
          "title_template" = COALESCE(${input.titleTemplate ?? null}, "website_seo_settings"."title_template"),
          "default_description" = COALESCE(${input.defaultDescription ?? null}, "website_seo_settings"."default_description"),
          "default_language" = COALESCE(${input.defaultLanguage ?? null}, "website_seo_settings"."default_language"),
          "default_og_image_asset_id" = COALESCE(${input.defaultOgImageAssetId ?? null}::uuid, "website_seo_settings"."default_og_image_asset_id"),
          "allow_search_indexing" = COALESCE(${input.allowSearchIndexing ?? null}::boolean, "website_seo_settings"."allow_search_indexing"),
          "organization_type" = COALESCE(${input.organizationType ?? null}, "website_seo_settings"."organization_type"),
          "updated_at" = CURRENT_TIMESTAMP
      `;
      await writeAuditEvent(tx, { schoolId: ctx.schoolId, actorId: ctx.actorId, action: "website.seo.updated", entityType: "Website", entityId: ctx.websiteId });
      return { schoolId: ctx.schoolId, saved: true };
    },
  );
  await invalidatePublishedWebsiteCache(res.schoolId);
  return res;
}

export async function updateWebsitePageSeoSettings(websiteId: string, rawInput: unknown) {
  const input = pageSeoUpdateSchema.parse(rawInput);
  return runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.manage_seo", platformPermission: "platform.websites.manage_seo" },
    async (tx, ctx) => {
      const page = await tx.websitePage.findFirst({
        where: { id: input.websitePageId, schoolId: ctx.schoolId, websiteId: ctx.websiteId },
        select: { id: true },
      });
      if (!page) throw new WebsitePublishingError("Target page not found for this school.", 404, "NOT_FOUND");

      await tx.websitePage.update({
        where: { id: page.id },
        data: {
          ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle || null } : {}),
          ...(input.metaDescription !== undefined ? { seoDescription: input.metaDescription || null } : {}),
          ...(input.ogImageAssetId !== undefined ? { seoImageAssetId: input.ogImageAssetId } : {}),
        },
      });

      await tx.$executeRaw`
        INSERT INTO "website_page_seo" (
          "id", "school_id", "website_id", "website_page_id", "seo_title", "meta_description",
          "canonical_path", "no_index", "no_follow", "og_title", "og_description", "og_image_asset_id",
          "alternate_languages", "updated_at"
        ) VALUES (
          ${randomUUID()}::uuid, ${ctx.schoolId}::uuid, ${ctx.websiteId}::uuid, ${page.id}::uuid,
          ${input.seoTitle ?? null}, ${input.metaDescription ?? null}, ${input.canonicalPath ?? null},
          ${input.noIndex ?? false}, ${input.noFollow ?? false}, ${input.ogTitle ?? null}, ${input.ogDescription ?? null},
          ${input.ogImageAssetId ?? null}::uuid, ${JSON.stringify(input.alternateLanguages ?? {})}::jsonb, CURRENT_TIMESTAMP
        )
        ON CONFLICT ("website_page_id") DO UPDATE SET
          "seo_title" = COALESCE(${input.seoTitle ?? null}, "website_page_seo"."seo_title"),
          "meta_description" = COALESCE(${input.metaDescription ?? null}, "website_page_seo"."meta_description"),
          "canonical_path" = COALESCE(${input.canonicalPath ?? null}, "website_page_seo"."canonical_path"),
          "no_index" = COALESCE(${input.noIndex ?? null}::boolean, "website_page_seo"."no_index"),
          "no_follow" = COALESCE(${input.noFollow ?? null}::boolean, "website_page_seo"."no_follow"),
          "og_title" = COALESCE(${input.ogTitle ?? null}, "website_page_seo"."og_title"),
          "og_description" = COALESCE(${input.ogDescription ?? null}, "website_page_seo"."og_description"),
          "og_image_asset_id" = COALESCE(${input.ogImageAssetId ?? null}::uuid, "website_page_seo"."og_image_asset_id"),
          "updated_at" = CURRENT_TIMESTAMP
      `;
      return { saved: true, websitePageId: page.id };
    },
  );
}

export async function saveWebsiteVerificationRecord(websiteId: string, rawInput: unknown) {
  const input = verificationInputSchema.parse(rawInput);
  return runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.manage_verification", platformPermission: "platform.websites.manage_seo" },
    async (tx, ctx) => {
      await tx.$executeRaw`
        INSERT INTO "website_verification_records" ("id", "school_id", "website_id", "provider", "method", "verification_token", "status", "created_by", "updated_at")
        VALUES (${randomUUID()}::uuid, ${ctx.schoolId}::uuid, ${ctx.websiteId}::uuid, ${input.provider}, ${input.method}, ${input.token}, 'CONFIGURED', ${ctx.actorId}::uuid, CURRENT_TIMESTAMP)
        ON CONFLICT ("school_id", "website_id", "provider", "method") DO UPDATE SET
          "verification_token" = EXCLUDED."verification_token", "status" = 'CONFIGURED', "updated_at" = CURRENT_TIMESTAMP
      `;
      await writeAuditEvent(tx, { schoolId: ctx.schoolId, actorId: ctx.actorId, action: "website.seo.verification_updated", entityType: "WebsiteVerificationRecord", metadata: { provider: input.provider, method: input.method } });
      return { saved: true, provider: input.provider, method: input.method };
    },
  );
}

export async function runAndSaveWebsiteSeoAudit(websiteId: string) {
  return runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.manage_seo", platformPermission: "platform.websites.manage_seo" },
    async (tx, ctx) => {
      const [assembled, redirectRows] = await Promise.all([
        assembleReleaseSnapshotFromDatabase(tx, { schoolId: ctx.schoolId, includeDraftPages: true }),
        tx.$queryRaw<Array<{ id: string; source_path: string; destination: string; status_code: number; is_enabled: boolean }>>`
          SELECT "id", "source_path", "destination", "status_code", "is_enabled"
          FROM "website_redirects" WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid
        `.catch(() => []),
      ]);
      if (!assembled) throw new WebsitePublishingError("Website snapshot missing.", 404, "NOT_FOUND");

      const report = runDeterministicSeoAudit({
        snapshot: assembled.snapshot,
        canonicalHostname: assembled.primaryHostname,
        websitePublished: true,
        redirects: redirectRows.map((r) => ({
          id: r.id,
          sourcePath: r.source_path,
          destination: r.destination,
          statusCode: r.status_code as 301 | 302 | 307 | 308,
          isEnabled: r.is_enabled,
        })),
      });

      const auditId = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "website_seo_audits" ("id", "school_id", "website_id", "score", "category_scores", "blocking_errors", "warnings_count", "passed_checks", "triggered_by")
        VALUES (${auditId}::uuid, ${ctx.schoolId}::uuid, ${ctx.websiteId}::uuid, ${report.score}::smallint, ${JSON.stringify(report.categoryScores)}::jsonb, ${report.blockingErrors}, ${report.warningsCount}, ${report.passedChecks}, ${ctx.actorId}::uuid)
      `;
      for (const issue of report.findings) {
        await tx.$executeRaw`
          INSERT INTO "website_seo_issues" ("id", "school_id", "audit_id", "severity", "category", "code", "page_slug", "message", "remediation")
          VALUES (${randomUUID()}::uuid, ${ctx.schoolId}::uuid, ${auditId}::uuid, ${issue.severity}, ${issue.category}, ${issue.code}, ${issue.pageSlug ?? null}, ${issue.message}, ${issue.remediation})
        `;
      }
      return { auditId, report };
    },
  );
}

export async function listWebsiteRedirects(websiteId: string) {
  return runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.manage_redirects", platformPermission: "platform.websites.manage_redirects" },
    async (tx, ctx) => {
      return tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT * FROM "website_redirects"
        WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid
        ORDER BY "created_at" DESC
      `.catch(() => []);
    },
  );
}

export async function createWebsiteRedirectRule(websiteId: string, rawInput: unknown) {
  const schema = z.object({
    sourcePath: z.string().min(1).max(240),
    destination: z.string().min(1).max(400),
    statusCode: z.union([z.literal(301), z.literal(302), z.literal(307), z.literal(308)]).default(301),
    reason: safeTextSchema.max(300).optional(),
    allowExternal: z.boolean().default(false),
  }).strict();
  const parsed = schema.parse(rawInput);

  const res = await runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.manage_redirects", platformPermission: "platform.websites.manage_redirects" },
    async (tx, ctx) => {
      const existingRows = await tx.$queryRaw<Array<{ id: string; source_path: string; destination: string; status_code: number; is_enabled: boolean }>>`
        SELECT "id", "source_path", "destination", "status_code", "is_enabled"
        FROM "website_redirects" WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid
      `.catch(() => []);

      const check = validateRedirectCandidate({
        sourcePath: parsed.sourcePath,
        destination: parsed.destination,
        statusCode: parsed.statusCode,
        allowExternal: parsed.allowExternal,
        existingRules: existingRows.map((r) => ({
          id: r.id,
          sourcePath: r.source_path,
          destination: r.destination,
          statusCode: r.status_code as 301 | 302 | 307 | 308,
          isEnabled: r.is_enabled,
        })),
      });
      if (!check.valid || !check.normalizedSource || !check.normalizedDestination) {
        throw new WebsitePublishingError(check.reason ?? "Invalid redirect rule.", 400, "INVALID_REDIRECT");
      }

      const id = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "website_redirects" ("id", "school_id", "website_id", "source_path", "destination", "status_code", "is_enabled", "reason", "created_by", "updated_at")
        VALUES (${id}::uuid, ${ctx.schoolId}::uuid, ${ctx.websiteId}::uuid, ${check.normalizedSource}, ${check.normalizedDestination}, ${parsed.statusCode}::smallint, true, ${parsed.reason ?? null}, ${ctx.actorId}::uuid, CURRENT_TIMESTAMP)
        ON CONFLICT ("school_id", "source_path") DO UPDATE SET
          "destination" = EXCLUDED."destination", "status_code" = EXCLUDED."status_code", "is_enabled" = true, "reason" = EXCLUDED."reason", "updated_at" = CURRENT_TIMESTAMP
      `;
      await writeAuditEvent(tx, { schoolId: ctx.schoolId, actorId: ctx.actorId, action: "website.redirect.saved", entityType: "WebsiteRedirect", entityId: id, metadata: { sourcePath: check.normalizedSource, destination: check.normalizedDestination } });
      return { id, schoolId: ctx.schoolId, sourcePath: check.normalizedSource, destination: check.normalizedDestination, statusCode: parsed.statusCode };
    },
  );
  await invalidatePublishedWebsiteCache(res.schoolId);
  return res;
}

export async function toggleWebsiteRedirectRule(websiteId: string, redirectId: string, isEnabled: boolean) {
  if (!z.uuid().safeParse(redirectId).success) throw new WebsitePublishingError("Invalid redirect identifier.", 400, "INVALID_INPUT");
  const res = await runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.manage_redirects", platformPermission: "platform.websites.manage_redirects" },
    async (tx, ctx) => {
      await tx.$executeRaw`
        UPDATE "website_redirects" SET "is_enabled" = ${Boolean(isEnabled)}, "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${redirectId}::uuid AND "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid
      `;
      return { schoolId: ctx.schoolId, id: redirectId, isEnabled: Boolean(isEnabled) };
    },
  );
  await invalidatePublishedWebsiteCache(res.schoolId);
  return res;
}

export async function resolvePublicRedirectForPath(schoolId: string, requestPath: string) {
  try {
    return await getPrismaClient().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_school_id', ${schoolId}::text, true)`;
      await tx.$executeRaw`SELECT set_config('app.public_website_resolution', 'enabled', true)`;
      const rows = await tx.$queryRaw<Array<{ id: string; source_path: string; destination: string; status_code: number; is_enabled: boolean }>>`
        SELECT "id", "source_path", "destination", "status_code", "is_enabled"
        FROM "website_redirects" WHERE "school_id" = ${schoolId}::uuid AND "is_enabled" = true
      `;
      return matchActiveRedirect(
        requestPath,
        rows.map((r) => ({
          id: r.id,
          sourcePath: r.source_path,
          destination: r.destination,
          statusCode: r.status_code as 301 | 302 | 307 | 308,
          isEnabled: r.is_enabled,
        })),
      );
    });
  } catch {
    return null;
  }
}

export async function loadPublicSitemapAndRobotsForSchool(
  schoolId: string,
  canonicalHostname: string | null,
  protocol: "https" | "http",
) {
  try {
    return await getPrismaClient().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_school_id', ${schoolId}::text, true)`;
      await tx.$executeRaw`SELECT set_config('app.public_website_resolution', 'enabled', true)`;

      const [website, seoRows, pages, pageSeoRows, redirects, notices, events, albums, jobs] = await Promise.all([
        tx.website.findUnique({ where: { schoolId }, select: { id: true, publicationStatus: true, defaultLocale: true } }),
        tx.$queryRaw<Array<{ allow_search_indexing: boolean }>>`SELECT "allow_search_indexing" FROM "website_seo_settings" WHERE "school_id" = ${schoolId}::uuid LIMIT 1`.catch(() => []),
        tx.websitePage.findMany({ where: { schoolId, status: "PUBLISHED" }, select: { id: true, slug: true, updatedAt: true } }),
        tx.$queryRaw<Array<{ website_page_id: string; no_index: boolean }>>`SELECT "website_page_id", "no_index" FROM "website_page_seo" WHERE "school_id" = ${schoolId}::uuid`.catch(() => []),
        tx.$queryRaw<Array<{ source_path: string }>>`SELECT "source_path" FROM "website_redirects" WHERE "school_id" = ${schoolId}::uuid AND "is_enabled" = true`.catch(() => []),
        tx.$queryRaw<Array<{ slug: string; updated_at: Date }>>`SELECT "slug", "updated_at" FROM "school_notices" WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "is_visible" = true AND "archived_at" IS NULL LIMIT 100`.catch(() => []),
        tx.$queryRaw<Array<{ slug: string; updated_at: Date }>>`SELECT "slug", "updated_at" FROM "school_events" WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "archived_at" IS NULL LIMIT 100`.catch(() => []),
        tx.$queryRaw<Array<{ slug: string; updated_at: Date }>>`SELECT "slug", "updated_at" FROM "gallery_albums" WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "archived_at" IS NULL LIMIT 80`.catch(() => []),
        tx.$queryRaw<Array<{ slug: string; updated_at: Date }>>`SELECT "slug", "updated_at" FROM "job_openings" WHERE "school_id" = ${schoolId}::uuid AND "status" = 'APPROVED' AND "is_open" = true AND "archived_at" IS NULL LIMIT 50`.catch(() => []),
      ]);

      const published = website?.publicationStatus === "PUBLISHED";
      const allowIndexing = seoRows[0]?.allow_search_indexing !== false;
      const noIndexSet = new Set(pageSeoRows.filter((p) => p.no_index).map((p) => p.website_page_id));

      const entries = [
        ...pages.map((p) => ({
          slug: normalizePageSlug(p.slug).slug,
          lastModified: p.updatedAt,
          noIndex: noIndexSet.has(p.id),
          priority: normalizePageSlug(p.slug).slug === "" ? 1.0 : 0.8,
        })),
        ...notices.map((n) => ({ slug: `notices/${n.slug}`, lastModified: n.updated_at, priority: 0.7 })),
        ...events.map((e) => ({ slug: `events/${e.slug}`, lastModified: e.updated_at, priority: 0.7 })),
        ...albums.map((a) => ({ slug: `gallery/${a.slug}`, lastModified: a.updated_at, priority: 0.6 })),
        ...jobs.map((j) => ({ slug: `careers/${j.slug}`, lastModified: j.updated_at, priority: 0.6 })),
      ];

      const sitemapItems = buildSchoolSitemapEntries({
        canonicalHostname,
        websitePublished: published,
        allowSearchIndexing: allowIndexing,
        protocol,
        entries,
        redirectSourcePaths: redirects.map((r) => r.source_path),
      });

      const robotsTxt = generateSchoolRobotsTxt({
        canonicalHostname,
        websitePublished: published,
        allowSearchIndexing: allowIndexing,
        protocol,
      });

      return { sitemapXml: renderSitemapXml(sitemapItems), robotsTxt };
    });
  } catch {
    const robotsTxt = generateSchoolRobotsTxt({
      canonicalHostname,
      websitePublished: false,
      allowSearchIndexing: false,
      protocol,
    });
    return { sitemapXml: renderSitemapXml([]), robotsTxt };
  }
}

export async function loadPublicPageSeoContext(schoolId: string) {
  try {
    return await getPrismaClient().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_school_id', ${schoolId}::text, true)`;
      await tx.$executeRaw`SELECT set_config('app.public_website_resolution', 'enabled', true)`;
      const [settingsRows, verificationRows, pageSeoRows] = await Promise.all([
        tx.$queryRaw<Array<Record<string, unknown>>>`SELECT * FROM "website_seo_settings" WHERE "school_id" = ${schoolId}::uuid LIMIT 1`.catch(() => []),
        tx.$queryRaw<Array<{ provider: string; method: string; verification_token: string }>>`SELECT "provider", "method", "verification_token" FROM "website_verification_records" WHERE "school_id" = ${schoolId}::uuid`.catch(() => []),
        tx.$queryRaw<Array<Record<string, unknown>>>`SELECT * FROM "website_page_seo" WHERE "school_id" = ${schoolId}::uuid`.catch(() => []),
      ]);
      return {
        settings: settingsRows[0] ?? null,
        verifications: verificationRows,
        pageSeoRows,
      };
    });
  } catch {
    return { settings: null, verifications: [], pageSeoRows: [] };
  }
}
