import "server-only";
import { createHash } from "node:crypto";
import { getPrismaClient } from "@arclivo/database/client";
import {
  collectSnapshotMediaAssetIds,
  isValidPreviewTokenFormat,
  releaseSnapshotSchema,
  type ReleaseSnapshot,
} from "@arclivo/website-builder";
import { assembleReleaseSnapshotFromDatabase, resolveApprovedWebsiteMediaMap } from "@/server/website-snapshot";

export interface PreviewRenderModel {
  schoolId: string;
  websiteId: string;
  pageSlug: string;
  canonicalHostname: string | null;
  snapshot: ReleaseSnapshot;
  mode: "preview";
}

export async function loadAuthorizedWebsitePreview(
  rawToken: string,
  requestedPageSlug?: string,
): Promise<PreviewRenderModel | null> {
  if (!isValidPreviewTokenFormat(rawToken)) {
    return null;
  }
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");

  return getPrismaClient().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.preview_token_resolution', 'enabled', true)`;
    await tx.$executeRaw`SELECT set_config('app.preview_token_hash', ${tokenHash}::text, true)`;

    const token = await tx.websitePreviewToken.findUnique({ where: { tokenHash } });
    if (!token || token.revokedAt !== null || token.expiresAt <= new Date()) {
      return null;
    }

    await tx.$executeRaw`SELECT set_config('app.current_school_id', ${token.schoolId}::text, true)`;

    const targetPageSlug = requestedPageSlug !== undefined ? requestedPageSlug : token.pageSlug;

    if (token.releaseId) {
      const [release, domain] = await Promise.all([
        tx.websiteRelease.findFirst({
          where: {
            id: token.releaseId,
            schoolId: token.schoolId,
            websiteId: token.websiteId,
          },
        }),
        tx.domain.findFirst({
          where: {
            schoolId: token.schoolId,
            isPrimary: true,
            isActive: true,
            lifecycleStatus: "ACTIVE",
            routingStatus: "ACTIVE",
          },
          select: { normalizedHostname: true },
        }),
      ]);

      if (release) {
        const parsed = releaseSnapshotSchema.safeParse(release.snapshot);
        if (parsed.success) {
          const assetIds = collectSnapshotMediaAssetIds({
            logoAssetId: parsed.data.school?.logoAssetId ?? null,
            faviconAssetId: parsed.data.school?.faviconAssetId ?? null,
            headerLogoAssetId: parsed.data.header.config.logoAssetId ?? null,
            pages: parsed.data.pages,
          });
          const media = await resolveApprovedWebsiteMediaMap(tx, token.schoolId, assetIds);
          return {
            schoolId: token.schoolId,
            websiteId: token.websiteId,
            pageSlug: targetPageSlug,
            canonicalHostname: domain?.normalizedHostname ?? null,
            snapshot: { ...parsed.data, media },
            mode: "preview",
          };
        }
      }
    }

    const assembled = await assembleReleaseSnapshotFromDatabase(tx, {
      schoolId: token.schoolId,
      includeDraftPages: true,
    });
    if (!assembled) {
      return null;
    }

    return {
      schoolId: token.schoolId,
      websiteId: assembled.websiteId,
      pageSlug: targetPageSlug,
      canonicalHostname: assembled.primaryHostname,
      snapshot: assembled.snapshot,
      mode: "preview",
    };
  });
}
