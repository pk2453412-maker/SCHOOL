import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import {
  authorizePlatformPermissionInTransaction,
  type VerifiedPlatformActor,
} from "@arclivo/permissions/server";
import {
  auditThemeContrast,
  getWebsiteTemplate,
  normalizePageSlug,
  normalizeWebsiteTheme,
  releaseSnapshotSchema,
  websiteFooterConfigSchema,
  websiteHeaderConfigSchema,
  websiteTemplateRegistry,
  websiteThemeSchema,
  websiteTemplateKeySchema,
} from "@arclivo/website-builder";
import { invalidatePublishedWebsiteCache } from "@/server/public-website.service";
import {
  createImmutableCandidateRelease,
  publishApprovedWebsiteRelease,
} from "@/server/publishing/publication.service";
import { WebsitePublishingError } from "@/server/publishing/publishing-auth";
import { assembleReleaseSnapshotFromDatabase } from "@/server/website-snapshot";

export class PlatformWebsiteError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "PlatformWebsiteError";
  }
}

const platformWebsiteConfigurationInclude = {
  school: {
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      domains: {
        where: { lifecycleStatus: { not: "ARCHIVED" } },
        select: {
          id: true,
          hostname: true,
          normalizedHostname: true,
          isPrimary: true,
          routingStatus: true,
          certificateStatus: true,
        },
      },
    },
  },
  theme: true,
  settings: true,
  pages: { orderBy: [{ sortOrder: "asc" }, { slug: "asc" }] },
  navigation: { orderBy: { menuKey: "asc" } },
  releases: { orderBy: { createdAt: "desc" }, take: 20 },
  publications: { orderBy: { publishedAt: "desc" }, take: 10 },
  designerAssignments: {
    where: { isActive: true, revokedAt: null },
    include: {
      platformMembership: {
        select: {
          id: true,
          type: true,
          user: { select: { displayName: true, email: true } },
        },
      },
    },
  },
} satisfies Prisma.WebsiteInclude;

type PlatformWebsiteConfiguration = Prisma.WebsiteGetPayload<{
  include: typeof platformWebsiteConfigurationInclude;
}> & { draftSnapshot: z.infer<typeof releaseSnapshotSchema> | null };

async function requirePermission(
  tx: Prisma.TransactionClient,
  actor: VerifiedPlatformActor,
  permission: string,
) {
  const decision = await authorizePlatformPermissionInTransaction(tx, { actor, permission });
  if (!decision.allowed || decision.scope !== "PLATFORM") {
    throw new PlatformWebsiteError("This website action is not authorized.", 403, "FORBIDDEN");
  }
}

async function assertDesignerOrUnrestrictedAccess(
  tx: Prisma.TransactionClient,
  actor: VerifiedPlatformActor,
  websiteId: string,
) {
  const adminDecision = await authorizePlatformPermissionInTransaction(tx, {
    actor,
    permission: "platform.websites.assign_designer",
  });
  if (adminDecision.allowed && adminDecision.scope === "PLATFORM") {
    return;
  }

  const assignment = await tx.websiteDesignerAssignment.findFirst({
    where: {
      websiteId,
      platformMembershipId: actor.platformMembershipId!,
      isActive: true,
      revokedAt: null,
    },
    select: { id: true },
  });

  if (!assignment) {
    throw new PlatformWebsiteError(
      "Designer access is scoped to assigned school websites only.",
      403,
      "DESIGNER_NOT_ASSIGNED",
    );
  }
}

function transaction<Result>(
  actor: VerifiedPlatformActor,
  operation: (tx: Prisma.TransactionClient) => Promise<Result>,
  options?: { maxWait?: number; timeout?: number },
) {
  if (!actor.platformMembershipId) {
    throw new PlatformWebsiteError("A verified platform context is required.", 403, "FORBIDDEN");
  }
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId },
    operation,
    options,
  );
}

export async function listPlatformWebsiteTemplates(actor: VerifiedPlatformActor) {
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.websites.templates.view");
    const dbTemplates = await tx.websiteTemplate.findMany({
      where: { isActive: true },
      orderBy: [{ category: "asc" }, { name: "asc" }],
      include: {
        versions: { orderBy: { version: "desc" }, take: 5 },
      },
    });
    if (dbTemplates.length > 0) {
      return dbTemplates;
    }
    return websiteTemplateRegistry.map((template) => ({
      id: template.key,
      key: template.key,
      version: template.version,
      name: template.name,
      description: template.description,
      category: template.category,
      configuration: template,
      isActive: template.available,
      versions: [],
    }));
  });
}

export async function listPlatformWebsiteProjects(
  actor: VerifiedPlatformActor,
  input: { search?: string; page?: number; pageSize?: number } = {},
) {
  const page = Math.max(0, input.page ?? 0);
  const pageSize = Math.min(50, Math.max(1, input.pageSize ?? 20));
  const search = input.search?.trim();

  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.websites.view");
    const adminDecision = await authorizePlatformPermissionInTransaction(tx, {
      actor,
      permission: "platform.websites.assign_designer",
    });

    const where: Prisma.WebsiteWhereInput = {
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { school: { name: { contains: search, mode: "insensitive" } } },
              { school: { slug: { contains: search, mode: "insensitive" } } },
            ],
          }
        : {}),
      ...(adminDecision.allowed && adminDecision.scope === "PLATFORM"
        ? {}
        : {
            designerAssignments: {
              some: {
                platformMembershipId: actor.platformMembershipId!,
                isActive: true,
                revokedAt: null,
              },
            },
          }),
    };

    const [total, items] = await Promise.all([
      tx.website.count({ where }),
      tx.website.findMany({
        where,
        skip: page * pageSize,
        take: pageSize,
        orderBy: { updatedAt: "desc" },
        include: {
          school: {
            select: {
              id: true,
              name: true,
              slug: true,
              status: true,
              domains: {
                where: { isPrimary: true, lifecycleStatus: "ACTIVE" },
                select: { normalizedHostname: true },
                take: 1,
              },
            },
          },
          theme: { select: { id: true } },
          _count: { select: { pages: true, releases: true } },
        },
      }),
    ]);

    return { total, page, pageSize, items };
  }, { maxWait: 15_000, timeout: 30_000 });
}

export async function getPlatformWebsiteConfiguration(
  actor: VerifiedPlatformActor,
  websiteId: string,
): Promise<PlatformWebsiteConfiguration> {
  if (!z.uuid().safeParse(websiteId).success) {
    throw new PlatformWebsiteError("Invalid website identifier.", 400, "INVALID_INPUT");
  }
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.websites.view");
    await assertDesignerOrUnrestrictedAccess(tx, actor, websiteId);

    const website = await tx.website.findUnique({
      where: { id: websiteId },
      include: platformWebsiteConfigurationInclude,
    });
    if (!website) throw new PlatformWebsiteError("Website not found.", 404, "NOT_FOUND");

    const draftAssembled = await assembleReleaseSnapshotFromDatabase(tx, {
      schoolId: website.schoolId,
      includeDraftPages: true,
    });

    return {
      ...website,
      draftSnapshot: draftAssembled?.snapshot ?? null,
    };
  });
}

export async function applyPlatformWebsiteTemplate(
  actor: VerifiedPlatformActor,
  websiteId: string,
  input: unknown,
) {
  if (!z.uuid().safeParse(websiteId).success) {
    throw new PlatformWebsiteError("Invalid website identifier.", 400, "INVALID_INPUT");
  }
  const parsed = z
    .object({
      templateKey: websiteTemplateKeySchema,
      overwriteExistingPages: z.boolean().default(false),
    })
    .strict()
    .safeParse(input);
  if (!parsed.success) {
    throw new PlatformWebsiteError("The template selection is invalid.", 400, "INVALID_INPUT");
  }
  const template = getWebsiteTemplate(parsed.data.templateKey);
  if (!template) {
    throw new PlatformWebsiteError("The template is unavailable.", 404, "NOT_FOUND");
  }

  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.websites.manage");
    await assertDesignerOrUnrestrictedAccess(tx, actor, websiteId);

    const website = await tx.website.findUnique({ where: { id: websiteId } });
    if (!website) throw new PlatformWebsiteError("Website not found.", 404, "NOT_FOUND");

    await tx.website.update({
      where: { id: website.id },
      data: { templateKey: template.key, templateVersion: template.version },
    });
    await tx.websiteSettings.upsert({
      where: { schoolId: website.schoolId },
      create: {
        id: randomUUID(),
        schoolId: website.schoolId,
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
    await tx.websiteTheme.upsert({
      where: { schoolId: website.schoolId },
      create: {
        id: randomUUID(),
        schoolId: website.schoolId,
        colors: template.theme.colors,
        fonts: template.theme.typography ?? template.theme.fonts ?? {},
        layout: template.theme.layout ?? {},
        appearance: template.theme.appearance ?? {},
      },
      update: {
        colors: template.theme.colors,
        fonts: template.theme.typography ?? template.theme.fonts ?? {},
        layout: template.theme.layout ?? {},
        appearance: template.theme.appearance ?? {},
      },
    });

    const existingPages = await tx.websitePage.findMany({
      where: { schoolId: website.schoolId },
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
      const existingId = existingBySlug.get(normalizePageSlug(page.slug).slug);
      const contentPayload = {
        version: 1,
        sections: page.sections.map((section) => ({ ...section, id: randomUUID() })),
      };
      if (existingId) {
        if (!parsed.data.overwriteExistingPages) {
          preservedCount += 1;
          continue;
        }
        await tx.websitePage.update({
          where: { id: existingId },
          data: {
            title: page.title,
            layout: page.layout,
            pageType: page.pageType,
            content: contentPayload as unknown as Prisma.InputJsonValue,
          },
        });
        updatedCount += 1;
      } else {
        await tx.websitePage.create({
          data: {
            id: randomUUID(),
            schoolId: website.schoolId,
            websiteId: website.id,
            slug: page.slug === "" ? "/" : page.slug,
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
        createdCount += 1;
      }
    }

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "website.template.applied",
        entityType: "Website",
        entityId: website.id,
        metadata: {
          templateKey: template.key,
          templateVersion: template.version,
          overwriteExistingPages: parsed.data.overwriteExistingPages,
          scope: "PLATFORM",
        },
      },
    );

    return {
      templateKey: template.key,
      templateVersion: template.version,
      createdCount,
      updatedCount,
      preservedCount,
    };
  });
}

export async function updatePlatformWebsiteTheme(
  actor: VerifiedPlatformActor,
  websiteId: string,
  input: unknown,
) {
  if (!z.uuid().safeParse(websiteId).success) {
    throw new PlatformWebsiteError("Invalid website identifier.", 400, "INVALID_INPUT");
  }
  const parsed = websiteThemeSchema.safeParse(input);
  if (!parsed.success) {
    throw new PlatformWebsiteError("The theme configuration is invalid.", 400, "INVALID_INPUT");
  }
  const normalizedTheme = normalizeWebsiteTheme(parsed.data);
  const contrastAudit = auditThemeContrast(normalizedTheme);

  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.websites.manage");
    await assertDesignerOrUnrestrictedAccess(tx, actor, websiteId);

    const website = await tx.website.findUnique({ where: { id: websiteId } });
    if (!website) throw new PlatformWebsiteError("Website not found.", 404, "NOT_FOUND");

    const theme = await tx.websiteTheme.upsert({
      where: { schoolId: website.schoolId },
      create: {
        id: randomUUID(),
        schoolId: website.schoolId,
        colors: parsed.data.colors,
        fonts: parsed.data.typography ?? parsed.data.fonts ?? {},
        layout: parsed.data.layout ?? {},
        appearance: parsed.data.appearance ?? {},
      },
      update: {
        colors: parsed.data.colors,
        fonts: parsed.data.typography ?? parsed.data.fonts ?? {},
        layout: parsed.data.layout ?? {},
        appearance: parsed.data.appearance ?? {},
      },
    });

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "website.theme.changed",
        entityType: "WebsiteTheme",
        entityId: theme.id,
        metadata: { websiteId: website.id, schoolId: website.schoolId, scope: "PLATFORM" },
      },
    );

    return { theme, contrastAudit };
  });
}

export async function updatePlatformWebsiteLayout(
  actor: VerifiedPlatformActor,
  websiteId: string,
  input: unknown,
) {
  if (!z.uuid().safeParse(websiteId).success) {
    throw new PlatformWebsiteError("Invalid website identifier.", 400, "INVALID_INPUT");
  }
  const parsed = z
    .object({
      header: websiteHeaderConfigSchema.optional(),
      footer: websiteFooterConfigSchema.optional(),
    })
    .strict()
    .safeParse(input);
  if (!parsed.success || (!parsed.data.header && !parsed.data.footer)) {
    throw new PlatformWebsiteError("Header or footer configuration is required.", 400, "INVALID_INPUT");
  }

  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.websites.manage");
    await assertDesignerOrUnrestrictedAccess(tx, actor, websiteId);

    const website = await tx.website.findUnique({
      where: { id: websiteId },
      include: { settings: true },
    });
    if (!website) throw new PlatformWebsiteError("Website not found.", 404, "NOT_FOUND");

    const updated = await tx.websiteSettings.upsert({
      where: { schoolId: website.schoolId },
      create: {
        id: randomUUID(),
        schoolId: website.schoolId,
        templateKey: website.templateKey,
        templateVersion: website.templateVersion,
        headerConfig: (parsed.data.header ?? website.settings?.headerConfig ?? {}) as Prisma.InputJsonValue,
        footerConfig: (parsed.data.footer ?? website.settings?.footerConfig ?? {}) as Prisma.InputJsonValue,
      },
      update: {
        ...(parsed.data.header ? { headerConfig: parsed.data.header as Prisma.InputJsonValue } : {}),
        ...(parsed.data.footer ? { footerConfig: parsed.data.footer as Prisma.InputJsonValue } : {}),
      },
    });

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "website.layout.changed",
        entityType: "WebsiteSettings",
        entityId: updated.id,
        metadata: { websiteId: website.id, scope: "PLATFORM" },
      },
    );

    return updated;
  });
}

export async function createPlatformWebsitePreview(
  actor: VerifiedPlatformActor,
  websiteId: string,
  input: { releaseId?: string | null; pageSlug?: string } = {},
) {
  if (!z.uuid().safeParse(websiteId).success) {
    throw new PlatformWebsiteError("Invalid website identifier.", 400, "INVALID_INPUT");
  }

  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.websites.preview");
    await assertDesignerOrUnrestrictedAccess(tx, actor, websiteId);

    const website = await tx.website.findUnique({ where: { id: websiteId } });
    if (!website) throw new PlatformWebsiteError("Website not found.", 404, "NOT_FOUND");

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const record = await tx.websitePreviewToken.create({
      data: {
        id: randomUUID(),
        schoolId: website.schoolId,
        websiteId: website.id,
        tokenHash,
        releaseId: input.releaseId ?? null,
        pageSlug: normalizePageSlug(input.pageSlug ?? "").slug.slice(0, 160),
        expiresAt: new Date(Date.now() + 30 * 60_000),
        createdBy: actor.userId,
      },
    });

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "website.preview.created",
        entityType: "WebsitePreviewToken",
        entityId: record.id,
        metadata: { websiteId: website.id, scope: "PLATFORM" },
      },
    );

    return { tokenId: record.id, previewToken: token, expiresInSeconds: 1800 };
  });
}

export async function assignPlatformWebsiteDesigner(
  actor: VerifiedPlatformActor,
  websiteId: string,
  input: unknown,
) {
  if (!z.uuid().safeParse(websiteId).success) {
    throw new PlatformWebsiteError("Invalid website identifier.", 400, "INVALID_INPUT");
  }
  const parsed = z
    .object({
      platformMembershipId: z.uuid(),
      isActive: z.boolean().default(true),
      notes: z.string().trim().max(500).optional(),
    })
    .strict()
    .safeParse(input);
  if (!parsed.success) {
    throw new PlatformWebsiteError("Invalid designer assignment payload.", 400, "INVALID_INPUT");
  }

  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.websites.assign_designer");
    const [website, targetMembership] = await Promise.all([
      tx.website.findUnique({ where: { id: websiteId } }),
      tx.platformMembership.findUnique({
        where: { id: parsed.data.platformMembershipId },
        select: { id: true, type: true, status: true },
      }),
    ]);

    if (!website) throw new PlatformWebsiteError("Website not found.", 404, "NOT_FOUND");
    if (!targetMembership || targetMembership.status !== "ACTIVE") {
      throw new PlatformWebsiteError("Active platform membership not found.", 404, "NOT_FOUND");
    }

    const assignment = await tx.websiteDesignerAssignment.upsert({
      where: {
        websiteId_platformMembershipId: {
          websiteId: website.id,
          platformMembershipId: targetMembership.id,
        },
      },
      create: {
        id: randomUUID(),
        schoolId: website.schoolId,
        websiteId: website.id,
        platformMembershipId: targetMembership.id,
        assignedByMembershipId: actor.platformMembershipId!,
        isActive: parsed.data.isActive,
        notes: parsed.data.notes ?? null,
        revokedAt: parsed.data.isActive ? null : new Date(),
      },
      update: {
        isActive: parsed.data.isActive,
        notes: parsed.data.notes ?? null,
        revokedAt: parsed.data.isActive ? null : new Date(),
      },
    });

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: parsed.data.isActive
          ? "website.designer.assigned"
          : "website.designer.revoked",
        entityType: "WebsiteDesignerAssignment",
        entityId: assignment.id,
        metadata: {
          websiteId: website.id,
          targetPlatformMembershipId: targetMembership.id,
        },
      },
    );

    return assignment;
  });
}

export async function createOrPublishPlatformWebsiteRelease(
  actor: VerifiedPlatformActor,
  websiteId: string,
  input: { publish?: boolean; releaseId?: string; label?: string },
) {
  if (!z.uuid().safeParse(websiteId).success) {
    throw new PlatformWebsiteError("Invalid website identifier.", 400, "INVALID_INPUT");
  }

  try {
    if (input.publish && input.releaseId) {
      await transaction(actor, async (tx) => {
        await requirePermission(tx, actor, "platform.websites.publish");
        await assertDesignerOrUnrestrictedAccess(tx, actor, websiteId);
      });
      const published = await publishApprovedWebsiteRelease(websiteId, input.releaseId);
      return { published: true, releaseId: published.releaseId };
    }

    return await createImmutableCandidateRelease(websiteId, { label: input.label });
  } catch (err) {
    if (err instanceof WebsitePublishingError) {
      throw new PlatformWebsiteError(err.message, err.status, err.code);
    }
    throw err;
  }
}
