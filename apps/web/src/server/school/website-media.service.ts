import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { readFile, unlink, writeFile } from "node:fs/promises";
import { z } from "zod";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { writeAuditEvent } from "@arclivo/database/audit";
import { authorizeSchoolPermissionInTransaction, type VerifiedSchoolActor } from "@arclivo/permissions/server";
import {
  assertUploadSize,
  ensureStorageDirectory,
  getSchoolStorageDirectory,
  getStorageRoot,
  resolveSafeStoragePath,
  sanitizeFilename,
  type PublicSchoolCategory,
} from "@arclivo/storage";
import { buildPublicWebsiteMediaUrl, collectSnapshotMediaAssetIds } from "@arclivo/website-builder";
import { assertWebsiteStorageQuota } from "@/server/school/website-entitlements";

export class WebsiteMediaError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "WebsiteMediaError";
  }
}

const allowedMediaMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/x-icon",
  "image/vnd.microsoft.icon",
  "application/pdf",
]);

const categoryMap: Record<PublicSchoolCategory, "WEBSITE" | "GALLERY" | "BANNERS" | "BRANDING" | "DOWNLOADS" | "DISCLOSURES" | "VIDEOS"> = {
  website: "WEBSITE",
  gallery: "GALLERY",
  banners: "BANNERS",
  branding: "BRANDING",
  downloads: "DOWNLOADS",
  disclosures: "DISCLOSURES",
  videos: "VIDEOS",
};

const reverseCategoryMap: Record<string, PublicSchoolCategory> = {
  WEBSITE: "website",
  GALLERY: "gallery",
  BANNERS: "banners",
  BRANDING: "branding",
  DOWNLOADS: "downloads",
  DISCLOSURES: "disclosures",
  VIDEOS: "videos",
};

function tenant(actor: VerifiedSchoolActor) {
  if (!actor.schoolId || !actor.membershipId) {
    throw new WebsiteMediaError("A verified school context is required.", 403, "FORBIDDEN");
  }
  return { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId };
}

async function requirePermission(tx: Prisma.TransactionClient, actor: VerifiedSchoolActor, permission: string) {
  const decision = await authorizeSchoolPermissionInTransaction(tx, { actor, permission });
  if (!decision.allowed) {
    throw new WebsiteMediaError("This website media action is not authorized.", 403, "FORBIDDEN");
  }
}

export function hasValidWebsiteMediaSignature(mimeType: string, bytes: Buffer): boolean {
  if (bytes.length < 4) return false;
  if (mimeType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mimeType === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
      bytes.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (mimeType === "image/gif") {
    const header = bytes.subarray(0, 6).toString("ascii");
    return header === "GIF87a" || header === "GIF89a";
  }
  if (mimeType === "image/x-icon" || mimeType === "image/vnd.microsoft.icon") {
    return bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0x01 && bytes[3] === 0x00;
  }
  if (mimeType === "application/pdf") {
    return bytes.length >= 5 && bytes.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  return false;
}

/**
 * Strips EXIF/XMP/comment metadata segments from JPEG and metadata chunks from PNG
 * without requiring native image libraries, preventing accidental camera GPS / PII leakage.
 */
export function stripImageMetadataSegments(mimeType: string, bytes: Buffer): Buffer {
  if (mimeType === "image/jpeg" && bytes.length > 4) {
    const out: Buffer[] = [bytes.subarray(0, 2)];
    let offset = 2;
    while (offset + 1 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        out.push(bytes.subarray(offset));
        break;
      }
      const marker = bytes[offset + 1]!;
      // SOS (0xDA) or EOI (0xD9): copy remainder untouched
      if (marker === 0xda || marker === 0xd9) {
        out.push(bytes.subarray(offset));
        break;
      }
      // Standalone markers without length
      if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        out.push(bytes.subarray(offset, offset + 2));
        offset += 2;
        continue;
      }
      if (offset + 4 > bytes.length) {
        out.push(bytes.subarray(offset));
        break;
      }
      const segmentLength = bytes.readUInt16BE(offset + 2);
      if (segmentLength < 2 || offset + 2 + segmentLength > bytes.length) {
        out.push(bytes.subarray(offset));
        break;
      }
      // Drop APP1 (EXIF/XMP), APP13 (IPTC/Photoshop), and COM comments
      const shouldDrop = marker === 0xe1 || marker === 0xed || marker === 0xfe;
      if (!shouldDrop) {
        out.push(bytes.subarray(offset, offset + 2 + segmentLength));
      }
      offset += 2 + segmentLength;
    }
    return Buffer.concat(out);
  }

  if (mimeType === "image/png" && bytes.length > 8) {
    const dropChunks = new Set(["tEXt", "zTXt", "iTXt", "eXIf", "tIME"]);
    const out: Buffer[] = [bytes.subarray(0, 8)];
    let offset = 8;
    while (offset + 12 <= bytes.length) {
      const length = bytes.readUInt32BE(offset);
      const chunkType = bytes.subarray(offset + 4, offset + 8).toString("ascii");
      const totalChunkBytes = 12 + length;
      if (offset + totalChunkBytes > bytes.length) {
        return bytes;
      }
      if (!dropChunks.has(chunkType)) {
        out.push(bytes.subarray(offset, offset + totalChunkBytes));
      }
      offset += totalChunkBytes;
      if (chunkType === "IEND") break;
    }
    return Buffer.concat(out);
  }

  return bytes;
}

export async function listSchoolWebsiteMedia(actor: VerifiedSchoolActor) {
  const context = tenant(actor);
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.view");
    const refs = await tx.websiteMediaReference.findMany({
      where: { schoolId: context.schoolId },
      orderBy: { createdAt: "desc" },
      include: {
        fileAsset: {
          select: {
            id: true,
            originalFilename: true,
            mimeType: true,
            sizeBytes: true,
            category: true,
            visibility: true,
            lifecycleStatus: true,
            createdAt: true,
          },
        },
      },
      take: 200,
    });

    return refs
      .filter((ref) => ref.fileAsset.lifecycleStatus === "ACTIVE")
      .map((ref) => ({
        id: ref.id,
        assetId: ref.fileAssetId,
        filename: ref.fileAsset.originalFilename,
        mimeType: ref.fileAsset.mimeType,
        sizeBytes: ref.fileAsset.sizeBytes.toString(),
        category: ref.fileAsset.category,
        usageKind: ref.usageKind,
        approvedForPublic: ref.approvedForPublic,
        consentStatus: ref.consentStatus,
        altText: ref.altText,
        publicUrl: ref.approvedForPublic
          ? buildPublicWebsiteMediaUrl(context.schoolId, ref.fileAssetId, "medium")
          : null,
        createdAt: ref.createdAt.toISOString(),
      }));
  });
}

export async function uploadSchoolWebsiteMedia(
  actor: VerifiedSchoolActor,
  input: {
    filename: string;
    mimeType: string;
    bytes: Buffer;
    category?: PublicSchoolCategory;
    usageKind?: string;
    altText?: string;
    consentStatus?: "NOT_REQUIRED" | "PENDING" | "VERIFIED";
    approvedForPublic?: boolean;
  },
) {
  const context = tenant(actor);
  const category = input.category ?? "website";
  if (!(category in categoryMap)) {
    throw new WebsiteMediaError("Invalid website media category.", 400, "INVALID_MEDIA");
  }
  const normalizedMime = input.mimeType.trim().toLowerCase();
  if (!allowedMediaMimeTypes.has(normalizedMime)) {
    throw new WebsiteMediaError(
      "Only JPEG, PNG, WebP, GIF, ICO images or PDF brochures are allowed for website media.",
      400,
      "INVALID_MEDIA_TYPE",
    );
  }
  if (input.bytes.length === 0) {
    throw new WebsiteMediaError("The uploaded file is empty.", 400, "INVALID_MEDIA");
  }
  assertUploadSize(input.bytes.length, Number(process.env.WEBSITE_MAX_MEDIA_MB ?? "15"));
  if (!hasValidWebsiteMediaSignature(normalizedMime, input.bytes)) {
    throw new WebsiteMediaError("The file content does not match the declared media type.", 400, "INVALID_SIGNATURE");
  }

  const sanitizedBytes = stripImageMetadataSegments(normalizedMime, input.bytes);
  const safeName = sanitizeFilename(input.filename).slice(0, 255);
  const checksum = createHash("sha256").update(sanitizedBytes).digest("hex");
  const fileId = randomUUID();
  const storageKey = `public/schools/${context.schoolId}/${category}/${fileId}`;
  const root = getStorageRoot();
  const directoryPath = getSchoolStorageDirectory(root, "public", context.schoolId, category);
  const absolutePath = resolveSafeStoragePath(root, ...storageKey.split("/"));

  const consentStatus = input.consentStatus ?? "PENDING";
  const approvedForPublic = Boolean(input.approvedForPublic);
  if (approvedForPublic && consentStatus === "PENDING") {
    throw new WebsiteMediaError(
      "Public media approval requires consent status VERIFIED or NOT_REQUIRED.",
      400,
      "CONSENT_REQUIRED",
    );
  }

  let wrote = false;
  try {
    await ensureStorageDirectory(directoryPath, root);
    await writeFile(absolutePath, sanitizedBytes, { flag: "wx", mode: 0o640 });
    wrote = true;

    return await withTenantTransaction(getPrismaClient(), context, async (tx) => {
      await requirePermission(tx, actor, "school.website.manage_media");
      try {
        await assertWebsiteStorageQuota(tx, context.schoolId, BigInt(sanitizedBytes.length));
      } catch (err) {
        const code = err instanceof Error ? err.message : "";
        if (code === "WEBSITE_STORAGE_LIMIT_REACHED") {
          throw new WebsiteMediaError("School storage limit reached for the current plan.", 409, "LIMIT_REACHED");
        }
        throw new WebsiteMediaError("An active subscription with website storage is required.", 403, "ENTITLEMENT_REQUIRED");
      }

      const website = await tx.website.findUnique({ where: { schoolId: context.schoolId } });
      if (!website) {
        throw new WebsiteMediaError("Website not found.", 404, "NOT_FOUND");
      }

      const asset = await tx.fileAsset.create({
        data: {
          id: fileId,
          schoolId: context.schoolId,
          originalFilename: safeName,
          storageKey,
          mimeType: normalizedMime,
          sizeBytes: BigInt(sanitizedBytes.length),
          checksumSha256: checksum,
          visibility: "PUBLIC",
          category: categoryMap[category],
          lifecycleStatus: "ACTIVE",
        },
      });

      const ref = await tx.websiteMediaReference.create({
        data: {
          id: randomUUID(),
          schoolId: context.schoolId,
          websiteId: website.id,
          fileAssetId: asset.id,
          usageKind: (input.usageKind ?? "section").slice(0, 32),
          approvedForPublic,
          consentStatus,
          altText: input.altText?.trim().slice(0, 300) || null,
          variants: {
            thumb: buildPublicWebsiteMediaUrl(context.schoolId, asset.id, "thumb"),
            small: buildPublicWebsiteMediaUrl(context.schoolId, asset.id, "small"),
            medium: buildPublicWebsiteMediaUrl(context.schoolId, asset.id, "medium"),
            large: buildPublicWebsiteMediaUrl(context.schoolId, asset.id, "large"),
            hero: buildPublicWebsiteMediaUrl(context.schoolId, asset.id, "hero"),
          },
          createdBy: context.actorId,
          approvedBy: approvedForPublic ? context.actorId : null,
          approvedAt: approvedForPublic ? new Date() : null,
        },
      });

      await writeAuditEvent(tx, context, {
        action: "website.media.uploaded",
        entityType: "WebsiteMediaReference",
        entityId: ref.id,
        metadata: {
          fileAssetId: asset.id,
          category,
          sizeBytes: sanitizedBytes.length,
          approvedForPublic,
          consentStatus,
        },
      });

      return {
        id: ref.id,
        assetId: asset.id,
        filename: asset.originalFilename,
        mimeType: asset.mimeType,
        sizeBytes: asset.sizeBytes.toString(),
        approvedForPublic: ref.approvedForPublic,
        consentStatus: ref.consentStatus,
        altText: ref.altText,
        publicUrl: ref.approvedForPublic
          ? buildPublicWebsiteMediaUrl(context.schoolId, asset.id, "medium")
          : null,
      };
    });
  } catch (error) {
    if (wrote) {
      await unlink(absolutePath).catch(() => undefined);
    }
    throw error;
  }
}

export async function updateSchoolWebsiteMediaApproval(
  actor: VerifiedSchoolActor,
  assetId: string,
  input: unknown,
) {
  const context = tenant(actor);
  if (!z.uuid().safeParse(assetId).success) {
    throw new WebsiteMediaError("Invalid media asset identifier.", 400, "INVALID_INPUT");
  }
  const parsed = z
    .object({
      approvedForPublic: z.boolean(),
      consentStatus: z.enum(["NOT_REQUIRED", "PENDING", "VERIFIED", "REVOKED"]).optional(),
      altText: z.string().trim().max(300).optional(),
    })
    .strict()
    .safeParse(input);
  if (!parsed.success) {
    throw new WebsiteMediaError("Invalid media approval payload.", 400, "INVALID_INPUT");
  }

  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.manage_media");
    const existing = await tx.websiteMediaReference.findFirst({
      where: { schoolId: context.schoolId, fileAssetId: assetId },
    });
    if (!existing) {
      throw new WebsiteMediaError("Website media reference not found.", 404, "NOT_FOUND");
    }

    const nextConsent = parsed.data.consentStatus ?? existing.consentStatus;
    if (
      parsed.data.approvedForPublic &&
      nextConsent !== "NOT_REQUIRED" &&
      nextConsent !== "VERIFIED"
    ) {
      throw new WebsiteMediaError(
        "Media cannot be approved for public display while consent is PENDING or REVOKED.",
        400,
        "CONSENT_REQUIRED",
      );
    }

    const updated = await tx.websiteMediaReference.update({
      where: { id: existing.id },
      data: {
        approvedForPublic: parsed.data.approvedForPublic,
        consentStatus: nextConsent,
        ...(parsed.data.altText !== undefined ? { altText: parsed.data.altText || null } : {}),
        approvedBy: parsed.data.approvedForPublic ? context.actorId : null,
        approvedAt: parsed.data.approvedForPublic ? new Date() : null,
      },
    });

    await writeAuditEvent(tx, context, {
      action: "website.media.approval_updated",
      entityType: "WebsiteMediaReference",
      entityId: updated.id,
      metadata: {
        fileAssetId: assetId,
        approvedForPublic: updated.approvedForPublic,
        consentStatus: updated.consentStatus,
      },
    });

    return updated;
  });
}

export async function deleteSchoolWebsiteMedia(actor: VerifiedSchoolActor, assetId: string) {
  const context = tenant(actor);
  if (!z.uuid().safeParse(assetId).success) {
    throw new WebsiteMediaError("Invalid media asset identifier.", 400, "INVALID_INPUT");
  }

  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.manage_media");

    const asset = await tx.fileAsset.findFirst({
      where: { id: assetId, schoolId: context.schoolId, lifecycleStatus: "ACTIVE" },
    });
    if (!asset) {
      throw new WebsiteMediaError("Media asset not found.", 404, "NOT_FOUND");
    }

    const [profile, website, pages, releases] = await Promise.all([
      tx.schoolProfile.findUnique({
        where: { schoolId: context.schoolId },
        select: { logoAssetId: true, faviconAssetId: true },
      }),
      tx.website.findUnique({
        where: { schoolId: context.schoolId },
        include: { settings: true },
      }),
      tx.websitePage.findMany({
        where: { schoolId: context.schoolId },
        select: { id: true, seoImageAssetId: true, content: true },
      }),
      tx.websiteRelease.findMany({
        where: { schoolId: context.schoolId, status: { in: ["DRAFT", "PUBLISHED"] } },
        select: { id: true, snapshot: true },
      }),
    ]);

    const referencedIds = new Set<string>();
    if (profile?.logoAssetId) referencedIds.add(profile.logoAssetId);
    if (profile?.faviconAssetId) referencedIds.add(profile.faviconAssetId);
    const headerCfg = website?.settings?.headerConfig as Record<string, unknown> | undefined;
    if (typeof headerCfg?.logoAssetId === "string") referencedIds.add(headerCfg.logoAssetId);

    for (const page of pages) {
      if (page.seoImageAssetId) referencedIds.add(page.seoImageAssetId);
      const content = page.content as { sections?: Array<{ config?: Record<string, unknown>; props?: Record<string, unknown>; mediaReferences?: string[] }> };
      const ids = collectSnapshotMediaAssetIds({
        pages: [{ content: { sections: (content?.sections ?? []) as never[] } }],
      });
      for (const id of ids) referencedIds.add(id);
    }

    for (const release of releases) {
      const snap = release.snapshot as { pages?: Array<{ seoImageAssetId?: string | null; content?: { sections?: unknown[] } }> };
      if (snap?.pages) {
        const ids = collectSnapshotMediaAssetIds({
          pages: snap.pages.map((p) => ({
            seoImageAssetId: p.seoImageAssetId ?? null,
            content: { sections: (p.content?.sections ?? []) as never[] },
          })),
        });
        for (const id of ids) referencedIds.add(id);
      }
    }

    if (referencedIds.has(assetId)) {
      throw new WebsiteMediaError(
        "This media asset is currently referenced by a website page, branding setting, or active release. Remove references before deleting.",
        409,
        "ASSET_IN_USE",
      );
    }

    await tx.websiteMediaReference.deleteMany({
      where: { schoolId: context.schoolId, fileAssetId: assetId },
    });
    await tx.fileAsset.update({
      where: { id: assetId },
      data: { lifecycleStatus: "DELETED" },
    });

    await writeAuditEvent(tx, context, {
      action: "website.media.deleted",
      entityType: "FileAsset",
      entityId: assetId,
      metadata: { storageKey: asset.storageKey },
    });

    const storageCategory = reverseCategoryMap[asset.category];
    if (storageCategory) {
      const parts = asset.storageKey.split("/");
      if (parts.length >= 5) {
        const absolutePath = resolveSafeStoragePath(getStorageRoot(), ...parts);
        await unlink(absolutePath).catch(() => undefined);
      }
    }

    return { deleted: true, assetId };
  });
}

export async function loadPublicWebsiteMediaBytes(
  schoolId: string,
  assetId: string,
): Promise<{
  bytes: Buffer;
  mimeType: string;
  filename: string;
} | null> {
  if (!z.uuid().safeParse(schoolId).success || !z.uuid().safeParse(assetId).success) {
    return null;
  }

  const asset = await getPrismaClient().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_school_id', ${schoolId}::text, true)`;
    await tx.$executeRaw`SELECT set_config('app.public_website_resolution', 'enabled', true)`;

    const file = await tx.fileAsset.findFirst({
      where: {
        id: assetId,
        schoolId,
        visibility: "PUBLIC",
        lifecycleStatus: "ACTIVE",
        category: { in: ["WEBSITE", "GALLERY", "BANNERS", "BRANDING", "DOWNLOADS", "DISCLOSURES", "VIDEOS"] },
        school: { status: { in: ["ACTIVE", "TRIAL"] } },
      },
      include: {
        websiteMediaReferences: {
          where: {
            approvedForPublic: true,
            consentStatus: { in: ["NOT_REQUIRED", "VERIFIED"] },
          },
          select: { id: true },
          take: 1,
        },
        school: {
          select: {
            profile: { select: { logoAssetId: true, faviconAssetId: true } },
          },
        },
      },
    });

    if (!file) return null;
    const isApprovedMediaRef = file.websiteMediaReferences.length > 0;
    const isApprovedBrandAsset =
      file.category === "BRANDING" &&
      (file.school.profile?.logoAssetId === file.id ||
        file.school.profile?.faviconAssetId === file.id);

    if (!isApprovedMediaRef && !isApprovedBrandAsset) {
      return null;
    }

    return {
      storageKey: file.storageKey,
      mimeType: file.mimeType,
      filename: file.originalFilename,
    };
  });

  if (!asset) return null;

  const segments = asset.storageKey.split("/");
  if (segments.length !== 5 || segments[0] !== "public" || segments[1] !== "schools" || segments[2] !== schoolId) {
    return null;
  }

  try {
    const filePath = resolveSafeStoragePath(getStorageRoot(), ...segments);
    const bytes = await readFile(filePath);
    return {
      bytes,
      mimeType: asset.mimeType,
      filename: asset.filename,
    };
  } catch {
    return null;
  }
}
