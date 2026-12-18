import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { writeAuditEvent } from "@arclivo/database/audit";
import { schoolSettingsSchema } from "@arclivo/database/settings";
import {
  authorizeSchoolPermissionInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import {
  applyVariationToTheme,
  auditWebsiteDocumentQuality,
  buildPublicWebsiteMediaUrl,
  buildTemplatePagesForWebsite,
  getWebsiteTemplate,
  normalizePageSlug,
  normalizeWebsiteTheme,
  websiteFontKeySchema,
  websiteTemplateKeySchema,
  type ReleaseSnapshot,
  type WebsiteNavigationItem,
  type WebsiteQualityReport,
  type WebsiteSectionConfig,
} from "@arclivo/website-builder";
import { validatePageSections } from "@arclivo/website-builder/server";
import type { SchoolWebsiteStatusCode } from "@/features/workspace/workspace-types";
import { assembleReleaseSnapshotFromDatabase } from "@/server/website-snapshot";
import {
  assertTemplateEntitled,
  assertWebsiteBuilderWriteEntitlement,
  getWebsiteEntitlementsInTransaction,
} from "@/server/school/website-entitlements";
import { SchoolWebsiteError } from "@/server/school/school-website.service";

export const STANDARD_WIZARD_PAGES = [
  { key: "home", label: "Home", slug: "", kind: "HOME" as const, pageType: "home" as const, required: true },
  { key: "about", label: "About", slug: "about", kind: "STANDARD" as const, pageType: "about" as const, required: false },
  { key: "principal-message", label: "Principal's Message", slug: "principal-message", kind: "STANDARD" as const, pageType: "principal-message" as const, required: false },
  { key: "academics", label: "Academics", slug: "academics", kind: "STANDARD" as const, pageType: "academics" as const, required: false },
  { key: "admissions", label: "Admissions", slug: "admissions", kind: "STANDARD" as const, pageType: "admissions" as const, required: false },
  { key: "faculty", label: "Faculty", slug: "faculty", kind: "STANDARD" as const, pageType: "teachers" as const, required: false },
  { key: "facilities", label: "Facilities", slug: "facilities", kind: "STANDARD" as const, pageType: "facilities" as const, required: false },
  { key: "gallery", label: "Gallery", slug: "gallery", kind: "STANDARD" as const, pageType: "gallery" as const, required: false },
  { key: "news", label: "News", slug: "news", kind: "STANDARD" as const, pageType: "notices" as const, required: false },
  { key: "events", label: "Events", slug: "events", kind: "STANDARD" as const, pageType: "events" as const, required: false },
  { key: "contact", label: "Contact", slug: "contact", kind: "STANDARD" as const, pageType: "contact" as const, required: false },
  { key: "downloads", label: "Downloads", slug: "downloads", kind: "STANDARD" as const, pageType: "downloads" as const, required: false },
  { key: "school-app", label: "School App", slug: "school-app", kind: "STANDARD" as const, pageType: "custom" as const, required: false },
] as const;

export type StandardWizardPageKey = (typeof STANDARD_WIZARD_PAGES)[number]["key"];

const wizardStateSchema = z
  .object({
    currentStep: z.number().int().min(1).max(7).optional(),
    schoolName: z.string().trim().max(200).optional(),
    tagline: z.string().trim().max(240).optional(),
    address: z.string().trim().max(400).optional(),
    phone: z.string().trim().max(40).optional(),
    email: z.string().trim().max(254).optional(),
    description: z.string().trim().max(2000).optional(),
    academicLevels: z.array(z.string().trim().max(60)).max(12).optional(),
    templateKey: z.string().trim().max(80).optional(),
    variationKey: z.string().trim().max(80).nullable().optional(),
    primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    headingFont: websiteFontKeySchema.optional(),
    bodyFont: websiteFontKeySchema.optional(),
    buttonStyle: z.enum(["solid", "outline", "soft"]).optional(),
    logoAssetId: z.uuid().nullable().optional(),
    faviconAssetId: z.uuid().nullable().optional(),
    selectedPageKeys: z.array(z.string().trim().max(40)).max(20).optional(),
    heroImageAssetId: z.uuid().nullable().optional(),
    principalName: z.string().trim().max(160).optional(),
    principalMessage: z.string().trim().max(2000).optional(),
    facilitiesSummary: z.string().trim().max(2000).optional(),
    facultySummary: z.string().trim().max(2000).optional(),
    admissionSummary: z.string().trim().max(2000).optional(),
    officeHours: z.string().trim().max(200).optional(),
    updatedAt: z.string().max(64).optional(),
  })
  .strict();

export type WebsiteWizardState = z.infer<typeof wizardStateSchema>;

const completeSetupSchema = z
  .object({
    schoolName: z.string().trim().min(2).max(200),
    tagline: z.string().trim().max(240).optional().default(""),
    address: z.string().trim().max(400).optional().default(""),
    phone: z.string().trim().max(40).optional().default(""),
    email: z.string().trim().max(254).optional().default(""),
    description: z.string().trim().max(2000).optional().default(""),
    academicLevels: z.array(z.string().trim().max(60)).max(12).optional().default([]),
    templateKey: websiteTemplateKeySchema,
    variationKey: z.string().trim().max(80).nullable().optional(),
    primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    headingFont: websiteFontKeySchema,
    bodyFont: websiteFontKeySchema,
    buttonStyle: z.enum(["solid", "outline", "soft"]),
    logoAssetId: z.uuid().nullable().optional(),
    faviconAssetId: z.uuid().nullable().optional(),
    selectedPageKeys: z.array(z.string().trim().max(40)).min(1).max(20),
    heroImageAssetId: z.uuid().nullable().optional(),
    principalName: z.string().trim().max(160).optional().default(""),
    principalMessage: z.string().trim().max(2000).optional().default(""),
    facilitiesSummary: z.string().trim().max(2000).optional().default(""),
    facultySummary: z.string().trim().max(2000).optional().default(""),
    admissionSummary: z.string().trim().max(2000).optional().default(""),
    officeHours: z.string().trim().max(200).optional().default(""),
    overwriteExistingPages: z.boolean().optional().default(true),
  })
  .strict();

function tenant(actor: VerifiedSchoolActor) {
  if (!actor.schoolId || !actor.membershipId) {
    throw new SchoolWebsiteError("A verified school context is required.", 403, "FORBIDDEN");
  }
  return { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId };
}

async function requirePermission(
  tx: Prisma.TransactionClient,
  actor: VerifiedSchoolActor,
  permission: string,
) {
  const decision = await authorizeSchoolPermissionInTransaction(tx, { actor, permission });
  if (!decision.allowed) {
    throw new SchoolWebsiteError("This website action is not authorized.", 403, "FORBIDDEN");
  }
}

function readWebsitePortalSettings(rawSettings: unknown): {
  mobileReviewedAt: string | null;
  wizardState: WebsiteWizardState | null;
} {
  if (!rawSettings || typeof rawSettings !== "object") {
    return { mobileReviewedAt: null, wizardState: null };
  }
  const wp = (rawSettings as { websitePortal?: Record<string, unknown> }).websitePortal;
  if (!wp || typeof wp !== "object") {
    return { mobileReviewedAt: null, wizardState: null };
  }
  const parsedWizard = wp.wizardState ? wizardStateSchema.safeParse(wp.wizardState) : null;
  return {
    mobileReviewedAt: typeof wp.mobileReviewedAt === "string" ? wp.mobileReviewedAt : null,
    wizardState: parsedWizard?.success ? parsedWizard.data : null,
  };
}

export interface SetupChecklistItem {
  id: string;
  label: string;
  description: string;
  completed: boolean;
  hrefSuffix: string;
  actionLabel: string;
}

export interface WebsiteOverviewV2Data {
  hasWebsite: boolean;
  websiteId: string | null;
  websiteName: string;
  schoolName: string;
  statusCode: SchoolWebsiteStatusCode;
  statusLabel: string;
  templateKey: string;
  templateName: string;
  templateVersion: number;
  activeDomain: string | null;
  pendingDomain: string | null;
  liveUrl: string | null;
  lastEditedAt: string | null;
  lastPublishedAt: string | null;
  totalPages: number;
  draftPages: number;
  publishedPages: number;
  mediaCount: number;
  approvedMediaCount: number;
  setupProgressPct: number;
  setupChecklist: SetupChecklistItem[];
  seoProgressPct: number;
  seoAuditScore: number | null;
  pagesWithSeoCount: number;
  qualityReport: WebsiteQualityReport | null;
  draftSnapshot: ReleaseSnapshot | null;
  latestDraftReleaseId: string | null;
  publishedReleaseId: string | null;
  hasSavedWizard: boolean;
  wizardStep: number | null;
  recentActivity: Array<{
    id: string;
    action: string;
    summary: string;
    createdAt: string;
  }>;
  entitlements: {
    planCode: string | null;
    usedPages: number;
    maxPages: number | null;
    readOnlyDueToBilling: boolean;
    canPublishWebsite: boolean;
    premiumTemplatesEnabled: boolean;
  };
  domains: Array<{
    id: string;
    hostname: string;
    normalizedHostname: string;
    isPrimary: boolean;
    routingStatus: string;
    verificationStatus: string;
    dnsStatus: string;
    certificateStatus: string;
  }>;
}

function humanizeAuditAction(action: string): string {
  const map: Record<string, string> = {
    "website.setup_wizard.completed": "Completed guided website setup wizard",
    "website.draft.saved": "Saved visual builder draft changes",
    "website.theme.changed": "Updated website theme & brand design",
    "website.header.changed": "Updated global header settings",
    "website.footer.changed": "Updated global footer settings",
    "website.navigation.changed": "Updated website navigation menu",
    "website.page.created": "Created a new website page",
    "website.page.updated": "Updated website page content or settings",
    "website.page.duplicated": "Duplicated a website page",
    "website.page.archived": "Archived a draft website page",
    "website.template.applied": "Applied a school website template",
    "website.media.uploaded": "Uploaded media asset to library",
    "website.media.approval_updated": "Updated media publication approval",
    "website.release.created": "Created immutable release snapshot",
    "website.release.published": "Published website release live",
    "website.release.rolled_back": "Restored a previous website version",
    "website.mobile_preview.reviewed": "Verified mobile responsive preview",
  };
  return map[action] ?? action.replace(/^website\./, "").replace(/[._]/g, " ");
}

export async function getSchoolWebsiteOverviewData(
  actor: VerifiedSchoolActor,
): Promise<WebsiteOverviewV2Data> {
  const context = tenant(actor);
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.view");

    // Run transaction reads sequentially so `@prisma/adapter-pg` shares the transaction socket safely.
    const school = await tx.school.findUnique({
      where: { id: context.schoolId },
      select: { id: true, name: true, slug: true },
    });
    const profile = await tx.schoolProfile.findUnique({
      where: { schoolId: context.schoolId },
      select: {
        legalName: true,
        email: true,
        phone: true,
        addressLine1: true,
        logoAssetId: true,
        faviconAssetId: true,
      },
    });
    const schoolSettings = await tx.schoolSettings.findUnique({
      where: { schoolId: context.schoolId },
      select: { settings: true },
    });
    const website = await tx.website.findUnique({
      where: { schoolId: context.schoolId },
      include: {
        theme: true,
        settings: true,
        pages: {
          where: { status: { not: "ARCHIVED" } },
          orderBy: [{ sortOrder: "asc" }, { kind: "asc" }, { slug: "asc" }],
        },
        navigation: { orderBy: { menuKey: "asc" } },
        releases: { orderBy: { createdAt: "desc" }, take: 10 },
      },
    });
    const entitlements = await getWebsiteEntitlementsInTransaction(tx, context.schoolId);
    const domains = await tx.domain.findMany({
      where: { schoolId: context.schoolId, archivedAt: null },
      select: {
        id: true,
        hostname: true,
        normalizedHostname: true,
        isPrimary: true,
        routingStatus: true,
        verificationStatus: true,
        dnsStatus: true,
        certificateStatus: true,
      },
      orderBy: [{ isPrimary: "desc" }, { hostname: "asc" }],
    });
    const mediaRefs = await tx.websiteMediaReference.findMany({
      where: { schoolId: context.schoolId },
      select: { id: true, approvedForPublic: true },
    });
    const seoSettings = await tx.websiteSeoSettings.findUnique({
      where: { schoolId: context.schoolId },
      select: {
        displayTitle: true,
        defaultDescription: true,
        allowSearchIndexing: true,
      },
    });
    const latestSeoAudit = await tx.websiteSeoAudit.findFirst({
      where: { schoolId: context.schoolId },
      orderBy: { createdAt: "desc" },
      select: { score: true },
    });
    const previewTokenCount = await tx.websitePreviewToken.count({
      where: { schoolId: context.schoolId },
    });
    const assembledPreview = await assembleReleaseSnapshotFromDatabase(tx, {
      schoolId: context.schoolId,
      includeDraftPages: true,
    });
    const pubEvents = await tx.websitePublicationEvent.findMany({
      where: { schoolId: context.schoolId },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { id: true, eventType: true, createdAt: true },
    });
    const pageRevs = await tx.websiteRevision.findMany({
      where: { schoolId: context.schoolId },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        revision: true,
        createdAt: true,
        page: { select: { title: true } },
      },
    });
    const recentAudits = [
      ...pubEvents.map((e) => ({
        id: e.id,
        action: `website.release.${e.eventType.toLowerCase()}`,
        createdAt: e.createdAt,
      })),
      ...pageRevs.map((r) => ({
        id: r.id,
        action: `website.page.updated (${r.page.title} rev ${r.revision})`,
        createdAt: r.createdAt,
      })),
    ]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 10);
    const publicProfileRow = await tx.publicSchoolProfile.findFirst({
      where: { schoolId: context.schoolId, archivedAt: null },
      select: { publicEmail: true, publicPhone: true },
    });
    const publicProfiles = publicProfileRow
      ? [{ public_email: publicProfileRow.publicEmail, public_phone: publicProfileRow.publicPhone }]
      : [];

    const portalPrefs = readWebsitePortalSettings(schoolSettings?.settings);
    const pages = website?.pages ?? [];
    const totalPages = pages.length;
    const hasWebsite = Boolean(
      website && (totalPages > 0 || website.releases.length > 0 || website.publishedReleaseId),
    );

    const publishedRelease = website?.publishedReleaseId
      ? website.releases.find((r) => r.id === website.publishedReleaseId) ?? null
      : null;
    const publishedSnap = publishedRelease?.snapshot as { pages?: Array<{ id?: string; slug?: string }> } | undefined;
    const publishedPageSlugs = new Set(
      (publishedSnap?.pages ?? []).map((p) => normalizePageSlug(p.slug ?? "").slug),
    );
    const publishedPages =
      website?.publicationStatus === "PUBLISHED" && publishedPageSlugs.size > 0
        ? pages.filter((p) => publishedPageSlugs.has(normalizePageSlug(p.slug).slug)).length
        : pages.filter((p) => p.status === "PUBLISHED").length;
    const draftPages = Math.max(0, totalPages - publishedPages);

    const activeDomainObj =
      domains.find((d) => d.isPrimary && d.routingStatus === "ACTIVE") ??
      domains.find((d) => d.routingStatus === "ACTIVE") ??
      null;
    const primaryDomainObj = domains.find((d) => d.isPrimary) ?? domains[0] ?? null;

    const isPublished =
      website?.publicationStatus === "PUBLISHED" && Boolean(website?.publishedReleaseId);
    const compareAnchor = publishedRelease?.publishedAt ?? website?.publishedAt ?? publishedRelease?.createdAt;
    const hasUnpublishedChanges = Boolean(
      isPublished &&
        compareAnchor &&
        website &&
        (website.updatedAt.getTime() > compareAnchor.getTime() + 2000 ||
          pages.some((p) => p.updatedAt.getTime() > compareAnchor.getTime() + 2000)),
    );

    let statusCode: SchoolWebsiteStatusCode = "NOT_CREATED";
    let statusLabel = "Not created";
    if (!hasWebsite) {
      statusCode = "NOT_CREATED";
      statusLabel = "Not created";
    } else if (isPublished && !activeDomainObj) {
      statusCode = "DOMAIN_PENDING";
      statusLabel = "Domain configuration pending";
    } else if (isPublished && hasUnpublishedChanges) {
      statusCode = "UNPUBLISHED_CHANGES";
      statusLabel = "Unpublished changes";
    } else if (isPublished) {
      statusCode = "PUBLISHED";
      statusLabel = "Published";
    } else {
      statusCode = "DRAFT";
      statusLabel = "Draft";
    }

    const liveUrl =
      isPublished && activeDomainObj
        ? process.env.NODE_ENV === "development"
          ? `http://${activeDomainObj.normalizedHostname}:3000`
          : `https://${activeDomainObj.normalizedHostname}`
        : null;

    const headerCfg =
      website?.settings?.headerConfig && typeof website.settings.headerConfig === "object"
        ? (website.settings.headerConfig as Record<string, unknown>)
        : {};
    const footerCfg =
      website?.settings?.footerConfig && typeof website.settings.footerConfig === "object"
        ? (website.settings.footerConfig as Record<string, unknown>)
        : {};

    const homePage = pages.find((p) => p.kind === "HOME" || normalizePageSlug(p.slug).slug === "");
    const homeSections = Array.isArray((homePage?.content as { sections?: unknown[] } | undefined)?.sections)
      ? ((homePage?.content as { sections?: unknown[] }).sections ?? [])
      : [];
    const mainNavRecord = website?.navigation.find((n) => n.menuKey === "main");
    const mainNavItems = Array.isArray(mainNavRecord?.items) ? mainNavRecord.items : [];

    const hasLogo = Boolean(profile?.logoAssetId || headerCfg.logoAssetId);
    const hasTemplate = Boolean(website?.templateKey && totalPages > 0);
    const hasHomepage = Boolean(homePage && homeSections.length >= 2);
    const hasContactInfo = Boolean(
      profile?.email ||
        profile?.phone ||
        footerCfg.email ||
        footerCfg.phone ||
        publicProfiles[0]?.public_email ||
        publicProfiles[0]?.public_phone,
    );
    const hasNav = mainNavItems.length >= 2;
    const hasMobileReview = Boolean(portalPrefs.mobileReviewedAt || previewTokenCount > 0 || isPublished);
    const pagesWithSeoCount = pages.filter(
      (p) => Boolean(p.seoTitle?.trim() && p.seoDescription?.trim()),
    ).length;
    const hasSeoConfigured = Boolean(
      (seoSettings?.displayTitle && seoSettings?.defaultDescription) ||
        (totalPages > 0 && pagesWithSeoCount >= Math.min(2, totalPages)),
    );
    const hasConnectedDomain = Boolean(
      domains.some((d) => d.routingStatus === "ACTIVE" || d.verificationStatus === "VERIFIED"),
    );

    const setupChecklist: SetupChecklistItem[] = [
      {
        id: "logo",
        label: "Upload school logo",
        description: "Add your official school crest or emblem in Media or Branding.",
        completed: hasLogo,
        hrefSuffix: "/media",
        actionLabel: "Upload logo",
      },
      {
        id: "template",
        label: "Select website template",
        description: "Choose a school-ready layout preset and color palette.",
        completed: hasTemplate,
        hrefSuffix: "/templates",
        actionLabel: "Choose template",
      },
      {
        id: "homepage",
        label: "Complete homepage sections",
        description: "Ensure your Home page has hero and school overview sections.",
        completed: hasHomepage,
        hrefSuffix: "/builder",
        actionLabel: "Edit homepage",
      },
      {
        id: "contact",
        label: "Add contact information",
        description: "Provide public school phone, email, and campus address.",
        completed: hasContactInfo,
        hrefSuffix: "/cms/school-info",
        actionLabel: "Edit contact info",
      },
      {
        id: "navigation",
        label: "Configure navigation",
        description: "Organize top menu links and admissions CTA in Header & Nav.",
        completed: hasNav,
        hrefSuffix: "/navigation",
        actionLabel: "Configure menu",
      },
      {
        id: "mobile",
        label: "Review mobile layout",
        description: "Inspect tablet and 320px–390px mobile viewports before publishing.",
        completed: hasMobileReview,
        hrefSuffix: "/preview",
        actionLabel: "Preview mobile",
      },
      {
        id: "seo",
        label: "Configure SEO metadata",
        description: "Set site title, description, and per-page SEO tags.",
        completed: hasSeoConfigured,
        hrefSuffix: "/seo",
        actionLabel: "Configure SEO",
      },
      {
        id: "domain",
        label: "Connect & verify domain",
        description: "Verify DNS ownership for your custom school domain or subdomain.",
        completed: hasConnectedDomain,
        hrefSuffix: "__DOMAINS__",
        actionLabel: "Manage domains",
      },
      {
        id: "publish",
        label: "Publish website",
        description: "Run quality checks and publish an approved release snapshot.",
        completed: isPublished,
        hrefSuffix: "/publishing",
        actionLabel: "Publish website",
      },
    ];

    const completedChecklistCount = setupChecklist.filter((c) => c.completed).length;
    const setupProgressPct = Math.round((completedChecklistCount / setupChecklist.length) * 100);

    const seoChecksTotal = Math.max(1, totalPages + 2);
    const seoChecksDone =
      pagesWithSeoCount +
      (seoSettings?.displayTitle ? 1 : 0) +
      (seoSettings?.defaultDescription ? 1 : 0);
    const seoProgressPct = Math.min(100, Math.round((seoChecksDone / seoChecksTotal) * 100));

    const qualityReport = assembledPreview?.snapshot
      ? auditWebsiteDocumentQuality({
          snapshot: assembledPreview.snapshot,
          canonicalHostname: activeDomainObj?.normalizedHostname ?? primaryDomainObj?.normalizedHostname ?? null,
          websitePublished: isPublished,
          allowSearchIndexing: seoSettings?.allowSearchIndexing ?? true,
        })
      : null;

    const latestPageUpdate = pages.reduce<Date | null>((acc, p) => {
      if (!acc || p.updatedAt > acc) return p.updatedAt;
      return acc;
    }, website?.updatedAt ?? null);

    const tplDef = getWebsiteTemplate(website?.templateKey ?? "modern-premium");
    const latestDraft = website?.releases.find((r) => r.status === "DRAFT") ?? null;

    return {
      hasWebsite,
      websiteId: website?.id ?? null,
      websiteName: website?.name ?? school?.name ?? "School website",
      schoolName: profile?.legalName || school?.name || "School",
      statusCode,
      statusLabel,
      templateKey: website?.templateKey ?? "modern-premium",
      templateName: tplDef?.name ?? website?.templateKey ?? "Modern Premium",
      templateVersion: website?.templateVersion ?? 1,
      activeDomain: activeDomainObj?.normalizedHostname ?? null,
      pendingDomain: !activeDomainObj ? (primaryDomainObj?.normalizedHostname ?? null) : null,
      liveUrl,
      lastEditedAt: latestPageUpdate ? latestPageUpdate.toISOString() : null,
      lastPublishedAt: website?.publishedAt ? website.publishedAt.toISOString() : null,
      totalPages,
      draftPages,
      publishedPages,
      mediaCount: mediaRefs.length,
      approvedMediaCount: mediaRefs.filter((m) => m.approvedForPublic).length,
      setupProgressPct,
      setupChecklist,
      seoProgressPct,
      seoAuditScore: latestSeoAudit?.score ?? qualityReport?.seoReport.score ?? null,
      pagesWithSeoCount,
      qualityReport,
      draftSnapshot: assembledPreview?.snapshot ?? null,
      latestDraftReleaseId: latestDraft?.id ?? website?.currentDraftReleaseId ?? null,
      publishedReleaseId: website?.publishedReleaseId ?? null,
      hasSavedWizard: Boolean(portalPrefs.wizardState),
      wizardStep: portalPrefs.wizardState?.currentStep ?? null,
      recentActivity: recentAudits.map((a) => ({
        id: a.id,
        action: a.action,
        summary: humanizeAuditAction(a.action),
        createdAt: a.createdAt.toISOString(),
      })),
      entitlements: {
        planCode: entitlements.planCode,
        usedPages: entitlements.usedPages,
        maxPages: entitlements.maxPages,
        readOnlyDueToBilling: entitlements.readOnlyDueToBilling,
        canPublishWebsite: entitlements.canPublishWebsite,
        premiumTemplatesEnabled: entitlements.premiumTemplatesEnabled,
      },
      domains,
    };
  });
}

export async function getSchoolWebsiteSetupContext(actor: VerifiedSchoolActor) {
  const context = tenant(actor);
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.view");

    const school = await tx.school.findUnique({
      where: { id: context.schoolId },
      select: { id: true, name: true, slug: true },
    });
    const profile = await tx.schoolProfile.findUnique({
      where: { schoolId: context.schoolId },
    });
    const branch = await tx.branch.findFirst({
      where: { schoolId: context.schoolId, isActive: true },
      orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
    });
    const settings = await tx.schoolSettings.findUnique({
      where: { schoolId: context.schoolId },
      select: { settings: true },
    });
    const website = await tx.website.findUnique({
      where: { schoolId: context.schoolId },
      select: {
        id: true,
        name: true,
        templateKey: true,
        publicationStatus: true,
        _count: { select: { pages: true } },
      },
    });
    const entitlements = await getWebsiteEntitlementsInTransaction(tx, context.schoolId);
    const mediaRefs = await tx.websiteMediaReference.findMany({
      where: { schoolId: context.schoolId },
      orderBy: { createdAt: "desc" },
      include: {
        fileAsset: {
          select: {
            id: true,
            originalFilename: true,
            mimeType: true,
            category: true,
            lifecycleStatus: true,
          },
        },
      },
      take: 60,
    });
    const pubProfileRow = await tx.publicSchoolProfile.findFirst({
      where: { schoolId: context.schoolId, archivedAt: null },
      select: {
        introduction: true,
        motto: true,
        educationBoard: true,
        publicEmail: true,
        publicPhone: true,
        publicAddress: true,
        officeHours: true,
      },
    });
    const publicProfiles = pubProfileRow
      ? [
          {
            introduction: pubProfileRow.introduction,
            motto: pubProfileRow.motto,
            education_board: pubProfileRow.educationBoard,
            public_email: pubProfileRow.publicEmail,
            public_phone: pubProfileRow.publicPhone,
            public_address: pubProfileRow.publicAddress,
            office_hours: pubProfileRow.officeHours,
          },
        ]
      : [];

    const portalPrefs = readWebsitePortalSettings(settings?.settings);
    const pubProfile = publicProfiles[0];
    const addressParts = [
      profile?.addressLine1 ?? branch?.addressLine1,
      profile?.city ?? branch?.city,
      profile?.stateProvince ?? branch?.stateProvince,
      profile?.postalCode ?? branch?.postalCode,
    ].filter(Boolean);

    return {
      hasExistingWebsite: Boolean(website && website._count.pages > 0),
      existingWebsiteName: website?.name ?? null,
      existingTemplateKey: website?.templateKey ?? null,
      entitlements: {
        maxPages: entitlements.maxPages,
        premiumTemplatesEnabled: entitlements.premiumTemplatesEnabled,
        readOnlyDueToBilling: entitlements.readOnlyDueToBilling,
      },
      prefill: {
        schoolName: profile?.legalName || school?.name || "",
        tagline: pubProfile?.motto || profile?.educationBoard || "Learn Today. Lead Tomorrow.",
        address: pubProfile?.public_address || addressParts.join(", "),
        phone: pubProfile?.public_phone || profile?.phone || branch?.phone || "",
        email: pubProfile?.public_email || profile?.email || branch?.email || "",
        description:
          pubProfile?.introduction ||
          `${school?.name ?? "Our school"} is dedicated to academic excellence, student well-being, and holistic character growth.`,
        officeHours: pubProfile?.office_hours || "Mon – Fri, 8:30 AM – 4:00 PM",
        logoAssetId: profile?.logoAssetId ?? null,
        faviconAssetId: profile?.faviconAssetId ?? null,
      },
      mediaOptions: mediaRefs
        .filter((r) => r.fileAsset.lifecycleStatus === "ACTIVE")
        .map((r) => ({
          assetId: r.fileAssetId,
          filename: r.fileAsset.originalFilename,
          category: String(r.fileAsset.category),
          approvedForPublic: r.approvedForPublic,
          url: buildPublicWebsiteMediaUrl(context.schoolId, r.fileAssetId, "medium"),
        })),
      savedWizardState: portalPrefs.wizardState,
    };
  });
}

export async function saveSchoolWebsiteSetupProgress(
  actor: VerifiedSchoolActor,
  rawInput: unknown,
) {
  const context = tenant(actor);
  const parsed = wizardStateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SchoolWebsiteError("The setup draft payload is invalid.", 400, "INVALID_INPUT");
  }

  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.edit_content");

    const existing = await tx.schoolSettings.findUnique({
      where: { schoolId: context.schoolId },
      select: { settings: true },
    });
    const currentObj =
      existing?.settings && typeof existing.settings === "object"
        ? (existing.settings as Record<string, unknown>)
        : {};
    const prevPortal =
      currentObj.websitePortal && typeof currentObj.websitePortal === "object"
        ? (currentObj.websitePortal as Record<string, unknown>)
        : {};

    const nextSettings = schoolSettingsSchema.parse({
      ...currentObj,
      websitePortal: {
        ...prevPortal,
        wizardState: {
          ...parsed.data,
          updatedAt: new Date().toISOString(),
        },
      },
    });

    await tx.schoolSettings.upsert({
      where: { schoolId: context.schoolId },
      create: {
        id: randomUUID(),
        schoolId: context.schoolId,
        settings: nextSettings as Prisma.InputJsonValue,
      },
      update: {
        settings: nextSettings as Prisma.InputJsonValue,
      },
    });

    return { saved: true, updatedAt: new Date().toISOString() };
  });
}

export async function markSchoolWebsiteMobileReviewed(actor: VerifiedSchoolActor) {
  const context = tenant(actor);
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.preview");
    const existing = await tx.schoolSettings.findUnique({
      where: { schoolId: context.schoolId },
      select: { settings: true },
    });
    const currentObj =
      existing?.settings && typeof existing.settings === "object"
        ? (existing.settings as Record<string, unknown>)
        : {};
    const prevPortal =
      currentObj.websitePortal && typeof currentObj.websitePortal === "object"
        ? (currentObj.websitePortal as Record<string, unknown>)
        : {};
    const reviewedAt = new Date().toISOString();
    const nextSettings = schoolSettingsSchema.parse({
      ...currentObj,
      websitePortal: {
        ...prevPortal,
        mobileReviewedAt: reviewedAt,
      },
    });
    await tx.schoolSettings.upsert({
      where: { schoolId: context.schoolId },
      create: {
        id: randomUUID(),
        schoolId: context.schoolId,
        settings: nextSettings as Prisma.InputJsonValue,
      },
      update: {
        settings: nextSettings as Prisma.InputJsonValue,
      },
    });
    await writeAuditEvent(tx, context, {
      action: "website.mobile_preview.reviewed",
      entityType: "SchoolSettings",
      entityId: context.schoolId,
      metadata: { reviewedAt },
    });
    return { reviewedAt };
  });
}

function buildFallbackStandardPageSections(
  pageDef: (typeof STANDARD_WIZARD_PAGES)[number],
  input: z.infer<typeof completeSetupSchema>,
): WebsiteSectionConfig[] {
  const makeSection = (
    order: number,
    component: string,
    props: Record<string, unknown>,
    style?: WebsiteSectionConfig["style"],
  ): WebsiteSectionConfig => ({
    id: randomUUID(),
    component,
    componentId: component,
    version: 1,
    enabled: true,
    order,
    props,
    config: props,
    ...(style ? { style } : {}),
  });

  switch (pageDef.key) {
    case "principal-message":
      return [
        makeSection(0, "principal-message", {
          eyebrow: "School Leadership",
          heading: "Message from the Principal",
          principalName: input.principalName || "Principal",
          designation: `Principal, ${input.schoolName}`,
          quote:
            input.tagline ||
            "Every child deserves a caring, structured, and inspiring learning environment.",
          message:
            input.principalMessage ||
            `Welcome to ${input.schoolName}. We partner closely with families to nurture curiosity, academic excellence, and character.`,
        }),
      ];
    case "faculty":
      return [
        makeSection(0, "teacher-highlights", {
          heading: "Our Faculty & Mentors",
          description:
            input.facultySummary ||
            `Dedicated educators at ${input.schoolName} guiding students across primary, middle, and senior grades.`,
          columns: 3,
          items: [
            { title: "Academic Head", badge: "Curriculum", description: "Leads instructional planning and classroom quality." },
            { title: "STEM Faculty", badge: "Sciences & Math", description: "Hands-on laboratory inquiry and analytical reasoning." },
            { title: "Languages & Humanities", badge: "Communication", description: "Critical reading, writing, and global perspectives." },
          ],
        }),
      ];
    case "news":
      return [
        makeSection(0, "announcements", {
          heading: "School News & Official Notices",
          description: `Latest circulars, announcements, and campus updates from ${input.schoolName}.`,
          items: [
            {
              title: "Academic Session Schedule Published",
              dateLabel: "Current Session",
              category: "Academic",
              summary: "Review term dates, orientation details, and campus office timings.",
            },
          ],
        }),
      ];
    case "events":
      return [
        makeSection(0, "events-list", {
          heading: "Upcoming School Events",
          description: "Join our academic showcases, parent orientations, and campus celebrations.",
          items: [
            {
              title: "Campus Open House & Admissions Tour",
              dateLabel: "Upcoming",
              category: "Admissions",
              summary: "Meet faculty mentors and explore classrooms, library, and labs.",
              location: "Main Campus",
            },
          ],
        }),
      ];
    case "downloads":
      return [
        makeSection(0, "additional.download-center", {
          heading: "Official Downloads & Brochures",
          description: "Access school prospectus documents, academic calendars, and published circulars.",
          items: [
            {
              title: `${input.schoolName} Prospectus`,
              category: "Admissions",
              fileMeta: "Information Guide",
            },
            {
              title: "Academic Session Calendar",
              category: "Calendar",
              fileMeta: "Term Schedule",
            },
          ],
        }),
      ];
    case "school-app":
      return [
        makeSection(0, "school-app-download", {
          heading: `Download the ${input.schoolName} App`,
          description:
            "Stay connected with attendance updates, circulars, fee receipts, and academic schedules on Android and iPhone.",
          showApplicationLogo: true,
          showQrCode: true,
          showInstructions: true,
          showAndroid: true,
          showIphone: true,
        }),
      ];
    default:
      return [
        makeSection(0, "rich-text", {
          heading: pageDef.label,
          body: `${input.schoolName} — ${pageDef.label} page.`,
        }),
      ];
  }
}

export async function completeSchoolWebsiteSetup(
  actor: VerifiedSchoolActor,
  rawInput: unknown,
) {
  const context = tenant(actor);
  const parsed = completeSetupSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SchoolWebsiteError("Please review the required setup wizard fields.", 400, "INVALID_INPUT");
  }
  const input = parsed.data;
  const template = getWebsiteTemplate(input.templateKey);
  if (!template) {
    throw new SchoolWebsiteError("Selected template could not be found.", 404, "NOT_FOUND");
  }

  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.apply_template");
    await requirePermission(tx, actor, "school.website.edit_content");

    const entitlements = await assertWebsiteBuilderWriteEntitlement(tx, context.schoolId);
    assertTemplateEntitled(entitlements, template.key);

    if (
      entitlements.maxPages !== null &&
      input.selectedPageKeys.length > entitlements.maxPages
    ) {
      throw new SchoolWebsiteError(
        `Your subscription plan allows up to ${entitlements.maxPages} pages. Please select fewer pages or upgrade.`,
        409,
        "LIMIT_REACHED",
      );
    }

    // Validate optional brand/hero media ownership if provided
    const candidateAssetIds = [
      input.logoAssetId,
      input.faviconAssetId,
      input.heroImageAssetId,
    ].filter((id): id is string => Boolean(id));
    if (candidateAssetIds.length > 0) {
      const validAssets = await tx.fileAsset.findMany({
        where: {
          id: { in: candidateAssetIds },
          schoolId: context.schoolId,
          visibility: "PUBLIC",
          lifecycleStatus: "ACTIVE",
        },
        select: { id: true },
      });
      const validSet = new Set(validAssets.map((a) => a.id));
      for (const id of candidateAssetIds) {
        if (!validSet.has(id)) {
          throw new SchoolWebsiteError("Selected media asset is not an active public asset for this school.", 409, "INVALID_MEDIA");
        }
      }
      // Ensure hero/media assets referenced are approved when consent is NOT_REQUIRED/VERIFIED
      await tx.websiteMediaReference.updateMany({
        where: {
          schoolId: context.schoolId,
          fileAssetId: { in: candidateAssetIds },
          consentStatus: { in: ["NOT_REQUIRED", "VERIFIED"] },
        },
        data: {
          approvedForPublic: true,
          approvedBy: context.actorId,
          approvedAt: new Date(),
        },
      });
    }

    // Update school profile fields cleanly without clearing unspecified attributes
    await tx.schoolProfile.upsert({
      where: { schoolId: context.schoolId },
      create: {
        id: randomUUID(),
        schoolId: context.schoolId,
        legalName: input.schoolName,
        email: input.email || null,
        phone: input.phone || null,
        addressLine1: input.address || null,
        educationBoard: input.academicLevels.length > 0 ? input.academicLevels.join(", ") : null,
        logoAssetId: input.logoAssetId ?? null,
        faviconAssetId: input.faviconAssetId ?? null,
      },
      update: {
        legalName: input.schoolName,
        ...(input.email ? { email: input.email } : {}),
        ...(input.phone ? { phone: input.phone } : {}),
        ...(input.address ? { addressLine1: input.address } : {}),
        ...(input.academicLevels.length > 0
          ? { educationBoard: input.academicLevels.join(", ") }
          : {}),
        ...(input.logoAssetId !== undefined ? { logoAssetId: input.logoAssetId } : {}),
        ...(input.faviconAssetId !== undefined ? { faviconAssetId: input.faviconAssetId } : {}),
      },
    });

    // Ensure Website record exists (always kept in DRAFT until explicit publish!)
    const existingWebsite = await tx.website.findUnique({
      where: { schoolId: context.schoolId },
    });
    const website = existingWebsite
      ? await tx.website.update({
          where: { id: existingWebsite.id },
          data: {
            name: input.schoolName,
            templateKey: template.key,
            templateVersion: template.version,
            draftVersion: { increment: 1 },
          },
        })
      : await tx.website.create({
          data: {
            id: randomUUID(),
            schoolId: context.schoolId,
            name: input.schoolName,
            templateKey: template.key,
            templateVersion: template.version,
            publicationStatus: "UNPUBLISHED",
            draftVersion: 1,
          },
        });

    const selectedVariation = input.variationKey
      ? template.variations?.find((v) => v.key === input.variationKey)
      : undefined;
    const baseTheme = selectedVariation
      ? applyVariationToTheme(template.theme, selectedVariation)
      : template.theme;
    const normalizedTheme = normalizeWebsiteTheme({
      ...baseTheme,
      colors: {
        ...baseTheme.colors,
        primary: input.primaryColor,
        secondary: input.secondaryColor,
        accent: input.accentColor,
      },
      typography: {
        ...(baseTheme.typography ?? baseTheme.fonts ?? {}),
        headingFont: input.headingFont,
        bodyFont: input.bodyFont,
      },
      appearance: {
        ...baseTheme.appearance,
        buttonStyle: input.buttonStyle,
      },
    });

    await tx.websiteTheme.upsert({
      where: { schoolId: context.schoolId },
      create: {
        id: randomUUID(),
        schoolId: context.schoolId,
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
      where: { schoolId: context.schoolId },
      create: {
        id: randomUUID(),
        schoolId: context.schoolId,
        templateKey: template.key,
        templateVersion: template.version,
        headerConfig: {
          ...template.headerConfig,
          variant: template.headerVariant,
          ...(input.logoAssetId ? { logoAssetId: input.logoAssetId } : {}),
          ...(input.tagline ? { announcement: input.tagline } : {}),
        } as unknown as Prisma.InputJsonValue,
        footerConfig: {
          ...template.footerConfig,
          variant: template.footerVariant,
          description: input.tagline || input.description.slice(0, 200) || template.footerConfig.description,
          email: input.email || undefined,
          phone: input.phone || undefined,
          address: input.address || undefined,
          officeHours: input.officeHours || undefined,
          copyrightText: `© ${new Date().getFullYear()} ${input.schoolName}`,
        } as unknown as Prisma.InputJsonValue,
      },
      update: {
        templateKey: template.key,
        templateVersion: template.version,
        headerConfig: {
          ...template.headerConfig,
          variant: template.headerVariant,
          ...(input.logoAssetId ? { logoAssetId: input.logoAssetId } : {}),
          ...(input.tagline ? { announcement: input.tagline } : {}),
        } as unknown as Prisma.InputJsonValue,
        footerConfig: {
          ...template.footerConfig,
          variant: template.footerVariant,
          description: input.tagline || input.description.slice(0, 200) || template.footerConfig.description,
          email: input.email || undefined,
          phone: input.phone || undefined,
          address: input.address || undefined,
          officeHours: input.officeHours || undefined,
          copyrightText: `© ${new Date().getFullYear()} ${input.schoolName}`,
        } as unknown as Prisma.InputJsonValue,
      },
    });

    const templateBlueprints = buildTemplatePagesForWebsite(template.key, input.schoolName);
    const uniqueSelectedKeys = Array.from(new Set(["home", ...input.selectedPageKeys]));
    const selectedDefs = STANDARD_WIZARD_PAGES.filter((def) => uniqueSelectedKeys.includes(def.key));

    let createdCount = 0;
    let updatedCount = 0;
    const navItems: WebsiteNavigationItem[] = [];

    for (let i = 0; i < selectedDefs.length; i += 1) {
      const def = selectedDefs[i]!;
      const matchingBp = templateBlueprints.find(
        (bp) => normalizePageSlug(bp.slug).slug === def.slug,
      );

      let rawSections: WebsiteSectionConfig[] = matchingBp
        ? matchingBp.sections.map((s) => ({ ...s, id: randomUUID() }))
        : buildFallbackStandardPageSections(def, input);

      // Enrich sections with guided Step 5 school content where applicable
      rawSections = rawSections.map((sec) => {
        const comp = sec.component ?? sec.componentId ?? "";
        const props = { ...((sec.props ?? sec.config ?? {}) as Record<string, unknown>) };

        if (def.key === "home" && comp.startsWith("hero.")) {
          if (input.schoolName && typeof props.heading === "string") {
            props.eyebrow = input.schoolName;
          }
          if (input.tagline) {
            props.description = input.tagline;
          }
          if (input.heroImageAssetId) {
            props.imageAssetId = input.heroImageAssetId;
          }
        }
        if ((comp === "about" || comp.startsWith("about.")) && input.description) {
          props.body = input.description;
        }
        if (comp === "principal-message" && (input.principalName || input.principalMessage)) {
          if (input.principalName) props.principalName = input.principalName;
          if (input.principalMessage) props.message = input.principalMessage;
        }
        if (comp.startsWith("facilities") && input.facilitiesSummary) {
          props.description = input.facilitiesSummary;
        }
        if ((comp === "teacher-highlights" || comp === "additional.management-profiles") && input.facultySummary) {
          props.description = input.facultySummary;
        }
        if (comp.startsWith("admissions") && input.admissionSummary) {
          props.description = input.admissionSummary;
        }

        return { ...sec, props, config: props };
      });

      const validation = validatePageSections(rawSections);
      const finalSections = validation.valid ? validation.normalizedSections : rawSections;
      const contentPayload = { version: 1 as const, sections: finalSections };
      const dbSlug = def.slug === "" ? "/" : def.slug;

      const existingPage = await tx.websitePage.findFirst({
        where: {
          schoolId: context.schoolId,
          slug: { in: def.slug === "" ? ["", "/"] : [def.slug, `/${def.slug}`] },
        },
      });

      if (existingPage) {
        if (input.overwriteExistingPages) {
          await tx.websitePage.update({
            where: { id: existingPage.id },
            data: {
              title: def.key === "home" ? input.schoolName : def.label,
              pageType: def.pageType,
              layout: matchingBp?.layout ?? existingPage.layout,
              sortOrder: i,
              status: "DRAFT",
              archivedAt: null,
              draftVersion: { increment: 1 },
              content: contentPayload as unknown as Prisma.InputJsonValue,
              seoTitle: `${def.key === "home" ? "Home" : def.label} — ${input.schoolName}`,
              seoDescription: matchingBp?.seoDescription ?? `${def.label} page for ${input.schoolName}.`,
            },
          });
          updatedCount += 1;
        }
      } else {
        const pageId = randomUUID();
        await tx.websitePage.create({
          data: {
            id: pageId,
            schoolId: context.schoolId,
            websiteId: website.id,
            slug: dbSlug,
            title: def.key === "home" ? input.schoolName : def.label,
            kind: def.kind,
            pageType: def.pageType,
            layout: matchingBp?.layout ?? (def.key === "home" ? "hero-first" : "standard"),
            sortOrder: i,
            status: "DRAFT",
            content: contentPayload as unknown as Prisma.InputJsonValue,
            seoTitle: `${def.key === "home" ? "Home" : def.label} — ${input.schoolName}`,
            seoDescription: matchingBp?.seoDescription ?? `${def.label} page for ${input.schoolName}.`,
          },
        });
        await tx.websiteRevision.create({
          data: {
            id: randomUUID(),
            schoolId: context.schoolId,
            websitePageId: pageId,
            revision: 1,
            snapshot: {
              title: def.key === "home" ? input.schoolName : def.label,
              content: contentPayload,
            } as unknown as Prisma.InputJsonValue,
            createdBy: context.actorId,
          },
        });
        createdCount += 1;
      }

      if (navItems.length < 7) {
        navItems.push({
          label: def.label,
          href: def.slug === "" ? "/" : `/${def.slug}`,
          kind: def.key === "admissions" ? "cta" : "internal",
          enabled: true,
          order: i,
        });
      }
    }

    await tx.websiteNavigation.upsert({
      where: { schoolId_menuKey: { schoolId: context.schoolId, menuKey: "main" } },
      create: {
        id: randomUUID(),
        schoolId: context.schoolId,
        websiteId: website.id,
        menuKey: "main",
        items: navItems as unknown as Prisma.InputJsonValue,
      },
      update: {
        items: navItems as unknown as Prisma.InputJsonValue,
      },
    });

    // Clear saved incomplete wizard state now that setup completed
    const existingSettings = await tx.schoolSettings.findUnique({
      where: { schoolId: context.schoolId },
      select: { settings: true },
    });
    const currentObj =
      existingSettings?.settings && typeof existingSettings.settings === "object"
        ? (existingSettings.settings as Record<string, unknown>)
        : {};
    const prevPortal =
      currentObj.websitePortal && typeof currentObj.websitePortal === "object"
        ? (currentObj.websitePortal as Record<string, unknown>)
        : {};
    const nextSettings = schoolSettingsSchema.parse({
      ...currentObj,
      websitePortal: {
        ...prevPortal,
        wizardState: null,
      },
    });
    await tx.schoolSettings.upsert({
      where: { schoolId: context.schoolId },
      create: {
        id: randomUUID(),
        schoolId: context.schoolId,
        settings: nextSettings as Prisma.InputJsonValue,
      },
      update: {
        settings: nextSettings as Prisma.InputJsonValue,
      },
    });

    await writeAuditEvent(tx, context, {
      action: "website.setup_wizard.completed",
      entityType: "Website",
      entityId: website.id,
      metadata: {
        templateKey: template.key,
        createdCount,
        updatedCount,
        pageCount: selectedDefs.length,
      },
    });

    return {
      websiteId: website.id,
      templateKey: template.key,
      createdCount,
      updatedCount,
      totalSelectedPages: selectedDefs.length,
    };
  });
}

const pageManageActionSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("set-homepage"),
      pageId: z.uuid(),
    })
    .strict(),
  z
    .object({
      action: z.literal("restore"),
      pageId: z.uuid(),
    })
    .strict(),
  z
    .object({
      action: z.literal("delete"),
      pageId: z.uuid(),
      confirmPermanent: z.literal(true),
    })
    .strict(),
  z
    .object({
      action: z.literal("duplicate"),
      pageId: z.uuid(),
    })
    .strict(),
  z
    .object({
      action: z.literal("rename-slug"),
      pageId: z.uuid(),
      newSlug: z.string().trim().min(1).max(160),
      createRedirect: z.boolean().optional().default(true),
      updateNavigationLinks: z.boolean().optional().default(true),
    })
    .strict(),
]);

export async function manageSchoolWebsitePageAction(
  actor: VerifiedSchoolActor,
  rawInput: unknown,
) {
  const context = tenant(actor);
  const parsed = pageManageActionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SchoolWebsiteError("Invalid page management request payload.", 400, "INVALID_INPUT");
  }

  const payload = parsed.data;
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.website.manage_pages");

    const website = await tx.website.findUnique({
      where: { schoolId: context.schoolId },
      include: {
        pages: { orderBy: { sortOrder: "asc" } },
        navigation: { where: { menuKey: "main" } },
      },
    });
    if (!website) {
      throw new SchoolWebsiteError("School website record not found.", 404, "WEBSITE_NOT_FOUND");
    }

    const target = website.pages.find((p) => p.id === payload.pageId);
    if (!target) {
      throw new SchoolWebsiteError("Target website page was not found.", 404, "PAGE_NOT_FOUND");
    }

    if (payload.action === "set-homepage") {
      if (target.status === "ARCHIVED") {
        throw new SchoolWebsiteError("Restore an archived page before setting it as homepage.", 400, "PAGE_ARCHIVED");
      }
      if (target.kind === "HOME" && target.slug === "") {
        return { action: "set-homepage", pageId: target.id, changed: false };
      }

      const previousHome = website.pages.find((p) => p.kind === "HOME" && p.id !== target.id);
      if (previousHome) {
        let backupSlug = `previous-home-${previousHome.sortOrder + 1}`;
        let suffix = 1;
        while (website.pages.some((p) => p.id !== previousHome.id && p.slug === backupSlug)) {
          suffix += 1;
          backupSlug = `previous-home-${suffix}`;
        }
        await tx.websitePage.update({
          where: { id: previousHome.id },
          data: {
            kind: "STANDARD",
            slug: backupSlug,
            sortOrder: Math.max(1, target.sortOrder),
          },
        });
      }

      await tx.websitePage.update({
        where: { id: target.id },
        data: {
          kind: "HOME",
          slug: "",
          sortOrder: 0,
        },
      });
      await tx.website.update({
        where: { id: website.id },
        data: { draftVersion: { increment: 1 } },
      });

      await writeAuditEvent(tx, context, {
        action: "website.page.homepage_changed",
        entityType: "WebsitePage",
        entityId: target.id,
        metadata: { previousHomeId: previousHome?.id ?? null },
      });

      return { action: "set-homepage", pageId: target.id, changed: true };
    }

    if (payload.action === "restore") {
      await tx.websitePage.update({
        where: { id: target.id },
        data: {
          status: "DRAFT",
          archivedAt: null,
        },
      });
      await tx.website.update({
        where: { id: website.id },
        data: { draftVersion: { increment: 1 } },
      });
      await writeAuditEvent(tx, context, {
        action: "website.page.restored",
        entityType: "WebsitePage",
        entityId: target.id,
        metadata: { slug: target.slug },
      });
      return { action: "restore", pageId: target.id };
    }

    if (payload.action === "delete") {
      if (target.kind === "HOME" || target.isSystem) {
        throw new SchoolWebsiteError("Home and system pages cannot be permanently deleted.", 400, "SYSTEM_PAGE_PROTECTED");
      }
      if (target.status === "PUBLISHED") {
        throw new SchoolWebsiteError(
          "Published pages cannot be deleted directly. Archive the page and publish a new release first.",
          409,
          "PUBLISHED_PAGE_PROTECTED",
        );
      }
      await tx.websiteRevision.deleteMany({
        where: { schoolId: context.schoolId, websitePageId: target.id },
      });
      await tx.websitePage.delete({
        where: { id: target.id },
      });
      await tx.website.update({
        where: { id: website.id },
        data: { draftVersion: { increment: 1 } },
      });
      await writeAuditEvent(tx, context, {
        action: "website.page.deleted",
        entityType: "WebsitePage",
        entityId: target.id,
        metadata: { title: target.title, slug: target.slug },
      });
      return { action: "delete", pageId: target.id };
    }

    if (payload.action === "duplicate") {
      const ent = await assertWebsiteBuilderWriteEntitlement(tx, context.schoolId);
      const activeCount = website.pages.filter((p) => p.status !== "ARCHIVED").length;
      if (ent.maxPages !== null && activeCount >= ent.maxPages) {
        throw new SchoolWebsiteError(
          `Your current plan allows up to ${ent.maxPages} pages.`,
          403,
          "PAGE_LIMIT_REACHED",
        );
      }
      const baseSlug = normalizePageSlug(target.slug || target.title).slug || "page";
      let candidate = `${baseSlug}-copy`;
      let attempt = 1;
      while (website.pages.some((p) => p.slug === candidate)) {
        attempt += 1;
        candidate = `${baseSlug}-copy-${attempt}`;
      }
      const nextSortOrder =
        website.pages.reduce((max, p) => Math.max(max, p.sortOrder), 0) + 1;
      const newPageId = randomUUID();
      const created = await tx.websitePage.create({
        data: {
          id: newPageId,
          schoolId: context.schoolId,
          websiteId: website.id,
          slug: candidate,
          title: `${target.title} (Copy)`.slice(0, 120),
          kind: "STANDARD",
          pageType: target.pageType,
          layout: target.layout,
          isSystem: false,
          sortOrder: nextSortOrder,
          status: "DRAFT",
          draftVersion: 1,
          content: (target.content ?? { version: 1, sections: [] }) as Prisma.InputJsonValue,
          seoTitle: target.seoTitle ? `${target.seoTitle} (Copy)`.slice(0, 160) : null,
          seoDescription: target.seoDescription,
        },
      });
      await tx.websiteRevision.create({
        data: {
          id: randomUUID(),
          schoolId: context.schoolId,
          websitePageId: created.id,
          revision: 1,
          snapshot: {
            title: created.title,
            content: target.content ?? { version: 1, sections: [] },
          } as unknown as Prisma.InputJsonValue,
          createdBy: context.actorId,
        },
      });
      await tx.website.update({
        where: { id: website.id },
        data: { draftVersion: { increment: 1 } },
      });
      await writeAuditEvent(tx, context, {
        action: "website.page.duplicated",
        entityType: "WebsitePage",
        entityId: created.id,
        metadata: { sourcePageId: target.id, newSlug: created.slug },
      });
      return { action: "duplicate", page: created };
    }

    // rename-slug
    if (target.kind === "HOME" || target.isSystem) {
      throw new SchoolWebsiteError("Homepage and system page URLs cannot be renamed.", 400, "SYSTEM_PAGE_PROTECTED");
    }
    const normalized = normalizePageSlug(payload.newSlug);
    if (!normalized.valid || !normalized.slug) {
      throw new SchoolWebsiteError("Invalid URL slug format.", 400, "INVALID_SLUG");
    }
    const nextSlug = normalized.slug;
    if (website.pages.some((p) => p.id !== target.id && p.slug === nextSlug)) {
      throw new SchoolWebsiteError(`Another page already uses /${nextSlug}.`, 409, "SLUG_CONFLICT");
    }

    const oldSlug = target.slug;
    const oldHref = oldSlug === "" ? "/" : `/${oldSlug}`;
    const nextHref = `/${nextSlug}`;

    await tx.websitePage.update({
      where: { id: target.id },
      data: {
        slug: nextSlug,
        draftVersion: { increment: 1 },
      },
    });

    if (payload.updateNavigationLinks && website.navigation[0]) {
      const currentItems = Array.isArray(website.navigation[0].items)
        ? (website.navigation[0].items as unknown as WebsiteNavigationItem[])
        : [];
      const rewriteNav = (items: WebsiteNavigationItem[]): WebsiteNavigationItem[] =>
        items.map((item) => ({
          ...item,
          href: item.href === oldHref ? nextHref : item.href,
          children: item.children ? rewriteNav(item.children) : undefined,
        }));
      await tx.websiteNavigation.update({
        where: { id: website.navigation[0].id },
        data: { items: rewriteNav(currentItems) as unknown as Prisma.InputJsonValue },
      });
    }

    if (payload.createRedirect && oldSlug && oldSlug !== nextSlug) {
      await tx.$executeRaw`
        INSERT INTO "website_redirects" (
          "id", "school_id", "website_id", "source_path", "destination", "status_code", "is_enabled"
        ) VALUES (
          ${randomUUID()}::uuid, ${context.schoolId}::uuid, ${website.id}::uuid,
          ${oldHref}, ${nextHref}, 301, true
        )
        ON CONFLICT DO NOTHING
      `.catch(() => undefined);
    }

    await tx.website.update({
      where: { id: website.id },
      data: { draftVersion: { increment: 1 } },
    });

    await writeAuditEvent(tx, context, {
      action: "website.page.slug_renamed",
      entityType: "WebsitePage",
      entityId: target.id,
      metadata: { oldSlug, newSlug: nextSlug, createRedirect: payload.createRedirect },
    });

    return {
      action: "rename-slug",
      pageId: target.id,
      oldSlug,
      newSlug: nextSlug,
      redirectCreated: Boolean(payload.createRedirect && oldSlug && oldSlug !== nextSlug),
    };
  });
}

