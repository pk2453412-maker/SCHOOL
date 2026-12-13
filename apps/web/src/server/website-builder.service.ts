import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { writeAuditEvent, writePlatformAuditEvent } from "@arclivo/database/audit";
import { withPlatformTransaction, withTenantTransaction } from "@arclivo/database/tenant";
import {
  authorizePlatformPermissionInTransaction,
  authorizeSchoolPermissionInTransaction,
  type VerifiedPlatformActor,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import {
  EDITOR_LIMITS,
  applyVariationToTheme,
  assertDraftComplexityWithinLimits,
  buildPublicWebsiteMediaUrl,
  buildTemplatePagesForWebsite,
  collectSnapshotMediaAssetIds,
  footerVariantSchema,
  getWebsiteComponentDefinition,
  getWebsiteTemplate,
  headerVariantSchema,
  normalizePageSlug,
  normalizeWebsiteTheme,
  websiteFooterConfigSchema,
  websiteHeaderConfigSchema,
  websiteNavigationSchema,
  websitePageContentSchema,
  websitePageLayoutSchema,
  websitePageTypeSchema,
  websiteTemplateKeySchema,
  websiteTemplateRegistry,
  websiteThemeSchema,
  type WebsiteNavigationItem,
  type WebsitePageKind,
  type WebsitePageType,
  type WebsiteSectionConfig,
  type WebsiteTemplateKey,
} from "@arclivo/website-builder";
import type {
  DraftConflictPayload,
  EditorCheckpointRecord,
  EditorMediaAssetRecord,
  EditorPermissions,
  EditorSavedSectionRecord,
  EditorUiPreferences,
  WebsiteEditorDocument,
  WebsiteEditorPageDocument,
} from "@arclivo/website-builder/editor";
import { validatePageSections } from "@arclivo/website-builder/server";
import { getVerifiedPlatformActor, getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  assertComponentKeysEntitled,
  assertTemplateEntitled,
  assertWebsiteBuilderWriteEntitlement,
  assertWebsitePageCreationQuota,
  getWebsiteEntitlementsInTransaction,
} from "@/server/school/website-entitlements";

export type BuilderActorContext =
  | { kind: "school"; actor: VerifiedSchoolActor }
  | { kind: "platform"; actor: VerifiedPlatformActor };

export class WebsiteBuilderServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly conflict?: DraftConflictPayload,
  ) {
    super(message);
    this.name = "WebsiteBuilderServiceError";
  }
}

export async function resolveBuilderActor(): Promise<BuilderActorContext | null> {
  const schoolActor = await getVerifiedSchoolActor();
  if (schoolActor?.schoolId && schoolActor.membershipId) {
    return { kind: "school", actor: schoolActor };
  }
  const platformActor = await getVerifiedPlatformActor();
  if (platformActor?.platformMembershipId) {
    return { kind: "platform", actor: platformActor };
  }
  return null;
}

const fullDraftSaveSchema = z
  .object({
    expectedDraftVersion: z.number().int().min(1),
    activePageId: z.uuid(),
    expectedPageDraftVersion: z.number().int().min(1),
    page: z
      .object({
        title: z.string().trim().min(1).max(200),
        slug: z.string().max(160),
        layout: websitePageLayoutSchema,
        seoTitle: z.string().max(200).nullable().optional(),
        seoDescription: z.string().max(320).nullable().optional(),
        content: websitePageContentSchema,
      })
      .strict(),
    theme: websiteThemeSchema.optional(),
    header: z
      .object({
        variant: headerVariantSchema,
        config: websiteHeaderConfigSchema,
      })
      .strict()
      .optional(),
    footer: z
      .object({
        variant: footerVariantSchema,
        config: websiteFooterConfigSchema,
      })
      .strict()
      .optional(),
    navigation: websiteNavigationSchema.optional(),
  })
  .strict();

const createPageInputSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    slug: z.string().max(160),
    pageType: websitePageTypeSchema.default("custom"),
    layout: websitePageLayoutSchema.default("standard"),
  })
  .strict();

const savedSectionInputSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    description: z.string().max(300).optional(),
    category: z.string().trim().min(1).max(40),
    scope: z.enum(["PERSONAL", "SCHOOL", "PLATFORM"]).default("SCHOOL"),
    componentKey: z.string().trim().min(1).max(80),
    sectionConfig: z.record(z.string(), z.unknown()),
  })
  .strict();

const applyTemplateInputSchema = z
  .object({
    templateKey: websiteTemplateKeySchema,
    variationKey: z.string().min(1).max(60).optional(),
    preserveCustomText: z.boolean().default(false),
  })
  .strict();

const preferencesPatchSchema = z
  .object({
    theme: z.enum(["light", "dark"]).optional(),
    leftCollapsed: z.boolean().optional(),
    rightCollapsed: z.boolean().optional(),
    leftWidth: z.number().int().min(220).max(460).optional(),
    rightWidth: z.number().int().min(260).max(520).optional(),
    defaultZoom: z.number().int().min(50).max(150).optional(),
    favoriteComponents: z.array(z.string().max(80)).max(50).optional(),
    recentComponents: z.array(z.string().max(80)).max(20).optional(),
  })
  .strict();

async function withAuthorizedBuilderTx<T>(
  actorCtx: BuilderActorContext,
  options: {
    websiteId?: string;
    schoolPermission: string;
    platformPermission: string;
  },
  fn: (tx: Prisma.TransactionClient, target: { schoolId: string; websiteId: string }) => Promise<T>,
): Promise<T> {
  const prisma = getPrismaClient();

  if (actorCtx.kind === "school") {
    const schoolId = actorCtx.actor.schoolId;
    const actorMembershipId = actorCtx.actor.membershipId;
    if (!schoolId || !actorMembershipId) {
      throw new WebsiteBuilderServiceError("A verified school membership is required.", 403, "FORBIDDEN");
    }
    const context = {
      schoolId,
      actorId: actorCtx.actor.userId,
      actorMembershipId,
    };
    return withTenantTransaction(prisma, context, async (tx) => {
      const decision = await authorizeSchoolPermissionInTransaction(tx, {
        actor: actorCtx.actor,
        permission: options.schoolPermission,
      });
      if (!decision.allowed) {
        throw new WebsiteBuilderServiceError("Website action is not authorized.", 403, "FORBIDDEN");
      }

      const website = await tx.website.findFirst({
        where: options.websiteId
          ? { id: options.websiteId, schoolId: context.schoolId }
          : { schoolId: context.schoolId },
        select: { id: true, schoolId: true },
      });

      if (!website) {
        throw new WebsiteBuilderServiceError(
          "Website was not found for your authorized school.",
          404,
          "WEBSITE_NOT_FOUND",
        );
      }
      return fn(tx, { schoolId: website.schoolId, websiteId: website.id });
    });
  }

  if (!options.websiteId) {
    throw new WebsiteBuilderServiceError(
      "Platform builder routes require an explicit websiteId.",
      400,
      "MISSING_WEBSITE_ID",
    );
  }
  const platformMembershipId = actorCtx.actor.platformMembershipId;
  if (!platformMembershipId) {
    throw new WebsiteBuilderServiceError("A verified platform membership is required.", 403, "FORBIDDEN");
  }

  return withPlatformTransaction(
    prisma,
    { userId: actorCtx.actor.userId, platformMembershipId },
    async (tx) => {
      const decision = await authorizePlatformPermissionInTransaction(tx, {
        actor: actorCtx.actor,
        permission: options.platformPermission,
      });
      if (!decision.allowed || decision.scope !== "PLATFORM") {
        throw new WebsiteBuilderServiceError("Platform website action is not authorized.", 403, "FORBIDDEN");
      }

      const website = await tx.website.findUnique({
        where: { id: options.websiteId },
        select: { id: true, schoolId: true },
      });
      if (!website) {
        throw new WebsiteBuilderServiceError("Website not found.", 404, "WEBSITE_NOT_FOUND");
      }

      // Platform website designers without unrestricted assignment power can only edit assigned websites
      const adminDecision = await authorizePlatformPermissionInTransaction(tx, {
        actor: actorCtx.actor,
        permission: "platform.websites.assign_designer",
      });
      if (!adminDecision.allowed || adminDecision.scope !== "PLATFORM") {
        const assignment = await tx.websiteDesignerAssignment.findFirst({
          where: {
            websiteId: website.id,
            platformMembershipId: actorCtx.actor.platformMembershipId!,
            isActive: true,
            revokedAt: null,
          },
          select: { id: true },
        });
        if (!assignment) {
          throw new WebsiteBuilderServiceError(
            "Designer access is restricted to assigned school websites.",
            403,
            "DESIGNER_NOT_ASSIGNED",
          );
        }
      }

      return fn(tx, { schoolId: website.schoolId, websiteId: website.id });
    },
  );
}

async function resolvePermissionsForActor(
  tx: Prisma.TransactionClient,
  actorCtx: BuilderActorContext,
): Promise<EditorPermissions> {
  if (actorCtx.kind === "platform") {
    const check = async (perm: string) =>
      (await authorizePlatformPermissionInTransaction(tx, { actor: actorCtx.actor, permission: perm }))
        .allowed;
    const canManage = await check("platform.websites.manage");
    return {
      canEditDesign: canManage || (await check("platform.websites.edit_design")),
      canEditContent: canManage || (await check("platform.websites.edit_content")),
      canManagePages: canManage || (await check("platform.websites.edit_content")),
      canManageNavigation: canManage || (await check("platform.websites.edit_design")),
      canManageTheme: canManage || (await check("platform.websites.edit_design")),
      canManageMedia: canManage || (await check("platform.websites.edit_content")),
      canApplyTemplate: canManage || (await check("platform.websites.manage_templates")),
      canManageSavedSections: canManage || (await check("platform.websites.manage_saved_sections")),
      canPreview: canManage || (await check("platform.websites.preview")),
    };
  }

  const check = async (perm: string) =>
    (await authorizeSchoolPermissionInTransaction(tx, { actor: actorCtx.actor, permission: perm }))
      .allowed;
  return {
    canEditDesign: await check("school.website.edit_design"),
    canEditContent: await check("school.website.edit_content"),
    canManagePages: await check("school.website.manage_pages"),
    canManageNavigation: await check("school.website.manage_navigation"),
    canManageTheme: await check("school.website.manage_theme"),
    canManageMedia: await check("school.website.manage_media"),
    canApplyTemplate: await check("school.website.apply_template"),
    canManageSavedSections: await check("school.website.manage_saved_sections"),
    canPreview: await check("school.website.preview"),
  };
}

async function assertReferencedAssetsOwnedBySchool(
  tx: Prisma.TransactionClient,
  schoolId: string,
  assetIds: readonly string[],
) {
  const uniqueIds = [...new Set(assetIds.filter((id) => z.uuid().safeParse(id).success))];
  if (uniqueIds.length === 0) return;

  const ownedAssets = await tx.fileAsset.findMany({
    where: {
      id: { in: uniqueIds },
      schoolId,
      lifecycleStatus: "ACTIVE",
      category: { in: ["WEBSITE", "GALLERY", "BANNERS", "BRANDING"] },
    },
    select: { id: true },
  });
  const ownedSet = new Set(ownedAssets.map((a) => a.id));
  for (const id of uniqueIds) {
    if (!ownedSet.has(id)) {
      throw new WebsiteBuilderServiceError(
        `Referenced media asset "${id}" does not belong to this school or is invalid for website use.`,
        403,
        "CROSS_SCHOOL_OR_INVALID_MEDIA",
      );
    }
  }
}

async function buildEditorDocumentInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  websiteId: string,
): Promise<{
  document: WebsiteEditorDocument;
  mediaLibrary: EditorMediaAssetRecord[];
  savedSections: EditorSavedSectionRecord[];
  checkpoints: EditorCheckpointRecord[];
}> {
  const [website, school, profile, mediaRefs, brandAssets, savedRows, checkpointRows] =
    await Promise.all([
      tx.website.findFirstOrThrow({
        where: { id: websiteId, schoolId },
        include: {
          theme: true,
          settings: true,
          pages: {
            where: { status: { not: "ARCHIVED" } },
            orderBy: [{ sortOrder: "asc" }, { kind: "asc" }, { slug: "asc" }],
          },
          navigation: { orderBy: { menuKey: "asc" } },
        },
      }),
      tx.school.findUniqueOrThrow({
        where: { id: schoolId },
        select: { name: true },
      }),
      tx.schoolProfile.findUnique({
        where: { schoolId },
        select: {
          legalName: true,
          educationBoard: true,
          email: true,
          phone: true,
          logoAssetId: true,
          faviconAssetId: true,
          addressLine1: true,
          city: true,
          stateProvince: true,
        },
      }),
      tx.websiteMediaReference.findMany({
        where: { schoolId, websiteId },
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
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      tx.fileAsset.findMany({
        where: {
          schoolId,
          lifecycleStatus: "ACTIVE",
          category: { in: ["WEBSITE", "GALLERY", "BANNERS", "BRANDING"] },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      tx.savedWebsiteSection.findMany({
        where: {
          isArchived: false,
          OR: [{ scope: "PLATFORM" }, { schoolId, scope: { in: ["SCHOOL", "PERSONAL"] } }],
        },
        orderBy: { createdAt: "desc" },
        take: 80,
      }),
      tx.websiteEditorCheckpoint.findMany({
        where: { schoolId, websiteId },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ]);

  const rawColors = (website.theme?.colors ?? {}) as Record<string, string>;
  const rawFonts = (website.theme?.fonts ?? {}) as Record<string, string>;
  const rawLayout = (website.theme?.layout ?? {}) as Record<string, unknown>;
  const rawAppearance = (website.theme?.appearance ?? {}) as Record<string, unknown>;

  const theme = normalizeWebsiteTheme({
    colors: rawColors,
    typography: rawFonts as Record<string, unknown>,
    layout: rawLayout,
    appearance: rawAppearance,
  });

  const headerCfg =
    website.settings?.headerConfig && typeof website.settings.headerConfig === "object"
      ? (website.settings.headerConfig as Record<string, unknown>)
      : {};
  const footerCfg =
    website.settings?.footerConfig && typeof website.settings.footerConfig === "object"
      ? (website.settings.footerConfig as Record<string, unknown>)
      : {};

  const headerVariant = headerVariantSchema.catch("classic").parse(headerCfg.variant);
  const footerVariant = footerVariantSchema.catch("classic").parse(footerCfg.variant);

  const mainNav = website.navigation.find((n) => n.menuKey === "main")?.items;
  const secondaryNav = website.navigation.find((n) => n.menuKey === "secondary")?.items;
  const footerNav = website.navigation.find((n) => n.menuKey === "footer")?.items;

  const mediaMap: WebsiteEditorDocument["media"] = {};
  const mediaLibrary: EditorMediaAssetRecord[] = [];
  const seenAssets = new Set<string>();

  for (const ref of mediaRefs) {
    if (ref.fileAsset.lifecycleStatus !== "ACTIVE") continue;
    seenAssets.add(ref.fileAsset.id);
    const baseUrl = buildPublicWebsiteMediaUrl(schoolId, ref.fileAsset.id, "medium");
    const rec: EditorMediaAssetRecord = {
      assetId: ref.fileAsset.id,
      url: baseUrl,
      alt: ref.altText || ref.fileAsset.originalFilename.replace(/\.[^.]+$/, ""),
      filename: ref.fileAsset.originalFilename,
      category: ref.fileAsset.category,
      sizeBytes: Number(ref.fileAsset.sizeBytes),
      mimeType: ref.fileAsset.mimeType,
      isPublic: ref.fileAsset.visibility === "PUBLIC",
      approvedForPublic: ref.approvedForPublic,
      variants: {
        thumb: buildPublicWebsiteMediaUrl(schoolId, ref.fileAsset.id, "thumb"),
        small: buildPublicWebsiteMediaUrl(schoolId, ref.fileAsset.id, "small"),
        medium: baseUrl,
        large: buildPublicWebsiteMediaUrl(schoolId, ref.fileAsset.id, "large"),
        hero: buildPublicWebsiteMediaUrl(schoolId, ref.fileAsset.id, "hero"),
      },
    };
    mediaMap[rec.assetId] = rec;
    mediaLibrary.push(rec);
  }

  for (const asset of brandAssets) {
    if (seenAssets.has(asset.id)) continue;
    const baseUrl = buildPublicWebsiteMediaUrl(schoolId, asset.id, "medium");
    const rec: EditorMediaAssetRecord = {
      assetId: asset.id,
      url: baseUrl,
      alt: asset.originalFilename.replace(/\.[^.]+$/, ""),
      filename: asset.originalFilename,
      category: asset.category,
      sizeBytes: Number(asset.sizeBytes),
      mimeType: asset.mimeType,
      isPublic: asset.visibility === "PUBLIC",
      approvedForPublic: asset.visibility === "PUBLIC",
      variants: {
        thumb: buildPublicWebsiteMediaUrl(schoolId, asset.id, "thumb"),
        small: buildPublicWebsiteMediaUrl(schoolId, asset.id, "small"),
        medium: baseUrl,
        large: buildPublicWebsiteMediaUrl(schoolId, asset.id, "large"),
        hero: buildPublicWebsiteMediaUrl(schoolId, asset.id, "hero"),
      },
    };
    mediaMap[rec.assetId] = rec;
    mediaLibrary.push(rec);
  }

  const pages: WebsiteEditorPageDocument[] = website.pages.map((p) => {
    const rawContent =
      p.content && typeof p.content === "object"
        ? (p.content as { version?: number; sections?: WebsiteSectionConfig[] })
        : {};
    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      kind: p.kind as WebsitePageKind,
      pageType: p.pageType as WebsitePageType,
      layout: (p.layout || "standard") as WebsiteEditorPageDocument["layout"],
      draftVersion: p.draftVersion,
      status: p.status,
      archivedAt: p.archivedAt ? p.archivedAt.toISOString() : null,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      seoImageAssetId: p.seoImageAssetId,
      content: {
        version: 1,
        sections: Array.isArray(rawContent.sections) ? rawContent.sections : [],
      },
    };
  });

  const schoolDisplayName = profile?.legalName || school.name || website.name;
  const fullAddress = [profile?.addressLine1, profile?.city, profile?.stateProvince]
    .filter(Boolean)
    .join(", ");

  const document: WebsiteEditorDocument = {
    websiteId: website.id,
    schoolId,
    schoolName: schoolDisplayName,
    websiteName: website.name,
    defaultLocale: website.defaultLocale,
    draftVersion: website.draftVersion,
    templateKey: website.templateKey as WebsiteTemplateKey,
    templateVersion: website.templateVersion,
    theme,
    header: {
      variant: headerVariant,
      config: websiteHeaderConfigSchema.parse({ ...headerCfg, variant: headerVariant }),
    },
    footer: {
      variant: footerVariant,
      config: websiteFooterConfigSchema.parse({ ...footerCfg, variant: footerVariant }),
    },
    navigation: Array.isArray(mainNav) ? (mainNav as unknown as WebsiteNavigationItem[]) : [],
    secondaryNavigation: Array.isArray(secondaryNav)
      ? (secondaryNav as unknown as WebsiteNavigationItem[])
      : undefined,
    footerNavigation: Array.isArray(footerNav)
      ? (footerNav as unknown as WebsiteNavigationItem[])
      : undefined,
    pages,
    media: mediaMap,
    schoolInfo: {
      schoolName: schoolDisplayName,
      tagline: profile?.educationBoard ?? undefined,
      logoAssetId: profile?.logoAssetId ?? null,
      faviconAssetId: profile?.faviconAssetId ?? null,
      email: profile?.email ?? null,
      phone: profile?.phone ?? null,
      address: fullAddress || null,
      portalLoginHref: "/login",
    },
    publishedReleaseId: website.publishedReleaseId,
    publishedAt: website.publishedAt ? website.publishedAt.toISOString() : null,
    lastSavedAt: website.updatedAt.toISOString(),
  };

  return {
    document,
    mediaLibrary,
    savedSections: savedRows.map((s) => ({
      id: s.id,
      scope: s.scope,
      name: s.name,
      description: s.description,
      category: s.category,
      componentKey: s.componentKey,
      sectionConfig: s.sectionConfig as unknown as WebsiteSectionConfig,
      createdAt: s.createdAt.toISOString(),
    })),
    checkpoints: checkpointRows.map((c) => ({
      id: c.id,
      reason: c.reason,
      draftVersion: c.draftVersion,
      createdAt: c.createdAt.toISOString(),
    })),
  };
}

export async function loadBuilderWorkspaceData(
  actorCtx: BuilderActorContext,
  requestedWebsiteId?: string,
) {
  return withAuthorizedBuilderTx(
    actorCtx,
    {
      websiteId: requestedWebsiteId,
      schoolPermission: "school.website.view",
      platformPermission: "platform.websites.view",
    },
    async (tx, { schoolId, websiteId }) => {
      const [{ document, mediaLibrary, savedSections, checkpoints }, permissions, entitlements, prefRow] =
        await Promise.all([
          buildEditorDocumentInTx(tx, schoolId, websiteId),
          resolvePermissionsForActor(tx, actorCtx),
          getWebsiteEntitlementsInTransaction(tx, schoolId),
          tx.websiteEditorPreference.findFirst({
            where: {
              userId: actorCtx.actor.userId,
              schoolId: actorCtx.kind === "school" ? schoolId : null,
            },
          }),
        ]);

      const preferences: Partial<EditorUiPreferences> | undefined = prefRow
        ? {
            theme: prefRow.themeMode === "dark" ? "dark" : "light",
            leftCollapsed: !prefRow.leftPanelOpen,
            rightCollapsed: !prefRow.rightPanelOpen,
            leftWidth: prefRow.leftPanelWidth,
            rightWidth: prefRow.rightPanelWidth,
            favoriteComponents: Array.isArray(prefRow.favoriteComponents)
              ? (prefRow.favoriteComponents as string[])
              : [],
            recentComponents: Array.isArray(prefRow.recentComponents)
              ? (prefRow.recentComponents as string[])
              : [],
          }
        : undefined;

      return {
        document,
        mediaLibrary,
        savedSections,
        checkpoints,
        permissions,
        preferences,
        entitlements: {
          planCode: entitlements.planCode ?? "FREE",
          maxPages: entitlements.maxPages ?? 50,
          allowPremiumComponents: entitlements.premiumComponentsEnabled,
          allowedTemplateKeys: entitlements.premiumTemplatesEnabled
            ? null
            : websiteTemplateRegistry.filter((tpl) => !tpl.isPremium).map((tpl) => tpl.key),
          storageUsedBytes: Number(entitlements.usedStorageBytes),
          storageLimitBytes: entitlements.maxStorageBytes
            ? Number(entitlements.maxStorageBytes)
            : 5 * 1024 * 1024 * 1024,
        },
      };
    },
  );
}

export async function saveWebsiteFullDraft(
  actorCtx: BuilderActorContext,
  websiteId: string,
  rawBody: unknown,
) {
  const input = fullDraftSaveSchema.parse(rawBody);
  return withAuthorizedBuilderTx(
    actorCtx,
    {
      websiteId,
      schoolPermission: "school.website.edit_content",
      platformPermission: "platform.websites.edit_content",
    },
    async (tx, { schoolId, websiteId: verifiedWebsiteId }) => {
      await assertWebsiteBuilderWriteEntitlement(tx, schoolId);

      // Optimistic concurrency lock check on Website + active WebsitePage
      const websiteLock = await tx.website.findFirstOrThrow({
        where: { id: verifiedWebsiteId, schoolId },
        select: { draftVersion: true },
      });
      const pageLock = await tx.websitePage.findFirst({
        where: { id: input.activePageId, websiteId: verifiedWebsiteId, schoolId, status: { not: "ARCHIVED" } },
        select: { draftVersion: true, slug: true, kind: true },
      });
      if (!pageLock) {
        throw new WebsiteBuilderServiceError("Active page not found.", 404, "PAGE_NOT_FOUND");
      }

      if (
        websiteLock.draftVersion !== input.expectedDraftVersion ||
        pageLock.draftVersion !== input.expectedPageDraftVersion
      ) {
        const fresh = await buildEditorDocumentInTx(tx, schoolId, verifiedWebsiteId);
        throw new WebsiteBuilderServiceError(
          `Draft conflict: server version is v${websiteLock.draftVersion} (you edited from v${input.expectedDraftVersion}).`,
          409,
          "VERSION_CONFLICT",
          {
            message: "Another session updated this school website draft.",
            serverDraftVersion: websiteLock.draftVersion,
            serverPageDraftVersion: pageLock.draftVersion,
            serverDocument: fresh.document,
            detectedAt: new Date().toISOString(),
          },
        );
      }

      // Complexity + Zod schema validation on sections
      const complexity = assertDraftComplexityWithinLimits(input.page.content.sections);
      if (!complexity.valid) {
        throw new WebsiteBuilderServiceError(
          complexity.reason ?? "Draft complexity bounds exceeded.",
          400,
          "COMPLEXITY_LIMIT_EXCEEDED",
        );
      }

      const sectionCheck = validatePageSections(input.page.content.sections);
      if (!sectionCheck.valid) {
        throw new WebsiteBuilderServiceError(
          sectionCheck.diagnostics[0]?.message ?? "Invalid section configuration.",
          400,
          "INVALID_SECTION_CONFIG",
        );
      }

      const websiteEntitlements = await getWebsiteEntitlementsInTransaction(tx, schoolId);
      assertComponentKeysEntitled(
        websiteEntitlements,
        sectionCheck.normalizedSections.map((s) => s.component ?? s.componentId ?? ""),
      );

      const referencedAssets = collectSnapshotMediaAssetIds({
        headerLogoAssetId: input.header?.config.logoAssetId ?? null,
        pages: [{ content: { sections: sectionCheck.normalizedSections } }],
      });
      await assertReferencedAssetsOwnedBySchool(tx, schoolId, referencedAssets);

      const normalizedSlug = normalizePageSlug(input.page.slug);
      if (!normalizedSlug.valid || normalizedSlug.reserved) {
        throw new WebsiteBuilderServiceError(
          "Page slug is invalid or uses a reserved system prefix.",
          400,
          "RESERVED_OR_INVALID_SLUG",
        );
      }
      const nextSlug = pageLock.kind === "HOME" ? "" : normalizedSlug.slug;

      // Conditional atomic increments
      const nextWebsiteUpdate = await tx.website.updateMany({
        where: { id: verifiedWebsiteId, schoolId, draftVersion: input.expectedDraftVersion },
        data: { draftVersion: { increment: 1 } },
      });
      if (nextWebsiteUpdate.count === 0) {
        const fresh = await buildEditorDocumentInTx(tx, schoolId, verifiedWebsiteId);
        throw new WebsiteBuilderServiceError("Concurrent update conflict.", 409, "VERSION_CONFLICT", {
          message: "Concurrent edit detected during save.",
          serverDraftVersion: fresh.document.draftVersion,
          serverPageDraftVersion: pageLock.draftVersion,
          serverDocument: fresh.document,
          detectedAt: new Date().toISOString(),
        });
      }

      const updatedPage = await tx.websitePage.update({
        where: { id: input.activePageId },
        data: {
          title: input.page.title,
          slug: nextSlug,
          layout: input.page.layout,
          seoTitle: input.page.seoTitle ?? null,
          seoDescription: input.page.seoDescription ?? null,
          draftVersion: { increment: 1 },
          content: { version: 1, sections: sectionCheck.normalizedSections } as unknown as Prisma.InputJsonValue,
        },
      });

      const latestRev = await tx.websiteRevision.findFirst({
        where: { schoolId, websitePageId: updatedPage.id },
        orderBy: { revision: "desc" },
        select: { revision: true },
      });
      await tx.websiteRevision.create({
        data: {
          schoolId,
          websitePageId: updatedPage.id,
          revision: (latestRev?.revision ?? 0) + 1,
          snapshot: updatedPage.content as Prisma.InputJsonValue,
          createdBy: actorCtx.actor.userId,
        },
      });

      if (input.theme) {
        const normalizedTheme = normalizeWebsiteTheme(input.theme);
        await tx.websiteTheme.upsert({
          where: { schoolId },
          create: {
            schoolId,
            colors: normalizedTheme.colors,
            fonts: normalizedTheme.typography,
            layout: normalizedTheme.layout,
            appearance: normalizedTheme.appearance,
          },
          update: {
            colors: normalizedTheme.colors,
            fonts: normalizedTheme.typography,
            layout: normalizedTheme.layout,
            appearance: normalizedTheme.appearance,
          },
        });
      }

      if (input.header || input.footer) {
        const existing = await tx.websiteSettings.findUnique({ where: { schoolId } });
        await tx.websiteSettings.upsert({
          where: { schoolId },
          create: {
            schoolId,
            headerConfig: input.header
              ? { variant: input.header.variant, ...input.header.config }
              : ((existing?.headerConfig ?? {}) as Prisma.InputJsonValue),
            footerConfig: input.footer
              ? { variant: input.footer.variant, ...input.footer.config }
              : ((existing?.footerConfig ?? {}) as Prisma.InputJsonValue),
          },
          update: {
            ...(input.header
              ? {
                  headerConfig: {
                    variant: input.header.variant,
                    ...input.header.config,
                  } as Prisma.InputJsonValue,
                }
              : {}),
            ...(input.footer
              ? {
                  footerConfig: {
                    variant: input.footer.variant,
                    ...input.footer.config,
                  } as Prisma.InputJsonValue,
                }
              : {}),
          },
        });
      }

      if (input.navigation) {
        await tx.websiteNavigation.upsert({
          where: { schoolId_menuKey: { schoolId, menuKey: "main" } },
          create: {
            schoolId,
            websiteId: verifiedWebsiteId,
            menuKey: "main",
            items: input.navigation as unknown as Prisma.InputJsonValue,
          },
          update: { items: input.navigation as unknown as Prisma.InputJsonValue },
        });
      }

      const freshSite = await tx.website.findUniqueOrThrow({
        where: { id: verifiedWebsiteId },
        select: { draftVersion: true, updatedAt: true },
      });

      if (actorCtx.kind === "school") {
        await writeAuditEvent(
          tx,
          {
            schoolId,
            actorId: actorCtx.actor.userId,
            actorMembershipId: actorCtx.actor.membershipId!,
          },
          {
            action: "website.draft.updated",
            entityType: "WebsitePage",
            entityId: updatedPage.id,
            metadata: {
              draftVersion: freshSite.draftVersion,
              pageDraftVersion: updatedPage.draftVersion,
              sectionCount: sectionCheck.normalizedSections.length,
            },
          },
        );
      } else {
        await writePlatformAuditEvent(
          tx,
          { actorId: actorCtx.actor.userId, platformMembershipId: actorCtx.actor.platformMembershipId! },
          {
            action: "website.draft.updated",
            entityType: "WebsitePage",
            entityId: updatedPage.id,
            metadata: {
              schoolId,
              draftVersion: freshSite.draftVersion,
              pageDraftVersion: updatedPage.draftVersion,
            },
          },
        );
      }

      return {
        draftVersion: freshSite.draftVersion,
        pageDraftVersion: updatedPage.draftVersion,
        savedAt: freshSite.updatedAt.toISOString(),
      };
    },
  );
}

export async function createBuilderPage(
  actorCtx: BuilderActorContext,
  websiteId: string,
  rawBody: unknown,
): Promise<WebsiteEditorPageDocument> {
  const input = createPageInputSchema.parse(rawBody);
  const norm = normalizePageSlug(input.slug);
  if (!norm.valid || norm.reserved || !norm.slug) {
    throw new WebsiteBuilderServiceError("Invalid or reserved page slug.", 400, "INVALID_SLUG");
  }

  return withAuthorizedBuilderTx(
    actorCtx,
    {
      websiteId,
      schoolPermission: "school.website.manage_pages",
      platformPermission: "platform.websites.edit_content",
    },
    async (tx, { schoolId, websiteId: verifiedWebsiteId }) => {
      await assertWebsiteBuilderWriteEntitlement(tx, schoolId);
      await assertWebsitePageCreationQuota(tx, schoolId);

      const exists = await tx.websitePage.findUnique({
        where: { schoolId_slug: { schoolId, slug: norm.slug } },
        select: { id: true },
      });
      if (exists) {
        throw new WebsiteBuilderServiceError(
          `A page with slug "/${norm.slug}" already exists.`,
          409,
          "DUPLICATE_SLUG",
        );
      }

      const maxSort = await tx.websitePage.findFirst({
        where: { schoolId },
        orderBy: { sortOrder: "desc" },
        select: { sortOrder: true },
      });

      const created = await tx.websitePage.create({
        data: {
          schoolId,
          websiteId: verifiedWebsiteId,
          slug: norm.slug,
          title: input.title,
          kind: "STANDARD",
          pageType: input.pageType,
          layout: input.layout,
          sortOrder: (maxSort?.sortOrder ?? 0) + 1,
          status: "DRAFT",
          draftVersion: 1,
          content: { version: 1, sections: [] },
        },
      });

      await tx.website.update({
        where: { id: verifiedWebsiteId },
        data: { draftVersion: { increment: 1 } },
      });

      return {
        id: created.id,
        slug: created.slug,
        title: created.title,
        kind: "STANDARD",
        pageType: created.pageType as WebsitePageType,
        layout: created.layout as WebsiteEditorPageDocument["layout"],
        draftVersion: created.draftVersion,
        status: created.status,
        archivedAt: null,
        seoTitle: created.seoTitle,
        seoDescription: created.seoDescription,
        seoImageAssetId: created.seoImageAssetId,
        content: { version: 1, sections: [] },
      };
    },
  );
}

export async function duplicateBuilderPage(
  actorCtx: BuilderActorContext,
  pageId: string,
): Promise<WebsiteEditorPageDocument> {
  const prisma = getPrismaClient();
  // Resolve websiteId securely from page row scoped by actor
  const targetWebsiteId =
    actorCtx.kind === "platform"
      ? (
          await withPlatformTransaction(
            prisma,
            {
              userId: actorCtx.actor.userId,
              platformMembershipId: actorCtx.actor.platformMembershipId!,
            },
            async (tx) =>
              tx.websitePage.findUnique({ where: { id: pageId }, select: { websiteId: true } }),
          )
        )?.websiteId
      : undefined;

  return withAuthorizedBuilderTx(
    actorCtx,
    {
      websiteId: targetWebsiteId,
      schoolPermission: "school.website.manage_pages",
      platformPermission: "platform.websites.edit_content",
    },
    async (tx, { schoolId, websiteId }) => {
      await assertWebsiteBuilderWriteEntitlement(tx, schoolId);
      await assertWebsitePageCreationQuota(tx, schoolId);

      const source = await tx.websitePage.findFirst({
        where: { id: pageId, schoolId, websiteId },
      });
      if (!source) {
        throw new WebsiteBuilderServiceError("Source page not found.", 404, "PAGE_NOT_FOUND");
      }

      const rawSections = Array.isArray((source.content as unknown as { sections?: WebsiteSectionConfig[] })?.sections)
        ? ((source.content as unknown as { sections: WebsiteSectionConfig[] }).sections)
        : [];
      const clonedSections = rawSections.map((s) => ({
        ...s,
        id: randomUUID(),
      }));

      const candidateSlug = `${source.slug || "home"}-copy-${Date.now().toString(36).slice(-4)}`;
      const created = await tx.websitePage.create({
        data: {
          schoolId,
          websiteId,
          slug: candidateSlug,
          title: `${source.title} (Copy)`,
          kind: "STANDARD",
          pageType: source.pageType,
          layout: source.layout,
          sortOrder: source.sortOrder + 1,
          status: "DRAFT",
          draftVersion: 1,
          seoTitle: source.seoTitle,
          seoDescription: source.seoDescription,
          content: { version: 1, sections: clonedSections } as unknown as Prisma.InputJsonValue,
        },
      });

      await tx.website.update({
        where: { id: websiteId },
        data: { draftVersion: { increment: 1 } },
      });

      return {
        id: created.id,
        slug: created.slug,
        title: created.title,
        kind: "STANDARD",
        pageType: created.pageType as WebsitePageType,
        layout: created.layout as WebsiteEditorPageDocument["layout"],
        draftVersion: created.draftVersion,
        status: created.status,
        archivedAt: null,
        seoTitle: created.seoTitle,
        seoDescription: created.seoDescription,
        seoImageAssetId: created.seoImageAssetId,
        content: { version: 1, sections: clonedSections },
      };
    },
  );
}

export async function archiveBuilderPage(actorCtx: BuilderActorContext, pageId: string) {
  const prisma = getPrismaClient();
  const targetWebsiteId =
    actorCtx.kind === "platform"
      ? (
          await withPlatformTransaction(
            prisma,
            {
              userId: actorCtx.actor.userId,
              platformMembershipId: actorCtx.actor.platformMembershipId!,
            },
            async (tx) =>
              tx.websitePage.findUnique({ where: { id: pageId }, select: { websiteId: true } }),
          )
        )?.websiteId
      : undefined;

  return withAuthorizedBuilderTx(
    actorCtx,
    {
      websiteId: targetWebsiteId,
      schoolPermission: "school.website.manage_pages",
      platformPermission: "platform.websites.edit_content",
    },
    async (tx, { schoolId, websiteId }) => {
      const target = await tx.websitePage.findFirst({
        where: { id: pageId, schoolId, websiteId },
      });
      if (!target) {
        throw new WebsiteBuilderServiceError("Page not found.", 404, "PAGE_NOT_FOUND");
      }
      if (target.kind === "HOME" || target.isSystem) {
        throw new WebsiteBuilderServiceError(
          "Home or system pages cannot be archived.",
          400,
          "SYSTEM_PAGE_PROTECTED",
        );
      }

      await tx.websitePage.update({
        where: { id: target.id },
        data: { status: "ARCHIVED", archivedAt: new Date() },
      });
      await tx.website.update({
        where: { id: websiteId },
        data: { draftVersion: { increment: 1 } },
      });
      return { archived: true, pageId: target.id };
    },
  );
}

export async function createBuilderCheckpoint(
  actorCtx: BuilderActorContext,
  websiteId: string,
  reason = "Designer checkpoint",
): Promise<EditorCheckpointRecord> {
  return withAuthorizedBuilderTx(
    actorCtx,
    {
      websiteId,
      schoolPermission: "school.website.edit_content",
      platformPermission: "platform.websites.edit_content",
    },
    async (tx, { schoolId, websiteId: verifiedWebsiteId }) => {
      const { document } = await buildEditorDocumentInTx(tx, schoolId, verifiedWebsiteId);
      const count = await tx.websiteEditorCheckpoint.count({
        where: { schoolId, websiteId: verifiedWebsiteId },
      });
      if (count >= EDITOR_LIMITS.MAX_CHECKPOINTS_PER_WEBSITE) {
        const oldest = await tx.websiteEditorCheckpoint.findFirst({
          where: { schoolId, websiteId: verifiedWebsiteId },
          orderBy: { createdAt: "asc" },
          select: { id: true },
        });
        if (oldest) {
          await tx.websiteEditorCheckpoint.delete({ where: { id: oldest.id } });
        }
      }

      const created = await tx.websiteEditorCheckpoint.create({
        data: {
          schoolId,
          websiteId: verifiedWebsiteId,
          draftVersion: document.draftVersion,
          reason: reason.slice(0, 200),
          snapshot: document as unknown as Prisma.InputJsonValue,
          createdBy: actorCtx.actor.userId,
        },
      });

      return {
        id: created.id,
        reason: created.reason,
        draftVersion: created.draftVersion,
        createdAt: created.createdAt.toISOString(),
      };
    },
  );
}

export async function applyBuilderTemplate(
  actorCtx: BuilderActorContext,
  websiteId: string,
  rawBody: unknown,
) {
  const input = applyTemplateInputSchema.parse(rawBody);
  const template = getWebsiteTemplate(input.templateKey);
  if (!template) {
    throw new WebsiteBuilderServiceError("Requested template does not exist.", 404, "TEMPLATE_NOT_FOUND");
  }

  return withAuthorizedBuilderTx(
    actorCtx,
    {
      websiteId,
      schoolPermission: "school.website.apply_template",
      platformPermission: "platform.websites.manage_templates",
    },
    async (tx, { schoolId, websiteId: verifiedWebsiteId }) => {
      const tplEntitlements = await assertWebsiteBuilderWriteEntitlement(tx, schoolId);
      assertTemplateEntitled(tplEntitlements, template.key);

      // Automatic recoverable checkpoint before template replacement
      const current = await buildEditorDocumentInTx(tx, schoolId, verifiedWebsiteId);
      await tx.websiteEditorCheckpoint.create({
        data: {
          schoolId,
          websiteId: verifiedWebsiteId,
          draftVersion: current.document.draftVersion,
          reason: `Before applying template "${template.name}"`,
          snapshot: current.document as unknown as Prisma.InputJsonValue,
          createdBy: actorCtx.actor.userId,
        },
      });

      const chosenVariation = input.variationKey
        ? template.variations?.find((v) => v.key === input.variationKey)
        : undefined;
      const effectiveTheme = chosenVariation ? applyVariationToTheme(template.theme, chosenVariation) : template.theme;
      const normalizedTheme = normalizeWebsiteTheme(effectiveTheme);
      await tx.websiteTheme.upsert({
        where: { schoolId },
        create: {
          schoolId,
          colors: normalizedTheme.colors,
          fonts: normalizedTheme.typography,
          layout: normalizedTheme.layout,
          appearance: normalizedTheme.appearance,
        },
        update: {
          colors: normalizedTheme.colors,
          fonts: normalizedTheme.typography,
          layout: normalizedTheme.layout,
          appearance: normalizedTheme.appearance,
        },
      });

      await tx.websiteSettings.upsert({
        where: { schoolId },
        create: {
          schoolId,
          templateKey: template.key,
          templateVersion: template.version,
          headerConfig: { variant: template.headerVariant, ...template.headerConfig } as unknown as Prisma.InputJsonValue,
          footerConfig: { variant: template.footerVariant, ...template.footerConfig } as unknown as Prisma.InputJsonValue,
        },
        update: {
          templateKey: template.key,
          templateVersion: template.version,
          headerConfig: { variant: template.headerVariant, ...template.headerConfig } as unknown as Prisma.InputJsonValue,
          footerConfig: { variant: template.footerVariant, ...template.footerConfig } as unknown as Prisma.InputJsonValue,
        },
      });

      await tx.websiteNavigation.upsert({
        where: { schoolId_menuKey: { schoolId, menuKey: "main" } },
        create: {
          schoolId,
          websiteId: verifiedWebsiteId,
          menuKey: "main",
          items: template.navigation as unknown as Prisma.InputJsonValue,
        },
        update: { items: template.navigation as unknown as Prisma.InputJsonValue },
      });

      if (!input.preserveCustomText) {
        const blueprints = buildTemplatePagesForWebsite(template.key, current.document.schoolName);
        for (let idx = 0; idx < blueprints.length; idx += 1) {
          const bp = blueprints[idx]!;
          await tx.websitePage.upsert({
            where: { schoolId_slug: { schoolId, slug: bp.slug } },
            create: {
              schoolId,
              websiteId: verifiedWebsiteId,
              slug: bp.slug,
              title: bp.title,
              kind: bp.kind,
              pageType: bp.pageType,
              layout: bp.layout,
              sortOrder: idx,
              status: "DRAFT",
              draftVersion: 1,
              seoTitle: `${bp.title} — ${current.document.schoolName}`,
              seoDescription: bp.seoDescription,
              content: { version: 1, sections: bp.sections } as unknown as Prisma.InputJsonValue,
            },
            update: {
              title: bp.title,
              layout: bp.layout,
              status: "DRAFT",
              archivedAt: null,
              draftVersion: { increment: 1 },
              content: { version: 1, sections: bp.sections } as unknown as Prisma.InputJsonValue,
            },
          });
        }
      }

      await tx.website.update({
        where: { id: verifiedWebsiteId },
        data: {
          templateKey: template.key,
          templateVersion: template.version,
          draftVersion: { increment: 1 },
        },
      });

      return (await buildEditorDocumentInTx(tx, schoolId, verifiedWebsiteId)).document;
    },
  );
}

export async function createSavedSectionForBuilder(
  actorCtx: BuilderActorContext,
  websiteId: string,
  rawBody: unknown,
): Promise<EditorSavedSectionRecord> {
  const input = savedSectionInputSchema.parse(rawBody);
  const def = getWebsiteComponentDefinition(input.componentKey);
  if (!def) {
    throw new WebsiteBuilderServiceError("Component key is not registered.", 400, "INVALID_COMPONENT");
  }

  return withAuthorizedBuilderTx(
    actorCtx,
    {
      websiteId,
      schoolPermission: "school.website.manage_saved_sections",
      platformPermission: "platform.websites.manage_saved_sections",
    },
    async (tx, { schoolId, websiteId: verifiedWebsiteId }) => {
      if (input.scope === "PLATFORM" && actorCtx.kind !== "platform") {
        throw new WebsiteBuilderServiceError(
          "Only platform administrators may publish platform-wide reusable sections.",
          403,
          "FORBIDDEN",
        );
      }

      // Strip private/tenant asset references when saving platform presets
      const sanitizedConfig = { ...input.sectionConfig } as unknown as WebsiteSectionConfig;
      if (input.scope === "PLATFORM") {
        delete sanitizedConfig.mediaReferences;
        const p = { ...(sanitizedConfig.props ?? sanitizedConfig.config ?? {}) } as Record<
          string,
          unknown
        >;
        delete p.imageAssetId;
        delete p.portraitAssetId;
        sanitizedConfig.props = p;
        sanitizedConfig.config = p;
      }

      const created = await tx.savedWebsiteSection.create({
        data: {
          scope: input.scope,
          schoolId: input.scope === "PLATFORM" ? null : schoolId,
          websiteId: input.scope === "PLATFORM" ? null : verifiedWebsiteId,
          ownerUserId: actorCtx.actor.userId,
          name: input.name,
          description: input.description ?? null,
          category: input.category,
          componentKey: def.key,
          componentVersion: def.version,
          sectionConfig: sanitizedConfig as unknown as Prisma.InputJsonValue,
        },
      });

      return {
        id: created.id,
        scope: created.scope,
        name: created.name,
        description: created.description,
        category: created.category,
        componentKey: created.componentKey,
        sectionConfig: created.sectionConfig as unknown as WebsiteSectionConfig,
        createdAt: created.createdAt.toISOString(),
      };
    },
  );
}

export async function archiveSavedSectionForBuilder(
  actorCtx: BuilderActorContext,
  savedSectionId: string,
  websiteId: string,
) {
  return withAuthorizedBuilderTx(
    actorCtx,
    {
      websiteId,
      schoolPermission: "school.website.manage_saved_sections",
      platformPermission: "platform.websites.manage_saved_sections",
    },
    async (tx, { schoolId }) => {
      const target = await tx.savedWebsiteSection.findUnique({ where: { id: savedSectionId } });
      if (!target) {
        throw new WebsiteBuilderServiceError("Saved section not found.", 404, "NOT_FOUND");
      }
      if (target.schoolId && target.schoolId !== schoolId) {
        throw new WebsiteBuilderServiceError("Forbidden cross-school section access.", 403, "FORBIDDEN");
      }
      await tx.savedWebsiteSection.update({
        where: { id: target.id },
        data: { isArchived: true },
      });
      return { archived: true };
    },
  );
}

export async function saveEditorPreferencesForBuilder(
  actorCtx: BuilderActorContext,
  websiteId: string | undefined,
  rawBody: unknown,
) {
  const input = preferencesPatchSchema.parse(rawBody);
  const prisma = getPrismaClient();

  if (actorCtx.kind === "school") {
    const schoolId = actorCtx.actor.schoolId;
    const actorMembershipId = actorCtx.actor.membershipId;
    if (!schoolId || !actorMembershipId) {
      throw new WebsiteBuilderServiceError("A verified school membership is required.", 403, "FORBIDDEN");
    }
    const context = {
      schoolId,
      actorId: actorCtx.actor.userId,
      actorMembershipId,
    };
    return withTenantTransaction(prisma, context, async (tx) => {
      const existing = await tx.websiteEditorPreference.findFirst({
        where: { userId: context.actorId, schoolId: context.schoolId },
      });
      const data = {
        themeMode: input.theme ?? existing?.themeMode ?? "light",
        leftPanelOpen:
          input.leftCollapsed !== undefined ? !input.leftCollapsed : (existing?.leftPanelOpen ?? true),
        rightPanelOpen:
          input.rightCollapsed !== undefined
            ? !input.rightCollapsed
            : (existing?.rightPanelOpen ?? true),
        leftPanelWidth: input.leftWidth ?? existing?.leftPanelWidth ?? 300,
        rightPanelWidth: input.rightWidth ?? existing?.rightPanelWidth ?? 340,
        defaultZoom: input.defaultZoom ?? existing?.defaultZoom ?? 100,
        favoriteComponents:
          (input.favoriteComponents as Prisma.InputJsonValue) ??
          (existing?.favoriteComponents as Prisma.InputJsonValue) ??
          [],
        recentComponents:
          (input.recentComponents as Prisma.InputJsonValue) ??
          (existing?.recentComponents as Prisma.InputJsonValue) ??
          [],
      };

      if (existing) {
        return tx.websiteEditorPreference.update({ where: { id: existing.id }, data });
      }
      return tx.websiteEditorPreference.create({
        data: {
          userId: context.actorId,
          schoolId: context.schoolId,
          ...data,
        },
      });
    });
  }

  return withPlatformTransaction(
    prisma,
    { userId: actorCtx.actor.userId, platformMembershipId: actorCtx.actor.platformMembershipId! },
    async (tx) => {
      const existing = await tx.websiteEditorPreference.findFirst({
        where: { userId: actorCtx.actor.userId, schoolId: null },
      });
      const data = {
        themeMode: input.theme ?? existing?.themeMode ?? "light",
        leftPanelOpen:
          input.leftCollapsed !== undefined ? !input.leftCollapsed : (existing?.leftPanelOpen ?? true),
        rightPanelOpen:
          input.rightCollapsed !== undefined
            ? !input.rightCollapsed
            : (existing?.rightPanelOpen ?? true),
        leftPanelWidth: input.leftWidth ?? existing?.leftPanelWidth ?? 300,
        rightPanelWidth: input.rightWidth ?? existing?.rightPanelWidth ?? 340,
        defaultZoom: input.defaultZoom ?? existing?.defaultZoom ?? 100,
        favoriteComponents:
          (input.favoriteComponents as Prisma.InputJsonValue) ??
          (existing?.favoriteComponents as Prisma.InputJsonValue) ??
          [],
        recentComponents:
          (input.recentComponents as Prisma.InputJsonValue) ??
          (existing?.recentComponents as Prisma.InputJsonValue) ??
          [],
      };
      if (existing) {
        return tx.websiteEditorPreference.update({ where: { id: existing.id }, data });
      }
      return tx.websiteEditorPreference.create({
        data: {
          userId: actorCtx.actor.userId,
          schoolId: null,
          ...data,
        },
      });
    },
  );
}
