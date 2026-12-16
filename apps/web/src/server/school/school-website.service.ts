import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { writeAuditEvent } from "@arclivo/database/audit";
import { authorizeSchoolPermissionInTransaction, type VerifiedSchoolActor } from "@arclivo/permissions/server";
import {
  applyVariationToTheme,
  auditThemeContrast,
  collectSnapshotMediaAssetIds,
  footerVariantSchema,
  getWebsiteTemplate,
  headerVariantSchema,
  isReservedPageSlug,
  normalizePageSlug,
  normalizeWebsiteTheme,
  websiteFooterConfigSchema,
  websiteHeaderConfigSchema,
  websiteNavigationSchema,
  websitePageContentSchema,
  websitePageLayoutSchema,
  websitePageTypeSchema,
  websiteTemplateKeySchema,
  websiteThemeSchema,
} from "@arclivo/website-builder";
import { validatePageSections } from "@arclivo/website-builder/server";
import { invalidatePublishedWebsiteCache } from "@/server/public-website.service";
import {
  createImmutableCandidateRelease,
  publishApprovedWebsiteRelease,
} from "@/server/publishing/publication.service";
import { WebsitePublishingError } from "@/server/publishing/publishing-auth";
import { assembleReleaseSnapshotFromDatabase } from "@/server/website-snapshot";
import {
  assertComponentKeysEntitled,
  assertTemplateEntitled,
  assertWebsiteBuilderWriteEntitlement,
  assertWebsitePageCreationQuota,
  getWebsiteEntitlementsInTransaction,
} from "@/server/school/website-entitlements";

export class SchoolWebsiteError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "SchoolWebsiteError";
  }
}

function tenant(actor: VerifiedSchoolActor) {
  if (!actor.schoolId || !actor.membershipId) {
    throw new SchoolWebsiteError("A verified school context is required.", 403, "FORBIDDEN");
  }
  return { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId };
}

async function requirePermission(tx: Prisma.TransactionClient, actor: VerifiedSchoolActor, permission: string) {
  const decision = await authorizeSchoolPermissionInTransaction(tx, { actor, permission });
  if (!decision.allowed) {
    throw new SchoolWebsiteError("This website action is not authorized.", 403, "FORBIDDEN");
  }
}

function handleEntitlementError(error: unknown): never {
  if (error instanceof SchoolWebsiteError) throw error;
  const code = error instanceof Error ? error.message : "";
  if (code === "WEBSITE_PAGE_LIMIT_REACHED") {
    throw new SchoolWebsiteError("The maximum number of pages for the active subscription plan has been reached.", 409, "LIMIT_REACHED");
  }
  if (code.startsWith("PREMIUM_COMPONENT_REQUIRED:")) {
    throw new SchoolWebsiteError("A premium website component requires an upgraded plan or override.", 403, "ENTITLEMENT_REQUIRED");
  }
  if (code.startsWith("PREMIUM_TEMPLATE_REQUIRED:")) {
    throw new SchoolWebsiteError("This website template requires an upgraded plan or override.", 403, "ENTITLEMENT_REQUIRED");
  }
  if (code === "WEBSITE_ENTITLEMENT_UNAVAILABLE") {
    throw new SchoolWebsiteError("Website editing requires an active website builder subscription entitlement.", 403, "ENTITLEMENT_REQUIRED");
  }
  throw error;
}

async function validateSchoolPublicAssets(
  tx: Prisma.TransactionClient,
  schoolId: string,
  assetIds: readonly string[],
) {
  const uniqueIds = [...new Set(assetIds.filter((id) => z.uuid().safeParse(id).success))];
  if (uniqueIds.length === 0) return;

  const [assets, profile, refs] = await Promise.all([
    tx.fileAsset.findMany({
      where: {
        id: { in: uniqueIds },
        schoolId,
        visibility: "PUBLIC",
        lifecycleStatus: "ACTIVE",
        category: { in: ["WEBSITE", "GALLERY", "BANNERS", "BRANDING"] },
      },
      select: { id: true, category: true },
    }),
    tx.schoolProfile.findUnique({
      where: { schoolId },
      select: { logoAssetId: true, faviconAssetId: true },
    }),
    tx.websiteMediaReference.findMany({
      where: {
        schoolId,
        fileAssetId: { in: uniqueIds },
        approvedForPublic: true,
        consentStatus: { in: ["NOT_REQUIRED", "VERIFIED"] },
      },
      select: { fileAssetId: true },
    }),
  ]);

  const activeById = new Set(assets.map((a) => a.id));
  const approvedRefIds = new Set(refs.map((r) => r.fileAssetId));

  for (const id of uniqueIds) {
    if (!activeById.has(id)) {
      throw new SchoolWebsiteError(
        `Media asset ${id} does not belong to this school or is not an active public asset.`,
        409,
        "INVALID_MEDIA",
      );
    }
    const isBrandAsset = profile?.logoAssetId === id || profile?.faviconAssetId === id;
    if (!approvedRefIds.has(id) && !isBrandAsset) {
      throw new SchoolWebsiteError(
        `Media asset ${id} has not been approved for public website display.`,
        409,
        "MEDIA_NOT_APPROVED",
      );
    }
  }
}

export async function getSchoolWebsite(actor: VerifiedSchoolActor) {
  const context = tenant(actor);
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.view");
    const website = await tx.website.findUnique({
      where: { schoolId: context.schoolId },
      include: {
        theme: true,
        settings: true,
        pages: { orderBy: [{ sortOrder: "asc" }, { kind: "asc" }, { slug: "asc" }] },
        navigation: { orderBy: { menuKey: "asc" } },
        releases: { orderBy: { createdAt: "desc" }, take: 20 },
        publications: { orderBy: { publishedAt: "desc" }, take: 10 },
      },
    });
    if (!website) {
      return tx.website.create({
        data: { id: randomUUID(), schoolId: context.schoolId, name: "School website" },
        include: {
          theme: true,
          settings: true,
          pages: true,
          navigation: true,
          releases: true,
          publications: true,
        },
      });
    }
    return website;
  });
}

export async function getSchoolWebsiteConfiguration(actor: VerifiedSchoolActor) {
  const context = tenant(actor);
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.view");
    const [website, entitlements, domains, mediaRefs, previewTokens, assembledPreview] =
      await Promise.all([
        tx.website.findUnique({
          where: { schoolId: context.schoolId },
          include: {
            theme: true,
            settings: true,
            pages: { orderBy: [{ sortOrder: "asc" }, { kind: "asc" }, { slug: "asc" }] },
            navigation: { orderBy: { menuKey: "asc" } },
            releases: { orderBy: { createdAt: "desc" }, take: 20 },
            publications: { orderBy: { publishedAt: "desc" }, take: 10 },
          },
        }),
        getWebsiteEntitlementsInTransaction(tx, context.schoolId),
        tx.domain.findMany({
          where: { schoolId: context.schoolId, lifecycleStatus: { not: "ARCHIVED" } },
          select: {
            id: true,
            hostname: true,
            normalizedHostname: true,
            type: true,
            isPrimary: true,
            routingStatus: true,
            certificateStatus: true,
          },
          orderBy: [{ isPrimary: "desc" }, { hostname: "asc" }],
        }),
        tx.websiteMediaReference.count({ where: { schoolId: context.schoolId } }),
        tx.websitePreviewToken.findMany({
          where: {
            schoolId: context.schoolId,
            revokedAt: null,
            expiresAt: { gt: new Date() },
          },
          select: {
            id: true,
            releaseId: true,
            pageSlug: true,
            expiresAt: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
        assembleReleaseSnapshotFromDatabase(tx, {
          schoolId: context.schoolId,
          includeDraftPages: true,
        }),
      ]);

    return {
      website,
      entitlements,
      domains,
      mediaCount: mediaRefs,
      activePreviewTokens: previewTokens,
      draftSnapshot: assembledPreview?.snapshot ?? null,
    };
  });
}

export async function updateSchoolWebsiteTheme(actor: VerifiedSchoolActor, input: unknown) {
  const context = tenant(actor);
  const parsed = websiteThemeSchema.safeParse(input);
  if (!parsed.success) {
    throw new SchoolWebsiteError("The theme configuration is invalid.", 400, "INVALID_INPUT");
  }

  const normalizedTheme = normalizeWebsiteTheme(parsed.data);
  const contrastAudit = auditThemeContrast(normalizedTheme);

  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.edit_design");
    try {
      await assertWebsiteBuilderWriteEntitlement(tx, context.schoolId);
    } catch (error) {
      handleEntitlementError(error);
    }

    const website = await tx.website.findUnique({ where: { schoolId: context.schoolId } });
    if (!website) throw new SchoolWebsiteError("Website not found.", 404, "NOT_FOUND");

    const typographyValue = parsed.data.typography ?? parsed.data.fonts ?? {};
    const theme = await tx.websiteTheme.upsert({
      where: { schoolId: context.schoolId },
      create: {
        id: randomUUID(),
        schoolId: context.schoolId,
        colors: parsed.data.colors,
        fonts: typographyValue,
        layout: parsed.data.layout ?? {},
        appearance: parsed.data.appearance ?? {},
      },
      update: {
        colors: parsed.data.colors,
        fonts: typographyValue,
        layout: parsed.data.layout ?? {},
        appearance: parsed.data.appearance ?? {},
      },
    });

    await writeAuditEvent(tx, context, {
      action: "website.theme.changed",
      entityType: "WebsiteTheme",
      entityId: theme.id,
      metadata: { websiteId: website.id, contrastPassed: contrastAudit.passed },
    });

    return { theme, contrastAudit };
  });
}

export async function updateSchoolWebsiteHeader(actor: VerifiedSchoolActor, input: unknown) {
  const context = tenant(actor);
  const parsed = websiteHeaderConfigSchema.safeParse(input);
  if (!parsed.success) {
    throw new SchoolWebsiteError("The header configuration is invalid.", 400, "INVALID_INPUT");
  }

  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.edit_design");
    try {
      await assertWebsiteBuilderWriteEntitlement(tx, context.schoolId);
    } catch (error) {
      handleEntitlementError(error);
    }

    const website = await tx.website.findUnique({ where: { schoolId: context.schoolId } });
    if (!website) throw new SchoolWebsiteError("Website not found.", 404, "NOT_FOUND");

    if (parsed.data.logoAssetId) {
      await validateSchoolPublicAssets(tx, context.schoolId, [parsed.data.logoAssetId]);
    }

    const updated = await tx.websiteSettings.upsert({
      where: { schoolId: context.schoolId },
      create: {
        id: randomUUID(),
        schoolId: context.schoolId,
        templateKey: website.templateKey,
        templateVersion: website.templateVersion,
        headerConfig: parsed.data,
        footerConfig: {},
      },
      update: { headerConfig: parsed.data },
    });

    await writeAuditEvent(tx, context, {
      action: "website.header.changed",
      entityType: "WebsiteSettings",
      entityId: updated.id,
      metadata: { websiteId: website.id, variant: parsed.data.variant ?? "classic" },
    });

    return updated;
  });
}

export async function updateSchoolWebsiteFooter(actor: VerifiedSchoolActor, input: unknown) {
  const context = tenant(actor);
  const parsed = websiteFooterConfigSchema.safeParse(input);
  if (!parsed.success) {
    throw new SchoolWebsiteError("The footer configuration is invalid.", 400, "INVALID_INPUT");
  }

  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.edit_design");
    try {
      await assertWebsiteBuilderWriteEntitlement(tx, context.schoolId);
    } catch (error) {
      handleEntitlementError(error);
    }

    const website = await tx.website.findUnique({ where: { schoolId: context.schoolId } });
    if (!website) throw new SchoolWebsiteError("Website not found.", 404, "NOT_FOUND");

    const updated = await tx.websiteSettings.upsert({
      where: { schoolId: context.schoolId },
      create: {
        id: randomUUID(),
        schoolId: context.schoolId,
        templateKey: website.templateKey,
        templateVersion: website.templateVersion,
        headerConfig: {},
        footerConfig: parsed.data,
      },
      update: { footerConfig: parsed.data },
    });

    await writeAuditEvent(tx, context, {
      action: "website.footer.changed",
      entityType: "WebsiteSettings",
      entityId: updated.id,
      metadata: { websiteId: website.id, variant: parsed.data.variant ?? "classic" },
    });

    return updated;
  });
}

export async function updateSchoolWebsiteLayout(actor: VerifiedSchoolActor, input: unknown) {
  const context = tenant(actor);
  const parsed = z
    .object({
      headerVariant: headerVariantSchema.optional(),
      footerVariant: footerVariantSchema.optional(),
    })
    .strict()
    .safeParse(input);
  if (!parsed.success) {
    throw new SchoolWebsiteError("The header or footer configuration is invalid.", 400, "INVALID_INPUT");
  }

  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.edit_design");
    try {
      await assertWebsiteBuilderWriteEntitlement(tx, context.schoolId);
    } catch (error) {
      handleEntitlementError(error);
    }

    const website = await tx.website.findUnique({ where: { schoolId: context.schoolId } });
    if (!website) throw new SchoolWebsiteError("Website not found.", 404, "NOT_FOUND");
    const settings = await tx.websiteSettings.findUnique({ where: { schoolId: context.schoolId } });
    const header =
      z.record(z.string(), z.unknown()).safeParse(settings?.headerConfig ?? {}).data ?? {};
    const footer =
      z.record(z.string(), z.unknown()).safeParse(settings?.footerConfig ?? {}).data ?? {};
    if (parsed.data.headerVariant) header.variant = parsed.data.headerVariant;
    if (parsed.data.footerVariant) footer.variant = parsed.data.footerVariant;

    const updated = await tx.websiteSettings.upsert({
      where: { schoolId: context.schoolId },
      create: {
        id: randomUUID(),
        schoolId: context.schoolId,
        headerConfig: header as unknown as Prisma.InputJsonValue,
        footerConfig: footer as unknown as Prisma.InputJsonValue,
      },
      update: { headerConfig: header as unknown as Prisma.InputJsonValue, footerConfig: footer as unknown as Prisma.InputJsonValue },
    });

    await writeAuditEvent(tx, context, {
      action: "website.layout.changed",
      entityType: "WebsiteSettings",
      entityId: updated.id,
      metadata: { websiteId: website.id },
    });
    return updated;
  });
}

export async function updateSchoolWebsiteNavigation(actor: VerifiedSchoolActor, input: unknown) {
  const context = tenant(actor);
  const parsed = z
    .object({
      menuKey: z.enum(["main", "secondary", "footer"]).default("main"),
      items: websiteNavigationSchema,
    })
    .strict()
    .safeParse(input);
  if (!parsed.success) {
    throw new SchoolWebsiteError("The navigation configuration is invalid.", 400, "INVALID_INPUT");
  }

  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.manage_navigation");
    try {
      await assertWebsiteBuilderWriteEntitlement(tx, context.schoolId);
    } catch (error) {
      handleEntitlementError(error);
    }

    const website = await tx.website.findUnique({ where: { schoolId: context.schoolId } });
    if (!website) throw new SchoolWebsiteError("Website not found.", 404, "NOT_FOUND");

    const navigation = await tx.websiteNavigation.upsert({
      where: { schoolId_menuKey: { schoolId: context.schoolId, menuKey: parsed.data.menuKey } },
      create: {
        id: randomUUID(),
        schoolId: context.schoolId,
        websiteId: website.id,
        menuKey: parsed.data.menuKey,
        items: parsed.data.items,
      },
      update: { items: parsed.data.items },
    });

    await writeAuditEvent(tx, context, {
      action: "website.navigation.changed",
      entityType: "WebsiteNavigation",
      entityId: navigation.id,
      metadata: { websiteId: website.id, menuKey: parsed.data.menuKey },
    });
    return navigation;
  });
}

const pageCreateInputSchema = z
  .object({
    slug: z.string().trim().min(1).max(160),
    title: z.string().trim().min(1).max(200),
    kind: z.enum(["STANDARD", "SYSTEM"]).default("STANDARD"),
    pageType: websitePageTypeSchema.default("custom"),
    layout: websitePageLayoutSchema.default("standard"),
    content: websitePageContentSchema.optional(),
    seoTitle: z.string().trim().max(200).nullable().optional(),
    seoDescription: z.string().trim().max(320).nullable().optional(),
    seoImageAssetId: z.uuid().nullable().optional(),
  })
  .strict();

export async function createSchoolWebsitePage(actor: VerifiedSchoolActor, input: unknown) {
  const context = tenant(actor);
  const parsed = pageCreateInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new SchoolWebsiteError("The page payload is invalid.", 400, "INVALID_INPUT");
  }

  const normalizedSlugResult = normalizePageSlug(parsed.data.slug);
  if (!normalizedSlugResult.valid || isReservedPageSlug(normalizedSlugResult.slug)) {
    throw new SchoolWebsiteError("This page slug is reserved or invalid.", 400, "INVALID_SLUG");
  }

  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.edit_content");
    let entitlements;
    try {
      entitlements = await assertWebsitePageCreationQuota(tx, context.schoolId);
    } catch (error) {
      handleEntitlementError(error);
    }

    const website = await tx.website.findUnique({ where: { schoolId: context.schoolId } });
    if (!website) throw new SchoolWebsiteError("Website not found.", 404, "NOT_FOUND");

    const sectionsInput = parsed.data.content?.sections ?? [
      {
        id: randomUUID(),
        component: "rich-text",
        componentId: "rich-text",
        version: 1,
        enabled: true,
        order: 0,
        config: { heading: parsed.data.title, body: "Add school content sections here." },
      },
    ];
    const validation = validatePageSections(sectionsInput);
    if (!validation.valid) {
      throw new SchoolWebsiteError(
        validation.diagnostics[0]?.message ?? "Page sections failed validation.",
        400,
        "INVALID_SECTION",
      );
    }

    try {
      assertComponentKeysEntitled(
        entitlements,
        validation.normalizedSections.map((s) => s.component ?? s.componentId ?? ""),
      );
    } catch (error) {
      handleEntitlementError(error);
    }

    const referencedMediaIds = collectSnapshotMediaAssetIds({
      pages: [
        {
          seoImageAssetId: parsed.data.seoImageAssetId ?? null,
          content: { sections: validation.normalizedSections },
        },
      ],
    });
    await validateSchoolPublicAssets(tx, context.schoolId, referencedMediaIds);

    const normalizedContent = { version: 1 as const, sections: validation.normalizedSections };
    const page = await tx.websitePage.create({
      data: {
        id: randomUUID(),
        schoolId: context.schoolId,
        websiteId: website.id,
        slug: normalizedSlugResult.slug,
        title: parsed.data.title,
        kind: parsed.data.kind,
        pageType: parsed.data.pageType,
        layout: parsed.data.layout,
        status: "DRAFT",
        content: normalizedContent as unknown as Prisma.InputJsonValue,
        seoTitle: parsed.data.seoTitle ?? null,
        seoDescription: parsed.data.seoDescription ?? null,
        seoImageAssetId: parsed.data.seoImageAssetId ?? null,
      },
    });

    await tx.websiteRevision.create({
      data: {
        id: randomUUID(),
        schoolId: context.schoolId,
        websitePageId: page.id,
        revision: 1,
        snapshot: {
          title: page.title,
          layout: page.layout,
          content: normalizedContent,
          seoTitle: page.seoTitle,
          seoDescription: page.seoDescription,
        } as unknown as Prisma.InputJsonValue,
        createdBy: context.actorId,
      },
    });

    await writeAuditEvent(tx, context, {
      action: "website.page.created",
      entityType: "WebsitePage",
      entityId: page.id,
      metadata: { slug: page.slug, layout: page.layout },
    });

    return page;
  });
}

const pageUpdateInputSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    layout: websitePageLayoutSchema.optional(),
    content: websitePageContentSchema.optional(),
    seoTitle: z.string().trim().max(200).nullable().optional(),
    seoDescription: z.string().trim().max(320).nullable().optional(),
    seoImageAssetId: z.uuid().nullable().optional(),
  })
  .strict();

export async function updateSchoolWebsitePage(
  actor: VerifiedSchoolActor,
  pageId: string,
  input: unknown,
) {
  const context = tenant(actor);
  if (!z.uuid().safeParse(pageId).success) {
    throw new SchoolWebsiteError("Invalid page identifier.", 400, "INVALID_INPUT");
  }
  const parsed = pageUpdateInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new SchoolWebsiteError("The page update payload is invalid.", 400, "INVALID_INPUT");
  }

  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.edit_content");
    let entitlements;
    try {
      entitlements = await assertWebsiteBuilderWriteEntitlement(tx, context.schoolId);
    } catch (error) {
      handleEntitlementError(error);
    }

    const existing = await tx.websitePage.findFirst({
      where: { id: pageId, schoolId: context.schoolId },
    });
    if (!existing) {
      throw new SchoolWebsiteError("Website page not found.", 404, "NOT_FOUND");
    }

    let nextContent = existing.content;
    if (parsed.data.content) {
      const validation = validatePageSections(parsed.data.content.sections);
      if (!validation.valid) {
        throw new SchoolWebsiteError(
          validation.diagnostics[0]?.message ?? "Page sections failed validation.",
          400,
          "INVALID_SECTION",
        );
      }
      try {
        assertComponentKeysEntitled(
          entitlements,
          validation.normalizedSections.map((s) => s.component ?? s.componentId ?? ""),
        );
      } catch (error) {
        handleEntitlementError(error);
      }
      nextContent = { version: 1, sections: validation.normalizedSections } as unknown as Prisma.JsonValue;
    }

    const nextSeoImageAssetId =
      parsed.data.seoImageAssetId !== undefined
        ? parsed.data.seoImageAssetId
        : existing.seoImageAssetId;

    const sectionsForAssetCheck = ((nextContent as { sections?: unknown[] })?.sections ?? []) as never[];
    const referencedMediaIds = collectSnapshotMediaAssetIds({
      pages: [
        {
          seoImageAssetId: nextSeoImageAssetId,
          content: { sections: sectionsForAssetCheck },
        },
      ],
    });
    await validateSchoolPublicAssets(tx, context.schoolId, referencedMediaIds);

    const latestRev = await tx.websiteRevision.findFirst({
      where: { schoolId: context.schoolId, websitePageId: existing.id },
      orderBy: { revision: "desc" },
      select: { revision: true },
    });

    const updated = await tx.websitePage.update({
      where: { id: existing.id },
      data: {
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.layout !== undefined ? { layout: parsed.data.layout } : {}),
        ...(parsed.data.content !== undefined ? { content: nextContent as Prisma.InputJsonValue } : {}),
        ...(parsed.data.seoTitle !== undefined ? { seoTitle: parsed.data.seoTitle } : {}),
        ...(parsed.data.seoDescription !== undefined
          ? { seoDescription: parsed.data.seoDescription }
          : {}),
        ...(parsed.data.seoImageAssetId !== undefined
          ? { seoImageAssetId: parsed.data.seoImageAssetId }
          : {}),
      },
    });

    await tx.websiteRevision.create({
      data: {
        id: randomUUID(),
        schoolId: context.schoolId,
        websitePageId: updated.id,
        revision: (latestRev?.revision ?? 0) + 1,
        snapshot: {
          title: updated.title,
          layout: updated.layout,
          content: nextContent,
          seoTitle: updated.seoTitle,
          seoDescription: updated.seoDescription,
        } as Prisma.InputJsonValue,
        createdBy: context.actorId,
      },
    });

    await writeAuditEvent(tx, context, {
      action: "website.page.updated",
      entityType: "WebsitePage",
      entityId: updated.id,
      metadata: { slug: updated.slug, revision: (latestRev?.revision ?? 0) + 1 },
    });

    return updated;
  });
}

export async function applySchoolWebsiteTemplate(actor: VerifiedSchoolActor, input: unknown) {
  const context = tenant(actor);
  const parsed = z
    .object({
      templateKey: websiteTemplateKeySchema,
      variationKey: z.string().min(1).max(60).optional(),
      overwriteExistingPages: z.boolean().default(false),
      preserveTheme: z.boolean().default(false),
    })
    .strict()
    .safeParse(input);
  if (!parsed.success) {
    throw new SchoolWebsiteError("The template selection is invalid.", 400, "INVALID_INPUT");
  }
  const template = getWebsiteTemplate(parsed.data.templateKey);
  if (!template) {
    throw new SchoolWebsiteError("The template is unavailable.", 404, "NOT_FOUND");
  }

  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.apply_template");
    try {
      const entitlements = await assertWebsiteBuilderWriteEntitlement(tx, context.schoolId);
      assertTemplateEntitled(entitlements, template.key);
    } catch (error) {
      handleEntitlementError(error);
    }

    const website = await tx.website.findUnique({ where: { schoolId: context.schoolId } });
    if (!website) throw new SchoolWebsiteError("Website not found.", 404, "NOT_FOUND");

    await tx.website.update({
      where: { id: website.id },
      data: { templateKey: template.key, templateVersion: template.version },
    });

    await tx.websiteSettings.upsert({
      where: { schoolId: context.schoolId },
      create: {
        id: randomUUID(),
        schoolId: context.schoolId,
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

    if (!parsed.data.preserveTheme) {
      const selectedVariation = parsed.data.variationKey
        ? template.variations?.find((v) => v.key === parsed.data.variationKey)
        : undefined;
      const effectiveTheme = selectedVariation ? applyVariationToTheme(template.theme, selectedVariation) : template.theme;
      await tx.websiteTheme.upsert({
        where: { schoolId: context.schoolId },
        create: {
          id: randomUUID(),
          schoolId: context.schoolId,
          colors: effectiveTheme.colors,
          fonts: effectiveTheme.typography ?? effectiveTheme.fonts ?? {},
          layout: effectiveTheme.layout ?? {},
          appearance: effectiveTheme.appearance ?? {},
        },
        update: {
          colors: effectiveTheme.colors,
          fonts: effectiveTheme.typography ?? effectiveTheme.fonts ?? {},
          layout: effectiveTheme.layout ?? {},
          appearance: effectiveTheme.appearance ?? {},
        },
      });
    }

    const existingMainNav = await tx.websiteNavigation.findUnique({
      where: { schoolId_menuKey: { schoolId: context.schoolId, menuKey: "main" } },
    });
    const navItems = Array.isArray(existingMainNav?.items) ? existingMainNav.items : [];
    if (!existingMainNav || navItems.length === 0 || parsed.data.overwriteExistingPages) {
      await tx.websiteNavigation.upsert({
        where: { schoolId_menuKey: { schoolId: context.schoolId, menuKey: "main" } },
        create: {
          id: randomUUID(),
          schoolId: context.schoolId,
          websiteId: website.id,
          menuKey: "main",
          items: template.navigation as unknown as Prisma.InputJsonValue,
        },
        update: {
          items: template.navigation as unknown as Prisma.InputJsonValue,
        },
      });
    }

    const existingPages = await tx.websitePage.findMany({
      where: { schoolId: context.schoolId },
      select: { id: true, slug: true },
    });
    const existingBySlug = new Map(
      existingPages.map((p) => [normalizePageSlug(p.slug).slug, p.id]),
    );

    let createdCount = 0;
    let updatedCount = 0;
    let preservedCount = 0;

    for (let i = 0; i < template.pages.length; i += 1) {
      const page = template.pages[i]!;
      const canonicalSlug = page.slug === "" ? "" : page.slug;
      const existingId =
        existingBySlug.get(normalizePageSlug(canonicalSlug).slug) ??
        (canonicalSlug === "" ? existingBySlug.get("") : undefined);

      const contentPayload = {
        version: 1,
        sections: page.sections.map((section) => ({
          ...section,
          id: randomUUID(),
        })),
      };

      if (existingId) {
        if (!parsed.data.overwriteExistingPages) {
          preservedCount += 1;
          continue;
        }
        const latestRev = await tx.websiteRevision.findFirst({
          where: { schoolId: context.schoolId, websitePageId: existingId },
          orderBy: { revision: "desc" },
          select: { revision: true },
        });
        await tx.websitePage.update({
          where: { id: existingId },
          data: {
            title: page.title,
            layout: page.layout,
            pageType: page.pageType,
            content: contentPayload as unknown as Prisma.InputJsonValue,
            seoTitle: page.seoTitleSuffix,
            seoDescription: page.seoDescription,
          },
        });
        await tx.websiteRevision.create({
          data: {
            id: randomUUID(),
            schoolId: context.schoolId,
            websitePageId: existingId,
            revision: (latestRev?.revision ?? 0) + 1,
            snapshot: {
              title: page.title,
              layout: page.layout,
              content: contentPayload,
            } as unknown as Prisma.InputJsonValue,
            createdBy: context.actorId,
          },
        });
        updatedCount += 1;
      } else {
        const pageId = randomUUID();
        await tx.websitePage.create({
          data: {
            id: pageId,
            schoolId: context.schoolId,
            websiteId: website.id,
            slug: canonicalSlug === "" ? "/" : canonicalSlug,
            title: page.title,
            kind: page.kind,
            pageType: page.pageType,
            layout: page.layout,
            sortOrder: i,
            status: "DRAFT",
            content: contentPayload as unknown as Prisma.InputJsonValue,
            seoTitle: page.seoTitleSuffix,
            seoDescription: page.seoDescription,
          },
        });
        await tx.websiteRevision.create({
          data: {
            id: randomUUID(),
            schoolId: context.schoolId,
            websitePageId: pageId,
            revision: 1,
            snapshot: {
              title: page.title,
              layout: page.layout,
              content: contentPayload,
            } as unknown as Prisma.InputJsonValue,
            createdBy: context.actorId,
          },
        });
        createdCount += 1;
      }
    }

    await writeAuditEvent(tx, context, {
      action: "website.template.applied",
      entityType: "Website",
      entityId: website.id,
      metadata: {
        templateKey: template.key,
        templateVersion: template.version,
        overwriteExistingPages: parsed.data.overwriteExistingPages,
        createdCount,
        updatedCount,
        preservedCount,
      },
    });

    return {
      templateKey: template.key,
      templateVersion: template.version,
      createdCount,
      updatedCount,
      preservedCount,
    };
  });
}

export async function createSchoolWebsiteRelease(actor: VerifiedSchoolActor, input: unknown) {
  const context = tenant(actor);
  const parsed = z
    .object({
      label: z.string().trim().min(1).max(120).optional(),
      pageSlug: z.string().trim().max(160).optional(),
    })
    .strict()
    .safeParse(input);
  if (!parsed.success) {
    throw new SchoolWebsiteError("The release request is invalid.", 400, "INVALID_INPUT");
  }

  const websiteId = await withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.edit_content");
    try {
      await assertWebsiteBuilderWriteEntitlement(tx, context.schoolId);
    } catch (error) {
      handleEntitlementError(error);
    }
    const ws = await tx.website.findUnique({ where: { schoolId: context.schoolId }, select: { id: true } });
    if (!ws) throw new SchoolWebsiteError("Website not found.", 404, "NOT_FOUND");
    return ws.id;
  });

  try {
    return await createImmutableCandidateRelease(websiteId, {
      label: parsed.data.label,
      changeSummary: parsed.data.pageSlug ? `Updated ${parsed.data.pageSlug}` : parsed.data.label,
    });
  } catch (err) {
    if (err instanceof WebsitePublishingError) {
      throw new SchoolWebsiteError(err.message, err.status, err.code);
    }
    throw err;
  }
}

export async function publishSchoolWebsiteRelease(actor: VerifiedSchoolActor, releaseId: string) {
  const context = tenant(actor);
  if (!z.uuid().safeParse(releaseId).success) {
    throw new SchoolWebsiteError("Invalid release identifier.", 400, "INVALID_INPUT");
  }

  const websiteId = await withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.publish");
    const ws = await tx.website.findUnique({ where: { schoolId: context.schoolId }, select: { id: true } });
    if (!ws) throw new SchoolWebsiteError("Website not found.", 404, "NOT_FOUND");
    return ws.id;
  });

  try {
    const published = await publishApprovedWebsiteRelease(websiteId, releaseId);
    return { published: true, releaseId: published.releaseId };
  } catch (err) {
    if (err instanceof WebsitePublishingError) {
      throw new SchoolWebsiteError(err.message, err.status, err.code);
    }
    throw err;
  }
}

export async function createSchoolWebsitePreview(
  actor: VerifiedSchoolActor,
  releaseId: string | null,
  pageSlug = "",
) {
  const context = tenant(actor);
  if (releaseId && !z.uuid().safeParse(releaseId).success) {
    throw new SchoolWebsiteError("Invalid release identifier.", 400, "INVALID_INPUT");
  }

  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.preview");
    const website = await tx.website.findUnique({ where: { schoolId: context.schoolId } });
    if (!website) throw new SchoolWebsiteError("Website not found.", 404, "NOT_FOUND");
    if (releaseId) {
      const release = await tx.websiteRelease.findFirst({
        where: { id: releaseId, schoolId: context.schoolId, websiteId: website.id },
      });
      if (!release) throw new SchoolWebsiteError("Preview release not found.", 404, "NOT_FOUND");
    }

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const tokenRecord = await tx.websitePreviewToken.create({
      data: {
        id: randomUUID(),
        schoolId: context.schoolId,
        websiteId: website.id,
        tokenHash,
        releaseId,
        pageSlug: normalizePageSlug(pageSlug).slug.slice(0, 160),
        expiresAt: new Date(Date.now() + 30 * 60_000),
        createdBy: context.actorId,
      },
    });
    await tx.$executeRaw`
      UPDATE "website_preview_tokens"
      SET "expires_at" = clock_timestamp() + INTERVAL '30 minutes'
      WHERE "id" = ${tokenRecord.id}::uuid
        AND "school_id" = ${context.schoolId}::uuid
    `;

    await writeAuditEvent(tx, context, {
      action: "website.preview.created",
      entityType: "WebsitePreviewToken",
      entityId: tokenRecord.id,
      metadata: { ...(releaseId ? { releaseId } : {}), pageSlug },
    });

    return {
      tokenId: tokenRecord.id,
      previewToken: token,
      expiresInSeconds: 1800,
    };
  });
}

export async function revokeSchoolWebsitePreviewToken(
  actor: VerifiedSchoolActor,
  tokenId: string,
  reason = "Revoked by school administrator",
) {
  const context = tenant(actor);
  if (!z.uuid().safeParse(tokenId).success) {
    throw new SchoolWebsiteError("Invalid preview token identifier.", 400, "INVALID_INPUT");
  }

  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.preview");
    const token = await tx.websitePreviewToken.findFirst({
      where: { id: tokenId, schoolId: context.schoolId },
    });
    if (!token) throw new SchoolWebsiteError("Preview token not found.", 404, "NOT_FOUND");

    await tx.websitePreviewToken.update({
      where: { id: token.id },
      data: {
        revokedAt: new Date(),
        revokedBy: context.actorId,
        revokeReason: reason.slice(0, 200),
      },
    });

    await writeAuditEvent(tx, context, {
      action: "website.preview.revoked",
      entityType: "WebsitePreviewToken",
      entityId: token.id,
      metadata: { reason: reason.slice(0, 200) },
    });

    return { revoked: true, tokenId: token.id };
  });
}
