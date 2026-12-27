import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@arclivo/database/client";
import { writeAuditEvent } from "@arclivo/database/audit";
import {
  canonicalStringifySnapshot,
  collectSnapshotMediaAssetIds,
  compareWebsiteReleases,
  evaluateRollbackEligibility,
  isApprovalValidForRelease,
  releaseSnapshotSchema,
  validateReleaseCandidate,
  type MediaAssetValidationState,
  type ReleaseValidationReport,
  type WebsiteRedirectRule,
} from "@arclivo/website-builder";
import { invalidatePublishedWebsiteCache } from "@/server/public-website.service";
import { assembleReleaseSnapshotFromDatabase } from "@/server/website-snapshot";
import {
  assertComponentKeysEntitled,
  getWebsiteEntitlementsInTransaction,
} from "@/server/school/website-entitlements";
import {
  isScheduledPublishingEnabledForSchool,
  isWebsitePublishingPermittedForSchool,
  runAuthorizedPlatformPublishingTx,
  runAuthorizedWebsiteTx,
  WebsitePublishingError,
  type AuthorizedWebsiteContext,
} from "./publishing-auth";

function sha256Hex(payload: string): string {
  return createHash("sha256").update(payload).digest("hex");
}

async function loadMediaStatesForAssets(
  tx: Prisma.TransactionClient,
  schoolId: string,
  assetIds: readonly string[],
): Promise<Map<string, MediaAssetValidationState>> {
  const uniqueIds = [...new Set(assetIds.filter((id) => z.uuid().safeParse(id).success))];
  const map = new Map<string, MediaAssetValidationState>();
  if (uniqueIds.length === 0) return map;

  const [assets, refs, consents, profile] = await Promise.all([
    tx.fileAsset.findMany({
      where: { id: { in: uniqueIds }, schoolId },
      select: { id: true, schoolId: true, visibility: true, lifecycleStatus: true, category: true },
    }),
    tx.websiteMediaReference.findMany({
      where: { schoolId, fileAssetId: { in: uniqueIds } },
      select: { fileAssetId: true, approvedForPublic: true, consentStatus: true },
    }),
    tx.$queryRaw<Array<{ file_asset_id: string; approval_status: string }>>`
      SELECT "file_asset_id", "approval_status" FROM "publication_consent_records"
      WHERE "school_id" = ${schoolId}::uuid AND "file_asset_id" = ANY(${uniqueIds}::uuid[])
    `.catch(() => []),
    tx.schoolProfile.findUnique({ where: { schoolId }, select: { logoAssetId: true, faviconAssetId: true } }),
  ]);

  const refMap = new Map(refs.map((r) => [r.fileAssetId, r]));
  const consentMap = new Map(consents.map((c) => [c.file_asset_id, c.approval_status]));

  for (const a of assets) {
    const ref = refMap.get(a.id);
    const consentOverride = consentMap.get(a.id);
    const effectiveConsent = (consentOverride ?? ref?.consentStatus ?? "PENDING") as MediaAssetValidationState["consentStatus"];
    const isBrandAsset = profile?.logoAssetId === a.id || profile?.faviconAssetId === a.id;
    const isPublicActive =
      a.visibility === "PUBLIC" &&
      a.lifecycleStatus === "ACTIVE" &&
      ["WEBSITE", "GALLERY", "BANNERS", "BRANDING", "DOWNLOADS", "DISCLOSURES"].includes(String(a.category));

    map.set(a.id, {
      id: a.id,
      schoolId: a.schoolId,
      isPublicActive,
      consentStatus: isBrandAsset && effectiveConsent === "PENDING" ? "NOT_REQUIRED" : effectiveConsent,
      approvedForPublic:
        effectiveConsent === "REVOKED"
          ? false
          : Boolean(ref?.approvedForPublic || isBrandAsset),
    });
  }
  return map;
}

async function runValidationInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  websiteId: string,
  candidateSnapshot?: unknown,
): Promise<{
  report: ReleaseValidationReport;
  validationHash: string;
  assetIds: string[];
  schoolSlug: string;
  draftVersion: number;
  snapshot: z.infer<typeof releaseSnapshotSchema>;
}> {
  const [school, entitlements, assembled, redirectRows] = await Promise.all([
    tx.school.findUnique({ where: { id: schoolId }, select: { status: true, slug: true } }),
    getWebsiteEntitlementsInTransaction(tx, schoolId),
    assembleReleaseSnapshotFromDatabase(tx, { schoolId, includeDraftPages: true }),
    tx.$queryRaw<Array<{ id: string; source_path: string; destination: string; status_code: number; is_enabled: boolean }>>`
      SELECT "id", "source_path", "destination", "status_code", "is_enabled"
      FROM "website_redirects" WHERE "school_id" = ${schoolId}::uuid AND "website_id" = ${websiteId}::uuid
    `.catch(() => []),
  ]);

  if (!assembled || !school) {
    throw new WebsitePublishingError("Website snapshot or school configuration missing.", 404, "NOT_FOUND");
  }

  const parsedSnap = candidateSnapshot
    ? releaseSnapshotSchema.parse(candidateSnapshot)
    : assembled.snapshot;

  const assetIds = collectSnapshotMediaAssetIds({
    logoAssetId: parsedSnap.school?.logoAssetId ?? null,
    faviconAssetId: parsedSnap.school?.faviconAssetId ?? null,
    headerLogoAssetId: parsedSnap.header.config.logoAssetId ?? null,
    pages: parsedSnap.pages,
  });

  const mediaStates = await loadMediaStatesForAssets(tx, schoolId, assetIds);
  const redirects: WebsiteRedirectRule[] = redirectRows.map((r) => ({
    id: r.id,
    sourcePath: r.source_path,
    destination: r.destination,
    statusCode: r.status_code as 301 | 302 | 307 | 308,
    isEnabled: r.is_enabled,
  }));

  const unapprovedCms = await tx.$queryRaw<Array<{ title: string }>>`
    SELECT "title" FROM "cms_content_entries"
    WHERE "school_id" = ${schoolId}::uuid AND "status" = 'CHANGES_REQUESTED' AND "archived_at" IS NULL
    LIMIT 10
  `.catch(() => []);

  let componentsEntitled = true;
  try {
    const keys = parsedSnap.pages.flatMap((p) => p.content.sections.map((s) => s.component ?? s.componentId ?? ""));
    assertComponentKeysEntitled(entitlements, keys);
  } catch {
    componentsEntitled = false;
  }

  const websiteRow = await tx.website.findUnique({ where: { id: websiteId }, select: { draftVersion: true } });

  const report = validateReleaseCandidate({
    snapshot: parsedSnap,
    expectedSchoolId: schoolId,
    schoolStatus: school.status,
    subscriptionEligible: entitlements.canPublishWebsite,
    primaryHostname: assembled.primaryHostname,
    mediaStates,
    redirects,
    entitledPremiumComponents: componentsEntitled,
    unapprovedCmsReferences: unapprovedCms.map((c) => c.title),
  });

  const validationHash = sha256Hex(canonicalStringifySnapshot(parsedSnap));

  return {
    report,
    validationHash,
    assetIds,
    schoolSlug: school.slug,
    draftVersion: websiteRow?.draftVersion ?? 1,
    snapshot: parsedSnap,
  };
}

async function recordPublicationEvent(
  tx: Prisma.TransactionClient,
  ctx: { schoolId: string; websiteId: string; actorId: string },
  params: { releaseId?: string | null; eventType: string; reason?: string; metadata?: Record<string, unknown> },
) {
  await tx.$executeRaw`
    INSERT INTO "website_publication_events" ("id", "school_id", "website_id", "release_id", "event_type", "actor_id", "reason", "metadata")
    VALUES (${randomUUID()}::uuid, ${ctx.schoolId}::uuid, ${ctx.websiteId}::uuid, ${params.releaseId ?? null}::uuid, ${params.eventType}, ${ctx.actorId}::uuid, ${params.reason ?? null}, ${JSON.stringify(params.metadata ?? {})}::jsonb)
  `;
}

export async function validateWebsiteCandidate(websiteId: string) {
  return runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.view", platformPermission: "platform.websites.view" },
    async (tx, ctx) => {
      const validation = await runValidationInTx(tx, ctx.schoolId, ctx.websiteId);
      await recordPublicationEvent(tx, ctx, {
        eventType: "VALIDATED",
        metadata: { valid: validation.report.valid, validationHash: validation.validationHash, seoScore: validation.report.seoScore },
      });
      return {
        report: validation.report,
        validationHash: validation.validationHash,
        draftVersion: validation.draftVersion,
      };
    },
  );
}

export async function createImmutableCandidateRelease(
  websiteId: string,
  input: { label?: string; changeSummary?: string },
) {
  const schema = z.object({
    label: z.string().trim().min(1).max(120).optional(),
    changeSummary: z.string().trim().max(600).optional(),
  }).strict();
  const parsed = schema.parse(input);

  return runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.edit_content", platformPermission: "platform.websites.manage" },
    async (tx, ctx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${ctx.schoolId}), hashtext('website_releases'))`;

      const validation = await runValidationInTx(tx, ctx.schoolId, ctx.websiteId);
      const latest = await tx.websiteRelease.findFirst({
        where: { schoolId: ctx.schoolId, websiteId: ctx.websiteId },
        orderBy: { version: "desc" },
        select: { version: true },
      });

      const nextVersion = (latest?.version ?? 0) + 1;
      const releaseId = randomUUID();
      const status = validation.report.valid ? "DRAFT" : "VALIDATION_FAILED";

      await tx.$executeRaw`
        INSERT INTO "website_releases" (
          "id", "school_id", "website_id", "version", "label", "change_summary", "source_draft_version",
          "status", "validation_hash", "snapshot", "created_by", "created_at", "updated_at"
        ) VALUES (
          ${releaseId}::uuid, ${ctx.schoolId}::uuid, ${ctx.websiteId}::uuid, ${nextVersion},
          ${parsed.label ?? `v${nextVersion}`}, ${parsed.changeSummary ?? null}, ${validation.draftVersion},
          ${status}, ${validation.validationHash}, ${JSON.stringify(validation.snapshot)}::jsonb,
          ${ctx.actorId}::uuid, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `;

      for (const assetId of validation.assetIds) {
        await tx.$executeRaw`
          INSERT INTO "website_release_assets" ("id", "school_id", "release_id", "file_asset_id", "usage_kind")
          VALUES (${randomUUID()}::uuid, ${ctx.schoolId}::uuid, ${releaseId}::uuid, ${assetId}::uuid, 'release')
          ON CONFLICT DO NOTHING
        `;
      }

      await tx.website.update({
        where: { id: ctx.websiteId },
        data: { currentDraftReleaseId: releaseId },
      });

      await recordPublicationEvent(tx, ctx, {
        releaseId,
        eventType: "CREATED",
        reason: parsed.changeSummary ?? parsed.label,
        metadata: { version: nextVersion, valid: validation.report.valid },
      });

      return {
        id: releaseId,
        version: nextVersion,
        status,
        validationHash: validation.validationHash,
        report: validation.report,
      };
    },
  );
}

export async function listWebsiteReleasesAndStatus(websiteId: string) {
  return runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.view_versions", platformPermission: "platform.websites.view" },
    async (tx, ctx) => {
      const [website, releases, approvals, schedules, events, healthSnapshots] = await Promise.all([
        tx.website.findUnique({
          where: { id: ctx.websiteId },
          include: { primaryDomain: { select: { hostname: true, routingStatus: true } } },
        }),
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT "id", "version", "label", "change_summary", "source_draft_version", "status", "validation_hash",
                 "created_by", "approved_by", "approved_at", "published_by", "published_at", "created_at", "snapshot"
          FROM "website_releases"
          WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid
          ORDER BY "version" DESC LIMIT 40
        `,
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "website_publication_approvals"
          WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid
          ORDER BY "created_at" DESC LIMIT 20
        `.catch(() => []),
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "website_publication_schedules"
          WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid
          ORDER BY "scheduled_for" DESC LIMIT 15
        `.catch(() => []),
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "website_publication_events"
          WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid
          ORDER BY "created_at" DESC LIMIT 40
        `.catch(() => []),
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "website_health_snapshots"
          WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid
          ORDER BY "checked_at" DESC LIMIT 5
        `.catch(() => []),
      ]);

      return { website, releases, approvals, schedules, events, latestHealth: healthSnapshots[0] ?? null };
    },
  );
}

export async function getWebsiteReleaseDetail(websiteId: string, releaseId: string) {
  return runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.view_versions", platformPermission: "platform.websites.view" },
    async (tx, ctx) => {
      const releases = await tx.$queryRaw<Array<Record<string, unknown>>>`
        SELECT * FROM "website_releases"
        WHERE "id" = ${releaseId}::uuid AND "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid
        LIMIT 1
      `;
      const target = releases[0];
      if (!target) throw new WebsitePublishingError("Release not found.", 404, "NOT_FOUND");

      const website = await tx.website.findUnique({ where: { id: ctx.websiteId }, select: { publishedReleaseId: true } });
      let comparison = null;
      if (website?.publishedReleaseId && website.publishedReleaseId !== releaseId) {
        const activeRows = await tx.$queryRaw<Array<{ snapshot: unknown; version: number }>>`
          SELECT "snapshot", "version" FROM "website_releases"
          WHERE "id" = ${website.publishedReleaseId}::uuid AND "school_id" = ${ctx.schoolId}::uuid LIMIT 1
        `;
        const activeSnap = releaseSnapshotSchema.safeParse(activeRows[0]?.snapshot);
        const targetSnap = releaseSnapshotSchema.safeParse(target.snapshot);
        if (activeSnap.success && targetSnap.success) {
          comparison = compareWebsiteReleases(activeSnap.data, targetSnap.data);
        }
      }
      return { release: target, comparison };
    },
  );
}

export async function submitReleaseForPublicationApproval(websiteId: string, releaseId: string) {
  return runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.request_publication", platformPermission: "platform.websites.manage" },
    async (tx, ctx) => {
      const releases = await tx.$queryRaw<Array<{ id: string; status: string; snapshot: unknown; validation_hash: string | null; source_draft_version: number }>>`
        SELECT "id", "status", "snapshot", "validation_hash", "source_draft_version"
        FROM "website_releases" WHERE "id" = ${releaseId}::uuid AND "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid LIMIT 1
      `;
      const rel = releases[0];
      if (!rel) throw new WebsitePublishingError("Release not found.", 404, "NOT_FOUND");
      if (!["DRAFT", "VALIDATION_FAILED"].includes(rel.status)) {
        throw new WebsitePublishingError("Only draft releases can be submitted for publication approval.", 409, "INVALID_STATE");
      }

      const validation = await runValidationInTx(tx, ctx.schoolId, ctx.websiteId, rel.snapshot);
      if (!validation.report.valid) {
        await tx.$executeRaw`
          UPDATE "website_releases" SET "status" = 'VALIDATION_FAILED', "validation_hash" = ${validation.validationHash}, "updated_at" = CURRENT_TIMESTAMP
          WHERE "id" = ${releaseId}::uuid AND "school_id" = ${ctx.schoolId}::uuid
        `;
        throw new WebsitePublishingError(
          "Release failed blocking pre-publication validation checks.",
          409,
          "VALIDATION_FAILED",
          { report: validation.report },
        );
      }

      await tx.$executeRaw`
        UPDATE "website_releases" SET "status" = 'PENDING_APPROVAL', "validation_hash" = ${validation.validationHash}, "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${releaseId}::uuid AND "school_id" = ${ctx.schoolId}::uuid
      `;
      const approvalId = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "website_publication_approvals" ("id", "school_id", "website_id", "release_id", "validation_hash", "source_draft_version", "status", "submitted_by")
        VALUES (${approvalId}::uuid, ${ctx.schoolId}::uuid, ${ctx.websiteId}::uuid, ${releaseId}::uuid, ${validation.validationHash}, ${rel.source_draft_version}, 'PENDING_APPROVAL', ${ctx.actorId}::uuid)
      `;
      await recordPublicationEvent(tx, ctx, { releaseId, eventType: "SUBMITTED", metadata: { approvalId, validationHash: validation.validationHash } });
      return { releaseId, approvalId, status: "PENDING_APPROVAL", validationHash: validation.validationHash };
    },
  );
}

export async function decideReleaseApproval(
  websiteId: string,
  releaseId: string,
  input: { decision: "APPROVED" | "CHANGES_REQUESTED"; comment?: string },
) {
  const schema = z.object({ decision: z.enum(["APPROVED", "CHANGES_REQUESTED"]), comment: z.string().trim().max(1000).optional() }).strict();
  const parsed = schema.parse(input);

  return runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.approve_publication", platformPermission: "platform.websites.approve" },
    async (tx, ctx) => {
      const releases = await tx.$queryRaw<Array<{ id: string; status: string; validation_hash: string | null }>>`
        SELECT "id", "status", "validation_hash" FROM "website_releases"
        WHERE "id" = ${releaseId}::uuid AND "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid LIMIT 1
      `;
      const rel = releases[0];
      if (!rel || rel.status !== "PENDING_APPROVAL" || !rel.validation_hash) {
        throw new WebsitePublishingError("Candidate release is not awaiting publication approval.", 409, "INVALID_STATE");
      }

      const approvals = await tx.$queryRaw<Array<{ id: string; submitted_by: string; validation_hash: string }>>`
        SELECT "id", "submitted_by", "validation_hash" FROM "website_publication_approvals"
        WHERE "school_id" = ${ctx.schoolId}::uuid AND "release_id" = ${releaseId}::uuid AND "status" = 'PENDING_APPROVAL'
        ORDER BY "created_at" DESC LIMIT 1
      `;
      const pending = approvals[0];
      if (!pending) throw new WebsitePublishingError("Pending approval record missing.", 404, "NOT_FOUND");

      if (parsed.decision === "APPROVED") {
        const allowSelf = process.env.ALLOW_SELF_WEBSITE_APPROVAL === "true" || process.env.NODE_ENV !== "production";
        const authCheck = isApprovalValidForRelease({
          approvalStatus: "APPROVED",
          approvedHash: pending.validation_hash,
          candidateValidationHash: rel.validation_hash,
          submittedByUserId: pending.submitted_by,
          approvedByUserId: ctx.actorId,
          requireSeparationOfDuties: !allowSelf,
        });
        if (!authCheck.valid) {
          throw new WebsitePublishingError(authCheck.reason ?? "Approval check failed.", 409, "APPROVAL_BLOCKED");
        }
      }

      const nextReleaseStatus = parsed.decision === "APPROVED" ? "APPROVED" : "DRAFT";
      await tx.$executeRaw`
        UPDATE "website_publication_approvals"
        SET "status" = ${parsed.decision}, "decided_by" = ${ctx.actorId}::uuid, "comment" = ${parsed.comment ?? null}, "decided_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${pending.id}::uuid AND "school_id" = ${ctx.schoolId}::uuid
      `;
      await tx.$executeRaw`
        UPDATE "website_releases"
        SET "status" = ${nextReleaseStatus}, "approved_by" = ${parsed.decision === "APPROVED" ? ctx.actorId : null}::uuid,
            "approved_at" = ${parsed.decision === "APPROVED" ? new Date() : null}::timestamptz, "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${releaseId}::uuid AND "school_id" = ${ctx.schoolId}::uuid
      `;
      await recordPublicationEvent(tx, ctx, { releaseId, eventType: parsed.decision, reason: parsed.comment });
      await writeAuditEvent(tx, { schoolId: ctx.schoolId, actorId: ctx.actorId, action: `website.release.${parsed.decision.toLowerCase()}`, entityType: "WebsiteRelease", entityId: releaseId });

      return { releaseId, status: nextReleaseStatus };
    },
  );
}

async function activateApprovedReleaseAtomic(
  tx: Prisma.TransactionClient,
  ctx: AuthorizedWebsiteContext,
  releaseId: string,
  actionType: "PUBLISHED" | "ROLLED_BACK",
  reason?: string,
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${ctx.websiteId}), hashtext('publish'))`;

  const relRows = await tx.$queryRaw<Array<{ id: string; version: number; status: string; snapshot: unknown; validation_hash: string | null }>>`
    SELECT "id", "version", "status", "snapshot", "validation_hash" FROM "website_releases"
    WHERE "id" = ${releaseId}::uuid AND "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid LIMIT 1
  `;
  const rel = relRows[0];
  if (!rel) throw new WebsitePublishingError("Candidate release not found.", 404, "NOT_FOUND");

  const validation = await runValidationInTx(tx, ctx.schoolId, ctx.websiteId, rel.snapshot);
  if (!isWebsitePublishingPermittedForSchool(validation.schoolSlug)) {
    throw new WebsitePublishingError(
      "Website publishing is disabled (WEBSITE_PUBLISHING_ENABLED=false).",
      403,
      "PUBLISHING_DISABLED",
    );
  }
  if (!validation.report.valid) {
    throw new WebsitePublishingError("Pre-publish validation failed; active site preserved.", 409, "VALIDATION_FAILED", {
      report: validation.report,
    });
  }

  if (actionType === "PUBLISHED") {
    const approvalRows = await tx.$queryRaw<Array<{ status: string; validation_hash: string }>>`
      SELECT "status", "validation_hash" FROM "website_publication_approvals"
      WHERE "school_id" = ${ctx.schoolId}::uuid AND "release_id" = ${releaseId}::uuid AND "status" = 'APPROVED'
      ORDER BY "decided_at" DESC LIMIT 1
    `;
    const latestApproval = approvalRows[0];
    if (!latestApproval || latestApproval.validation_hash !== validation.validationHash) {
      throw new WebsitePublishingError(
        "Approved release validation hash mismatch or missing explicit approval.",
        409,
        "APPROVAL_REQUIRED",
      );
    }
  }

  const now = new Date();
  await tx.$executeRaw`
    UPDATE "website_releases" SET "status" = 'SUPERSEDED', "updated_at" = CURRENT_TIMESTAMP
    WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid AND "status" = 'PUBLISHED' AND "id" <> ${releaseId}::uuid
  `;
  await tx.$executeRaw`
    UPDATE "website_releases" SET "status" = 'PUBLISHED', "published_by" = ${ctx.actorId}::uuid, "published_at" = ${now}::timestamptz, "updated_at" = CURRENT_TIMESTAMP
    WHERE "id" = ${releaseId}::uuid AND "school_id" = ${ctx.schoolId}::uuid
  `;
  await tx.website.update({
    where: { id: ctx.websiteId },
    data: { publishedReleaseId: releaseId, publicationStatus: "PUBLISHED", publishedAt: now },
  });
  await tx.websitePublication.create({
    data: {
      id: randomUUID(),
      schoolId: ctx.schoolId,
      websiteId: ctx.websiteId,
      releaseId,
      action: actionType,
      publishedBy: ctx.actorId,
      notes: reason ?? null,
      publishedAt: now,
    },
  });
  await tx.$executeRaw`
    INSERT INTO "publication_outbox_events" ("id", "school_id", "website_id", "release_id", "event_type", "payload")
    VALUES (${randomUUID()}::uuid, ${ctx.schoolId}::uuid, ${ctx.websiteId}::uuid, ${releaseId}::uuid, 'CACHE_INVALIDATE_AND_HEALTH_CHECK', ${JSON.stringify({ version: rel.version, actionType })}::jsonb)
  `;
  await recordPublicationEvent(tx, ctx, { releaseId, eventType: actionType, reason, metadata: { version: rel.version } });
  await writeAuditEvent(tx, { schoolId: ctx.schoolId, actorId: ctx.actorId, action: `website.release.${actionType.toLowerCase()}`, entityType: "WebsiteRelease", entityId: releaseId, metadata: { version: rel.version } });

  const websiteMeta = await tx.website.findUnique({
    where: { id: ctx.websiteId },
    include: { primaryDomain: { select: { hostname: true, routingStatus: true, certificateStatus: true } } },
  });

  const routingAvailable = Boolean(websiteMeta?.primaryDomain?.routingStatus === "ACTIVE" || process.env.NODE_ENV !== "production");
  const httpsVerified = Boolean(websiteMeta?.primaryDomain?.certificateStatus === "ACTIVE");
  const healthOk = routingAvailable;

  await tx.$executeRaw`
    INSERT INTO "website_health_snapshots" ("id", "school_id", "website_id", "release_id", "release_activated", "routing_available", "https_verified", "health_checks_ok", "details")
    VALUES (${randomUUID()}::uuid, ${ctx.schoolId}::uuid, ${ctx.websiteId}::uuid, ${releaseId}::uuid, true, ${routingAvailable}, ${httpsVerified}, ${healthOk}, ${JSON.stringify({ primaryHostname: websiteMeta?.primaryDomain?.hostname ?? null, sitemapReady: true, robotsReady: true })}::jsonb)
  `;

  return { schoolId: ctx.schoolId, releaseId, version: rel.version, routingAvailable, httpsVerified, healthOk };
}

export async function publishApprovedWebsiteRelease(websiteId: string, releaseId: string) {
  const result = await runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.publish", platformPermission: "platform.websites.publish" },
    async (tx, ctx) => activateApprovedReleaseAtomic(tx, ctx, releaseId, "PUBLISHED"),
  );
  await invalidatePublishedWebsiteCache(result.schoolId, result.releaseId);
  return result;
}

export async function scheduleWebsiteReleasePublication(
  websiteId: string,
  releaseId: string,
  input: { scheduledForIso: string; timezone: string },
) {
  const schema = z.object({ scheduledForIso: z.iso.datetime({ offset: true }), timezone: z.string().min(2).max(64) }).strict();
  const parsed = schema.parse(input);
  const when = new Date(parsed.scheduledForIso);
  if (when.getTime() <= Date.now()) {
    throw new WebsitePublishingError("Scheduled timestamp must be in the future.", 400, "INVALID_SCHEDULE_TIME");
  }

  return runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.schedule_publication", platformPermission: "platform.websites.publish" },
    async (tx, ctx) => {
      const [school, entitlements, relRows] = await Promise.all([
        tx.school.findUnique({ where: { id: ctx.schoolId }, select: { slug: true } }),
        getWebsiteEntitlementsInTransaction(tx, ctx.schoolId),
        tx.$queryRaw<Array<{ status: string }>>`SELECT "status" FROM "website_releases" WHERE "id" = ${releaseId}::uuid AND "school_id" = ${ctx.schoolId}::uuid LIMIT 1`,
      ]);
      if (!school || !isScheduledPublishingEnabledForSchool(school.slug)) {
        throw new WebsitePublishingError("Scheduled publication is disabled cleanly via configuration.", 403, "SCHEDULED_PUBLISHING_DISABLED");
      }
      if (!entitlements.canSchedulePublication) {
        throw new WebsitePublishingError("Active plan does not include scheduled website publication.", 403, "ENTITLEMENT_REQUIRED");
      }
      if (!relRows[0] || relRows[0].status !== "APPROVED") {
        throw new WebsitePublishingError("Only approved candidate releases can be scheduled.", 409, "APPROVAL_REQUIRED");
      }

      const scheduleId = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "website_publication_schedules" ("id", "school_id", "website_id", "release_id", "scheduled_for", "timezone", "status", "scheduled_by")
        VALUES (${scheduleId}::uuid, ${ctx.schoolId}::uuid, ${ctx.websiteId}::uuid, ${releaseId}::uuid, ${when}::timestamptz, ${parsed.timezone}, 'SCHEDULED', ${ctx.actorId}::uuid)
      `;
      await tx.$executeRaw`
        UPDATE "website_releases" SET "status" = 'SCHEDULED', "updated_at" = CURRENT_TIMESTAMP
        WHERE "id" = ${releaseId}::uuid AND "school_id" = ${ctx.schoolId}::uuid
      `;
      await recordPublicationEvent(tx, ctx, { releaseId, eventType: "SCHEDULED", reason: `${parsed.scheduledForIso} (${parsed.timezone})` });
      return { scheduleId, releaseId, status: "SCHEDULED", scheduledFor: when.toISOString() };
    },
  );
}

export async function rollbackWebsiteToHistoricalRelease(websiteId: string, releaseId: string, reason: string) {
  const cleanReason = z.string().trim().min(3).max(400).parse(reason);
  const result = await runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.rollback", platformPermission: "platform.websites.rollback" },
    async (tx, ctx) => {
      const [website, targetRows] = await Promise.all([
        tx.website.findUnique({ where: { id: ctx.websiteId }, select: { publishedReleaseId: true } }),
        tx.$queryRaw<Array<{ id: string; version: number; snapshot: unknown }>>`
          SELECT "id", "version", "snapshot" FROM "website_releases"
          WHERE "id" = ${releaseId}::uuid AND "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid LIMIT 1
        `,
      ]);
      const target = targetRows[0];
      if (!target) throw new WebsitePublishingError("Target rollback release not found.", 404, "NOT_FOUND");
      const snap = releaseSnapshotSchema.parse(target.snapshot);
      const assetIds = collectSnapshotMediaAssetIds({
        logoAssetId: snap.school?.logoAssetId ?? null,
        faviconAssetId: snap.school?.faviconAssetId ?? null,
        headerLogoAssetId: snap.header.config.logoAssetId ?? null,
        pages: snap.pages,
      });
      const mediaStates = await loadMediaStatesForAssets(tx, ctx.schoolId, assetIds);
      const eligibility = evaluateRollbackEligibility({
        targetReleaseVersion: target.version,
        targetSnapshot: snap,
        expectedSchoolId: ctx.schoolId,
        mediaStates,
        currentActiveReleaseId: website?.publishedReleaseId ?? null,
        targetReleaseId: target.id,
      });
      if (!eligibility.eligible) {
        throw new WebsitePublishingError(eligibility.reasons.join(" "), 409, "ROLLBACK_BLOCKED", { reasons: eligibility.reasons });
      }
      return activateApprovedReleaseAtomic(tx, ctx, releaseId, "ROLLED_BACK", cleanReason);
    },
  );
  await invalidatePublishedWebsiteCache(result.schoolId, result.releaseId);
  return result;
}

export async function unpublishSchoolWebsite(websiteId: string, reason: string) {
  const cleanReason = z.string().trim().min(4).max(400).parse(reason);
  const res = await runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.unpublish", platformPermission: "platform.websites.unpublish" },
    async (tx, ctx) => {
      await tx.website.update({
        where: { id: ctx.websiteId },
        data: { publicationStatus: "UNPUBLISHED" },
      });
      await recordPublicationEvent(tx, ctx, { eventType: "UNPUBLISHED", reason: cleanReason });
      await writeAuditEvent(tx, { schoolId: ctx.schoolId, actorId: ctx.actorId, action: "website.unpublished", entityType: "Website", entityId: ctx.websiteId, metadata: { reason: cleanReason } });
      return { schoolId: ctx.schoolId, websiteId: ctx.websiteId, publicationStatus: "UNPUBLISHED" };
    },
  );
  await invalidatePublishedWebsiteCache(res.schoolId);
  return res;
}

type PublishingRow = {
  id: string; websiteId: string; school: string; status: string; detail: string | null; at: Date;
};

export async function listPlatformPublishingControlCenter(section: "queue" | "scheduled" | "history" | "seo-issues", page: number) {
  const permission = section === "seo-issues" ? "platform.websites.manage_seo" : "platform.websites.view";
  const offset = (page - 1) * 25;
  return runAuthorizedPlatformPublishingTx(permission, async (tx) => {
    if (section === "queue") return tx.$queryRaw<PublishingRow[]>`
      SELECT a.id, a.website_id AS "websiteId", s.name AS school, a.status,
        'Release v' || r.version AS detail, a.created_at AS at
      FROM website_publication_approvals a JOIN schools s ON s.id = a.school_id
      JOIN website_releases r ON r.id = a.release_id AND r.school_id = a.school_id AND r.website_id = a.website_id
      WHERE a.status = 'PENDING_APPROVAL' AND r.status = 'PENDING_APPROVAL'
      ORDER BY a.created_at, a.id LIMIT 26 OFFSET ${offset}`;
    if (section === "scheduled") return tx.$queryRaw<PublishingRow[]>`
      SELECT sc.id, sc.website_id AS "websiteId", s.name AS school, sc.status,
        concat_ws(' · ', 'Release v' || r.version, sc.timezone, sc.failure_reason, sc.cancel_reason) AS detail,
        sc.scheduled_for AS at
      FROM website_publication_schedules sc JOIN schools s ON s.id = sc.school_id
      JOIN website_releases r ON r.id = sc.release_id AND r.school_id = sc.school_id AND r.website_id = sc.website_id
      ORDER BY (sc.status = 'SCHEDULED') DESC, CASE WHEN sc.status = 'SCHEDULED' THEN sc.scheduled_for END,
        sc.scheduled_for DESC, sc.id LIMIT 26 OFFSET ${offset}`;
    if (section === "history") return tx.$queryRaw<PublishingRow[]>`
      SELECT e.id, e.website_id AS "websiteId", s.name AS school, e.event_type AS status,
        e.reason AS detail, e.created_at AS at
      FROM website_publication_events e JOIN schools s ON s.id = e.school_id
      ORDER BY e.created_at DESC, e.id LIMIT 26 OFFSET ${offset}`;
    return tx.$queryRaw<PublishingRow[]>`
      WITH latest AS (SELECT DISTINCT ON (school_id, website_id) * FROM website_seo_audits
        ORDER BY school_id, website_id, created_at DESC, id DESC)
      SELECT au.id, au.website_id AS "websiteId", s.name AS school,
        CASE WHEN au.blocking_errors > 0 THEN 'BLOCKED' ELSE 'WARNINGS' END AS status,
        concat('Score ', au.score, '/100 · ', au.blocking_errors, ' blocking · ', au.warnings_count, ' warnings') AS detail,
        au.created_at AS at
      FROM latest au JOIN schools s ON s.id = au.school_id
      WHERE au.blocking_errors > 0 OR au.warnings_count > 0
      ORDER BY au.blocking_errors DESC, au.created_at DESC, au.id LIMIT 26 OFFSET ${offset}`;
  });
}
