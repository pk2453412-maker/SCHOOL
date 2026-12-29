import "server-only";
import { writeSchoolFiles, lockSchoolStorage } from "@/server/school/storage-quota";
import { createHash, randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { writeAuditEvent } from "@arclivo/database/audit";
import { authorizeSchoolPermissionInTransaction, type VerifiedSchoolActor } from "@arclivo/permissions/server";
import { getStorageRoot, resolveSafeStoragePath } from "@arclivo/storage";
import { buildPublicWebsiteMediaUrl, collectSnapshotMediaAssetIds, type ReleaseSnapshot } from "@arclivo/website-builder";
import {
  WebsiteMediaError,
  hasValidWebsiteMediaSignature,
  stripImageMetadataSegments,
} from "@/server/school/website-media.service";
import { assertWebsiteBuilderWriteEntitlement } from "@/server/school/website-entitlements";

const categoryToEnum = {
  website: "WEBSITE",
  gallery: "GALLERY",
  banners: "BANNERS",
  branding: "BRANDING",
  downloads: "DOWNLOADS",
  disclosures: "DISCLOSURES",
  videos: "VIDEOS",
} as const;

const enumToCategory: Record<string, keyof typeof categoryToEnum> = {
  WEBSITE: "website",
  GALLERY: "gallery",
  BANNERS: "banners",
  BRANDING: "branding",
  DOWNLOADS: "downloads",
  DISCLOSURES: "disclosures",
  VIDEOS: "videos",
};

export interface EnrichedMediaAssetItem {
  assetId: string;
  filename: string;
  category: string;
  mimeType: string;
  sizeBytes: string;
  checksumSha256: string | null;
  approvedForPublic: boolean;
  consentStatus: "NOT_REQUIRED" | "PENDING" | "VERIFIED" | "REVOKED";
  altText: string;
  publicUrl: string;
  createdAt: string;
  updatedAt: string;
  usedInDraftPages: Array<{ pageId: string; title: string; slug: string }>;
  usedInPublishedRelease: boolean;
  usedInBranding: boolean;
  duplicateOfAssetId: string | null;
  usageCount: number;
}

function requireSchoolContext(actor: VerifiedSchoolActor): string {
  if (!actor.schoolId) {
    throw new WebsiteMediaError("Verified school context is required.", 403, "FORBIDDEN");
  }
  return actor.schoolId;
}

export async function listSchoolWebsiteMediaLibraryData(actor: VerifiedSchoolActor): Promise<{
  items: EnrichedMediaAssetItem[];
  storageSummary: {
    totalBytes: number;
    totalFiles: number;
    approvedFiles: number;
    duplicateCount: number;
  };
}> {
  const schoolId = requireSchoolContext(actor);
  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId ?? undefined,
    },
    async (tx) => {
      const decision = await authorizeSchoolPermissionInTransaction(tx, {
        actor,
        permission: "school.website.manage_media",
      });
      if (!decision.allowed) {
        throw new WebsiteMediaError("Media permission required.", 403, "FORBIDDEN");
      }

      const refs = await tx.websiteMediaReference.findMany({
        where: { schoolId, fileAsset: { lifecycleStatus: "ACTIVE" } },
        include: {
          fileAsset: {
            select: {
              id: true,
              originalFilename: true,
              mimeType: true,
              sizeBytes: true,
              checksumSha256: true,
              category: true,
              createdAt: true,
              updatedAt: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      const website = await tx.website.findUnique({
        where: { schoolId },
        include: {
          settings: true,
          pages: {
            where: { status: { not: "ARCHIVED" } },
            select: { id: true, title: true, slug: true, content: true, seoImageAssetId: true },
          },
          publishedRelease: { select: { snapshot: true } },
        },
      });

      const profile = await tx.schoolProfile.findUnique({
        where: { schoolId },
        select: { logoAssetId: true, faviconAssetId: true },
      });

      const pageUsageMap = new Map<string, Array<{ pageId: string; title: string; slug: string }>>();
      for (const page of website?.pages ?? []) {
        const serialized = JSON.stringify(page.content ?? {});
        for (const ref of refs) {
          if (serialized.includes(ref.fileAssetId) || page.seoImageAssetId === ref.fileAssetId) {
            const list = pageUsageMap.get(ref.fileAssetId) ?? [];
            if (!list.some((p) => p.pageId === page.id)) {
              list.push({ pageId: page.id, title: page.title, slug: page.slug });
            }
            pageUsageMap.set(ref.fileAssetId, list);
          }
        }
      }

      const publishedAssetIds = new Set<string>();
      if (website?.publishedRelease?.snapshot) {
        const snap = website.publishedRelease.snapshot as unknown as ReleaseSnapshot;
        for (const id of collectSnapshotMediaAssetIds(snap)) {
          publishedAssetIds.add(id);
        }
      }

      const firstSeenChecksum = new Map<string, string>();
      for (let i = refs.length - 1; i >= 0; i--) {
        const sha = refs[i]?.fileAsset.checksumSha256;
        if (sha && !firstSeenChecksum.has(sha)) {
          firstSeenChecksum.set(sha, refs[i]!.fileAssetId);
        }
      }

      let totalBytes = 0;
      let approvedFiles = 0;
      let duplicateCount = 0;
      const headerCfg = (website?.settings?.headerConfig ?? {}) as Record<string, unknown>;

      const items: EnrichedMediaAssetItem[] = refs.map((ref) => {
        const sizeNum = Number(ref.fileAsset.sizeBytes);
        totalBytes += sizeNum;
        if (ref.approvedForPublic) approvedFiles += 1;

        const usedInDraftPages = pageUsageMap.get(ref.fileAssetId) ?? [];
        const usedInPublishedRelease = publishedAssetIds.has(ref.fileAssetId);
        const usedInBranding =
          profile?.logoAssetId === ref.fileAssetId ||
          profile?.faviconAssetId === ref.fileAssetId ||
          headerCfg.logoAssetId === ref.fileAssetId;

        const sha = ref.fileAsset.checksumSha256;
        const duplicateOfAssetId =
          sha && firstSeenChecksum.get(sha) && firstSeenChecksum.get(sha) !== ref.fileAssetId
            ? firstSeenChecksum.get(sha)!
            : null;
        if (duplicateOfAssetId) duplicateCount += 1;

        return {
          assetId: ref.fileAssetId,
          filename: ref.fileAsset.originalFilename,
          category: enumToCategory[ref.fileAsset.category] ?? "website",
          mimeType: ref.fileAsset.mimeType,
          sizeBytes: ref.fileAsset.sizeBytes.toString(),
          checksumSha256: sha,
          approvedForPublic: ref.approvedForPublic,
          consentStatus: ref.consentStatus,
          altText: ref.altText ?? "",
          publicUrl: buildPublicWebsiteMediaUrl(schoolId, ref.fileAssetId),
          createdAt: ref.fileAsset.createdAt.toISOString(),
          updatedAt: ref.fileAsset.updatedAt.toISOString(),
          usedInDraftPages,
          usedInPublishedRelease,
          usedInBranding,
          duplicateOfAssetId,
          usageCount:
            usedInDraftPages.length + (usedInPublishedRelease ? 1 : 0) + (usedInBranding ? 1 : 0),
        };
      });

      return {
        items,
        storageSummary: {
          totalBytes,
          totalFiles: items.length,
          approvedFiles,
          duplicateCount,
        },
      };
    },
  );
}

const updateMediaMetadataSchema = z
  .object({
    filename: z.string().trim().min(1).max(200).optional(),
    altText: z.string().trim().max(300).optional(),
    category: z.enum(["website", "gallery", "banners", "branding", "downloads", "disclosures", "videos"]).optional(),
    approvedForPublic: z.boolean().optional(),
    consentStatus: z.enum(["NOT_REQUIRED", "PENDING", "VERIFIED"]).optional(),
  })
  .strict();

export async function updateSchoolWebsiteMediaMetadata(
  actor: VerifiedSchoolActor,
  assetId: string,
  rawInput: unknown,
) {
  if (!z.uuid().safeParse(assetId).success) {
    throw new WebsiteMediaError("Invalid media asset identifier.", 400, "INVALID_ASSET_ID");
  }
  const parsed = updateMediaMetadataSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new WebsiteMediaError("Invalid media metadata update payload.", 400, "INVALID_INPUT");
  }
  const schoolId = requireSchoolContext(actor);

  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId ?? undefined,
    },
    async (tx) => {
      const decision = await authorizeSchoolPermissionInTransaction(tx, {
        actor,
        permission: "school.website.manage_media",
      });
      if (!decision.allowed) {
        throw new WebsiteMediaError("Media permission required.", 403, "FORBIDDEN");
      }

      const ref = await tx.websiteMediaReference.findFirst({
        where: { schoolId, fileAssetId: assetId },
        include: { fileAsset: true },
      });
      if (!ref || ref.fileAsset.lifecycleStatus !== "ACTIVE") {
        throw new WebsiteMediaError("Media asset not found for this school.", 404, "ASSET_NOT_FOUND");
      }

      const nextConsent = parsed.data.consentStatus ?? ref.consentStatus;
      const nextApproved =
        parsed.data.approvedForPublic !== undefined
          ? parsed.data.approvedForPublic && nextConsent !== "PENDING"
          : ref.approvedForPublic;

      if (parsed.data.filename || parsed.data.category) {
        await tx.fileAsset.update({
          where: { id: assetId },
          data: {
            ...(parsed.data.filename ? { originalFilename: parsed.data.filename } : {}),
            ...(parsed.data.category ? { category: categoryToEnum[parsed.data.category] } : {}),
          },
        });
      }

      const updatedRef = await tx.websiteMediaReference.update({
        where: { id: ref.id },
        data: {
          ...(parsed.data.altText !== undefined ? { altText: parsed.data.altText } : {}),
          consentStatus: nextConsent,
          approvedForPublic: nextApproved,
          approvedBy: nextApproved ? actor.userId : ref.approvedBy,
          approvedAt: nextApproved ? new Date() : ref.approvedAt,
        },
        include: { fileAsset: true },
      });

      await writeAuditEvent(
        tx,
        {
          schoolId,
          actorId: actor.userId,
          actorMembershipId: actor.membershipId ?? undefined,
        },
        {
          action: "website.media.metadata_updated",
          entityType: "FileAsset",
          entityId: assetId,
          metadata: {
            filename: updatedRef.fileAsset.originalFilename,
            category: updatedRef.fileAsset.category,
            approvedForPublic: updatedRef.approvedForPublic,
          } as Prisma.InputJsonValue,
        },
      );

      return {
        assetId,
        filename: updatedRef.fileAsset.originalFilename,
        category: enumToCategory[updatedRef.fileAsset.category] ?? "website",
        altText: updatedRef.altText ?? "",
        approvedForPublic: updatedRef.approvedForPublic,
        consentStatus: updatedRef.consentStatus,
      };
    },
  );
}

export async function replaceSchoolWebsiteMediaBytes(
  actor: VerifiedSchoolActor,
  assetId: string,
  input: {
    fileName: string;
    mimeType: string;
    bytes: Buffer;
  },
) {
  if (!z.uuid().safeParse(assetId).success) {
    throw new WebsiteMediaError("Invalid media asset identifier.", 400, "INVALID_ASSET_ID");
  }
  const schoolId = requireSchoolContext(actor);
  const normalizedMime = input.mimeType.trim().toLowerCase();
  if (!hasValidWebsiteMediaSignature(normalizedMime, input.bytes)) {
    throw new WebsiteMediaError("Replacement file format does not match an allowed image/PDF type.", 400, "INVALID_FILE_TYPE");
  }
  if (input.bytes.length <= 0 || input.bytes.length > 10 * 1024 * 1024) {
    throw new WebsiteMediaError("Replacement file must be between 1 byte and 10 MB.", 400, "INVALID_FILE_SIZE");
  }

  const sanitizedBytes = stripImageMetadataSegments(normalizedMime, input.bytes);
  const checksum = createHash("sha256").update(sanitizedBytes).digest("hex");

  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId ?? undefined,
    },
    async (tx) => {
      const decision = await authorizeSchoolPermissionInTransaction(tx, {
        actor,
        permission: "school.website.manage_media",
      });
      if (!decision.allowed) {
        throw new WebsiteMediaError("Media permission required.", 403, "FORBIDDEN");
      }

      await lockSchoolStorage(tx, schoolId);
      const asset = await tx.fileAsset.findFirst({
        where: { id: assetId, schoolId, lifecycleStatus: "ACTIVE" },
      });
      if (!asset) {
        throw new WebsiteMediaError("Media asset not found for this school.", 404, "ASSET_NOT_FOUND");
      }

      const segments = asset.storageKey.split("/");
      if (asset.visibility !== "PUBLIC" || segments.length !== 5 || segments[0] !== "public" ||
          segments[1] !== "schools" || segments[2] !== schoolId || !enumToCategory[asset.category]) {
        throw new WebsiteMediaError("Invalid website media asset.", 404, "ASSET_NOT_FOUND");
      }
      await assertWebsiteBuilderWriteEntitlement(tx, schoolId);
      const previousPath = resolveSafeStoragePath(getStorageRoot(), ...segments);
      segments[4] = randomUUID();
      const absolutePath = resolveSafeStoragePath(getStorageRoot(), ...segments);
      await mkdir(path.dirname(absolutePath), { recursive: true });
      await writeSchoolFiles(tx, schoolId, [
        { path: absolutePath, bytes: sanitizedBytes, mode: 0o640 },
      ], WebsiteMediaError, { path: previousPath, sizeBytes: asset.sizeBytes });

      const cleanName = input.fileName.trim().slice(0, 200) || asset.originalFilename;
      const updated = await tx.fileAsset.update({
        where: { id: assetId },
        data: {
          storageKey: segments.join("/"),
          originalFilename: cleanName,
          mimeType: normalizedMime,
          sizeBytes: BigInt(sanitizedBytes.length),
          checksumSha256: checksum,
        },
      });

      await writeAuditEvent(
        tx,
        {
          schoolId,
          actorId: actor.userId,
          actorMembershipId: actor.membershipId ?? undefined,
        },
        {
          action: "website.media.replaced",
          entityType: "FileAsset",
          entityId: assetId,
          metadata: { sizeBytes: sanitizedBytes.length, checksumSha256: checksum },
        },
      );

      return {
        assetId: updated.id,
        filename: updated.originalFilename,
        mimeType: updated.mimeType,
        sizeBytes: updated.sizeBytes.toString(),
        checksumSha256: checksum,
        updatedAt: updated.updatedAt.toISOString(),
        publicUrl: buildPublicWebsiteMediaUrl(schoolId, updated.id),
      };
    },
  );
}
