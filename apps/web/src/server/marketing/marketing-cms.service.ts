import "server-only";
import { randomUUID } from "node:crypto";
import { getPrismaClient, type $Enums, type Prisma } from "@arclivo/database/client";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import {
  authorizePlatformPermissionInTransaction,
  type VerifiedPlatformActor,
} from "@arclivo/permissions/server";
import {
  marketingArticleUpsertSchema,
  sanitizeMarketingContent,
} from "./marketing-schemas";

export class MarketingCmsError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: "INVALID_INPUT" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT",
  ) {
    super(message);
    this.name = "MarketingCmsError";
  }
}

async function hasPermission(
  tx: Prisma.TransactionClient,
  actor: VerifiedPlatformActor,
  permission: string,
): Promise<boolean> {
  const decision = await authorizePlatformPermissionInTransaction(tx, { actor, permission });
  return decision.allowed && decision.scope === "PLATFORM";
}

function platformTx<T>(
  actor: VerifiedPlatformActor,
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  if (!actor.platformMembershipId) {
    throw new MarketingCmsError("Platform verification required.", 403, "FORBIDDEN");
  }
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId },
    operation,
  );
}

export type MarketingCmsArticleKind =
  | "RESOURCE"
  | "HELP"
  | "ANNOUNCEMENT"
  | "DOC"
  | "CHANGELOG"
  | "ACADEMY";

export async function listPublishedMarketingArticles(options: {
  articleKind: MarketingCmsArticleKind;
  categorySlug?: string;
  q?: string;
  limit?: number;
}) {
  try {
    return await getPrismaClient().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.public_marketing_resolution', 'enabled', true)`;
      const where: Prisma.MarketingArticleWhereInput = {
        articleKind: options.articleKind,
        status: "PUBLISHED",
      };
      if (options.categorySlug && options.categorySlug !== "all") {
        where.categorySlug = options.categorySlug;
      }
      if (options.q?.trim()) {
        const q = options.q.trim();
        where.OR = [
          { title: { contains: q, mode: "insensitive" } },
          { summary: { contains: q, mode: "insensitive" } },
          { bodyMarkdown: { contains: q, mode: "insensitive" } },
        ];
      }
      return tx.marketingArticle.findMany({
        where,
        orderBy: [{ featured: "desc" }, { publishedAt: "desc" }],
        take: Math.min(50, options.limit ?? 30),
        select: {
          id: true,
          slug: true,
          articleKind: true,
          categorySlug: true,
          title: true,
          subtitle: true,
          summary: true,
          authorByline: true,
          readingMinutes: true,
          relatedProductRoutes: true,
          featured: true,
          publishedAt: true,
          updatedAt: true,
        },
      });
    });
  } catch {
    return [];
  }
}

export async function getPublishedMarketingArticleBySlug(
  slug: string,
  articleKind: MarketingCmsArticleKind,
) {
  try {
    return await getPrismaClient().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.public_marketing_resolution', 'enabled', true)`;
      return tx.marketingArticle.findFirst({
        where: { slug, articleKind, status: "PUBLISHED" },
      });
    });
  } catch {
    return null;
  }
}

export async function listAdminMarketingArticles(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    const canView =
      (await hasPermission(tx, actor, "platform.marketing.content.create")) ||
      (await hasPermission(tx, actor, "platform.marketing.content.edit")) ||
      (await hasPermission(tx, actor, "platform.marketing.content.review")) ||
      (await hasPermission(tx, actor, "platform.marketing.content.publish"));
    if (!canView) {
      throw new MarketingCmsError("Marketing CMS read access is forbidden.", 403, "FORBIDDEN");
    }
    return tx.marketingArticle.findMany({
      orderBy: { updatedAt: "desc" },
      take: 100,
    });
  });
}

export async function saveMarketingArticleDraft(
  actor: VerifiedPlatformActor,
  rawInput: unknown,
) {
  const parsed = marketingArticleUpsertSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new MarketingCmsError(
      parsed.error.issues[0]?.message ?? "Invalid article fields.",
      400,
      "INVALID_INPUT",
    );
  }
  const input = parsed.data;
  const cleanBody = sanitizeMarketingContent(input.bodyMarkdown);

  return platformTx(actor, async (tx) => {
    const existing = await tx.marketingArticle.findUnique({
      where: { slug: input.slug },
      include: { revisions: { orderBy: { revisionNumber: "desc" }, take: 1 } },
    });

    if (!existing) {
      if (!(await hasPermission(tx, actor, "platform.marketing.content.create"))) {
        throw new MarketingCmsError("Article creation requires platform.marketing.content.create.", 403, "FORBIDDEN");
      }
      const id = randomUUID();
      const created = await tx.marketingArticle.create({
        data: {
          id,
          slug: input.slug,
          articleKind: input.articleKind,
          categorySlug: input.categorySlug,
          title: input.title,
          subtitle: input.subtitle ?? null,
          summary: input.summary,
          bodyMarkdown: cleanBody,
          authorByline: input.authorByline,
          readingMinutes: input.readingMinutes,
          relatedProductRoutes: input.relatedProductRoutes,
          featured: input.featured,
          status: "DRAFT",
          createdByUserId: actor.userId,
        },
      });
      await tx.marketingArticleRevision.create({
        data: {
          id: randomUUID(),
          articleId: created.id,
          revisionNumber: 1,
          title: created.title,
          bodyMarkdown: cleanBody,
          changeSummary: input.changeSummary ?? "Initial draft created.",
          editorUserId: actor.userId,
        },
      });
      await writePlatformAuditEvent(
        tx,
        { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
        {
          action: "marketing.article.created",
          entityType: "MarketingArticle",
          entityId: created.id,
          metadata: { slug: created.slug, kind: created.articleKind },
        },
      );
      return created;
    }

    if (!(await hasPermission(tx, actor, "platform.marketing.content.edit"))) {
      throw new MarketingCmsError("Article editing requires platform.marketing.content.edit.", 403, "FORBIDDEN");
    }
    const nextRevision = (existing.revisions[0]?.revisionNumber ?? 0) + 1;
    const updated = await tx.marketingArticle.update({
      where: { id: existing.id },
      data: {
        title: input.title,
        subtitle: input.subtitle ?? null,
        summary: input.summary,
        categorySlug: input.categorySlug,
        bodyMarkdown: cleanBody,
        readingMinutes: input.readingMinutes,
        relatedProductRoutes: input.relatedProductRoutes,
        featured: input.featured,
      },
    });
    await tx.marketingArticleRevision.create({
      data: {
        id: randomUUID(),
        articleId: existing.id,
        revisionNumber: nextRevision,
        title: input.title,
        bodyMarkdown: cleanBody,
        changeSummary: input.changeSummary ?? `Updated draft revision ${nextRevision}.`,
        editorUserId: actor.userId,
      },
    });
    return updated;
  });
}

export async function transitionMarketingArticleStatus(
  actor: VerifiedPlatformActor,
  articleId: string,
  targetStatus: $Enums.MarketingContentStatus,
) {
  return platformTx(actor, async (tx) => {
    const article = await tx.marketingArticle.findUnique({ where: { id: articleId } });
    if (!article) throw new MarketingCmsError("Article not found.", 404, "NOT_FOUND");

    if (targetStatus === "IN_REVIEW" && !(await hasPermission(tx, actor, "platform.marketing.content.edit"))) {
      throw new MarketingCmsError("Submitting drafts requires edit permission.", 403, "FORBIDDEN");
    }
    if (targetStatus === "APPROVED" && !(await hasPermission(tx, actor, "platform.marketing.content.review"))) {
      throw new MarketingCmsError("Approving drafts requires platform.marketing.content.review.", 403, "FORBIDDEN");
    }
    if (
      (targetStatus === "PUBLISHED" || targetStatus === "ARCHIVED") &&
      !(await hasPermission(tx, actor, "platform.marketing.content.publish"))
    ) {
      throw new MarketingCmsError("Publishing or unpublishing requires platform.marketing.content.publish.", 403, "FORBIDDEN");
    }

    // Require approval prior to publication
    if (targetStatus === "PUBLISHED" && article.status !== "APPROVED" && article.status !== "PUBLISHED") {
      throw new MarketingCmsError(
        "Articles must reach APPROVED state before public publication.",
        409,
        "CONFLICT",
      );
    }

    const updated = await tx.marketingArticle.update({
      where: { id: article.id },
      data: {
        status: targetStatus,
        reviewedByUserId: targetStatus === "APPROVED" ? actor.userId : article.reviewedByUserId,
        publishedAt: targetStatus === "PUBLISHED" ? new Date() : targetStatus === "ARCHIVED" || targetStatus === "DRAFT" ? null : article.publishedAt,
      },
    });

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: `marketing.article.${targetStatus.toLowerCase()}`,
        entityType: "MarketingArticle",
        entityId: article.id,
        metadata: { previousStatus: article.status, nextStatus: targetStatus },
      },
    );

    return updated;
  });
}

export async function transitionLegalDocumentVersion(
  actor: VerifiedPlatformActor,
  versionId: string,
  targetStatus: "APPROVED" | "PUBLISHED" | "ARCHIVED",
) {
  return platformTx(actor, async (tx) => {
    const version = await tx.legalDocumentVersion.findUnique({
      where: { id: versionId },
      include: { document: true },
    });
    if (!version) throw new MarketingCmsError("Legal document version not found.", 404, "NOT_FOUND");

    if (targetStatus === "APPROVED" && !(await hasPermission(tx, actor, "platform.marketing.legal.approve"))) {
      throw new MarketingCmsError("Legal approval requires platform.marketing.legal.approve.", 403, "FORBIDDEN");
    }
    if (
      (targetStatus === "PUBLISHED" || targetStatus === "ARCHIVED") &&
      !(await hasPermission(tx, actor, "platform.marketing.legal.publish"))
    ) {
      throw new MarketingCmsError("Legal publishing requires platform.marketing.legal.publish.", 403, "FORBIDDEN");
    }
    if (targetStatus === "PUBLISHED" && version.status !== "APPROVED") {
      throw new MarketingCmsError(
        "Unapproved legal versions cannot be published.",
        409,
        "CONFLICT",
      );
    }

    const updated = await tx.legalDocumentVersion.update({
      where: { id: version.id },
      data: {
        status: targetStatus,
        approvedByUserId: targetStatus === "APPROVED" ? actor.userId : version.approvedByUserId,
        publishedAt: targetStatus === "PUBLISHED" ? new Date() : version.publishedAt,
      },
    });

    if (targetStatus === "PUBLISHED") {
      await tx.legalDocument.update({
        where: { id: version.documentId },
        data: { currentApprovedVersionId: version.id },
      });
    }

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: `marketing.legal.${targetStatus.toLowerCase()}`,
        entityType: "LegalDocumentVersion",
        entityId: version.id,
        metadata: { documentType: version.document.documentType, versionLabel: version.versionLabel },
      },
    );

    return updated;
  });
}
