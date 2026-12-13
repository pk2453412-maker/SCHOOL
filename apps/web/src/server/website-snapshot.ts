import "server-only";
import { z } from "zod";
import type { Prisma } from "@arclivo/database/client";
import {
  buildPublicWebsiteMediaUrl,
  collectSnapshotMediaAssetIds,
  footerVariantSchema,
  headerVariantSchema,
  migrateSectionEnvelope,
  normalizePageSlug,
  releaseSnapshotSchema,
  websiteFooterConfigSchema,
  websiteHeaderConfigSchema,
  websiteNavigationSchema,
  websitePageContentSchema,
  websitePageLayoutSchema,
  websitePageTypeSchema,
  websiteThemeSchema,
  type ReleaseSnapshot,
  type WebsiteMediaMap,
} from "@arclivo/website-builder";

const defaultPortalLoginPath = "/login";

export async function resolveApprovedWebsiteMediaMap(
  tx: Prisma.TransactionClient,
  schoolId: string,
  assetIds: readonly string[],
): Promise<WebsiteMediaMap> {
  const uniqueAssetIds = [...new Set(assetIds.filter((id) => z.uuid().safeParse(id).success))];
  if (uniqueAssetIds.length === 0) {
    return {};
  }

  const [assets, profile, approvedRefs] = await Promise.all([
    tx.fileAsset.findMany({
      where: {
        id: { in: uniqueAssetIds },
        schoolId,
        visibility: "PUBLIC",
        lifecycleStatus: "ACTIVE",
        category: { in: ["WEBSITE", "GALLERY", "BANNERS", "BRANDING"] },
      },
      select: {
        id: true,
        originalFilename: true,
        mimeType: true,
        category: true,
      },
    }),
    tx.schoolProfile.findUnique({
      where: { schoolId },
      select: { logoAssetId: true, faviconAssetId: true },
    }),
    tx.websiteMediaReference.findMany({
      where: {
        schoolId,
        fileAssetId: { in: uniqueAssetIds },
        approvedForPublic: true,
        consentStatus: { in: ["NOT_REQUIRED", "VERIFIED"] },
      },
      select: {
        fileAssetId: true,
        altText: true,
        approvedForPublic: true,
        variants: true,
      },
    }),
  ]);

  const refByAssetId = new Map(approvedRefs.map((ref) => [ref.fileAssetId, ref]));
  const mediaMap: WebsiteMediaMap = {};

  for (const asset of assets) {
    const approvedRef = refByAssetId.get(asset.id);
    const isApprovedBrandAsset =
      asset.category === "BRANDING" &&
      (profile?.logoAssetId === asset.id || profile?.faviconAssetId === asset.id);

    if (!approvedRef && !isApprovedBrandAsset) {
      continue;
    }

    const baseUrl = buildPublicWebsiteMediaUrl(schoolId, asset.id, "medium");
    mediaMap[asset.id] = {
      assetId: asset.id,
      url: baseUrl,
      alt: approvedRef?.altText?.trim() || asset.originalFilename.replace(/\.[^.]+$/, "") || "School media",
      mimeType: asset.mimeType,
      approvedForPublic: true,
      variants: {
        thumb: buildPublicWebsiteMediaUrl(schoolId, asset.id, "thumb"),
        small: buildPublicWebsiteMediaUrl(schoolId, asset.id, "small"),
        medium: baseUrl,
        large: buildPublicWebsiteMediaUrl(schoolId, asset.id, "large"),
        hero: buildPublicWebsiteMediaUrl(schoolId, asset.id, "hero"),
      },
    };
  }

  return mediaMap;
}

export async function assembleReleaseSnapshotFromDatabase(
  tx: Prisma.TransactionClient,
  input: {
    schoolId: string;
    includeDraftPages: boolean;
  },
): Promise<{
  websiteId: string;
  schoolName: string;
  primaryHostname: string | null;
  snapshot: ReleaseSnapshot;
} | null> {
  const website = await tx.website.findUnique({
    where: { schoolId: input.schoolId },
    include: {
      school: {
        select: {
          name: true,
          profile: {
            select: {
              email: true,
              phone: true,
              addressLine1: true,
              addressLine2: true,
              city: true,
              stateProvince: true,
              postalCode: true,
              logoAssetId: true,
              faviconAssetId: true,
            },
          },
          domains: {
            where: {
              isPrimary: true,
              isActive: true,
              lifecycleStatus: "ACTIVE",
              routingStatus: "ACTIVE",
            },
            select: { normalizedHostname: true },
            take: 1,
          },
        },
      },
      theme: true,
      settings: true,
      navigation: { orderBy: { menuKey: "asc" } },
      pages: {
        where: input.includeDraftPages
          ? { status: { in: ["DRAFT", "PUBLISHED"] } }
          : { status: "PUBLISHED" },
        orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
      },
    },
  });

  if (!website) return null;

  const themeParsed = websiteThemeSchema.safeParse({
    schemaVersion: 1,
    colors: website.theme?.colors ?? {},
    typography: website.theme?.fonts ?? {},
    fonts: website.theme?.fonts ?? {},
    layout: website.theme?.layout ?? {},
    appearance: website.theme?.appearance ?? {},
  });
  if (!themeParsed.success) return null;

  const rawHeaderConfig =
    website.settings?.headerConfig && typeof website.settings.headerConfig === "object"
      ? (website.settings.headerConfig as Record<string, unknown>)
      : {};
  const rawFooterConfig =
    website.settings?.footerConfig && typeof website.settings.footerConfig === "object"
      ? (website.settings.footerConfig as Record<string, unknown>)
      : {};

  const headerVariant = headerVariantSchema.catch("classic").parse(rawHeaderConfig.variant);
  const footerVariant = footerVariantSchema.catch("classic").parse(rawFooterConfig.variant);

  const parsedHeaderConfig = websiteHeaderConfigSchema.safeParse(rawHeaderConfig);
  const parsedFooterConfig = websiteFooterConfigSchema.safeParse(rawFooterConfig);
  if (!parsedHeaderConfig.success || !parsedFooterConfig.success) return null;

  const mainMenu = website.navigation.find((menu) => menu.menuKey === "main") ?? website.navigation[0];
  const secondaryMenu = website.navigation.find((menu) => menu.menuKey === "secondary");
  const footerMenu = website.navigation.find((menu) => menu.menuKey === "footer");

  const parsedMainNav = websiteNavigationSchema.safeParse(mainMenu?.items ?? []);
  if (!parsedMainNav.success) return null;
  const parsedSecondaryNav = secondaryMenu
    ? websiteNavigationSchema.safeParse(secondaryMenu.items ?? [])
    : null;
  const parsedFooterNav = footerMenu
    ? websiteNavigationSchema.safeParse(footerMenu.items ?? [])
    : null;

  const pages: ReleaseSnapshot["pages"] = [];
  for (const page of website.pages) {
    const contentParsed = websitePageContentSchema.safeParse(page.content);
    if (!contentParsed.success) continue;
    const migratedSections = contentParsed.data.sections.map((section) => {
      const migrated = migrateSectionEnvelope(section);
      return {
        ...section,
        componentId: migrated.componentKey as typeof section.componentId,
        component: migrated.componentKey as typeof section.component,
        version: migrated.version,
        enabled: migrated.enabled,
        order: migrated.order,
        config: migrated.props,
        props: migrated.props,
      };
    });

    const normalizedSlug = normalizePageSlug(page.slug).slug;
    const migratedContent = websitePageContentSchema.safeParse({ version: 1, sections: migratedSections });
    const pageContent = migratedContent.success ? migratedContent.data : contentParsed.data;
    const layout = websitePageLayoutSchema.catch("standard").parse(page.layout);
    const pageType = websitePageTypeSchema.catch("home").parse(page.pageType);

    pages.push({
      id: page.id,
      slug: normalizedSlug,
      title: page.title,
      kind: page.kind,
      pageType,
      layout,
      content: pageContent,
      seoTitle: page.seoTitle,
      seoDescription: page.seoDescription,
      seoImageAssetId: page.seoImageAssetId ?? null,
    });
  }

  if (pages.length === 0) return null;

  const profile = website.school.profile;
  const addressParts = [
    profile?.addressLine1,
    profile?.addressLine2,
    profile?.city,
    profile?.stateProvince,
    profile?.postalCode,
  ].filter((part): part is string => Boolean(part && part.trim().length > 0));

  const assetIds = collectSnapshotMediaAssetIds({
    logoAssetId: profile?.logoAssetId ?? null,
    faviconAssetId: profile?.faviconAssetId ?? null,
    headerLogoAssetId: parsedHeaderConfig.data.logoAssetId ?? null,
    pages,
  });

  const mediaMap = await resolveApprovedWebsiteMediaMap(tx, input.schoolId, assetIds);

  const portalDomain = process.env.PORTAL_DOMAIN ?? (process.env.PLATFORM_DOMAIN ? `portal.${process.env.PLATFORM_DOMAIN}` : null);
  const portalLoginHref = portalDomain ? defaultPortalLoginPath : defaultPortalLoginPath;

  const snapshot = releaseSnapshotSchema.parse({
    schemaVersion: 1,
    website: {
      id: website.id,
      name: website.name,
      defaultLocale: website.defaultLocale,
      templateKey: website.templateKey,
      templateVersion: website.templateVersion,
    },
    school: {
      schoolName: website.school.name,
      logoAssetId: profile?.logoAssetId ?? null,
      faviconAssetId: profile?.faviconAssetId ?? null,
      email: profile?.email ?? null,
      phone: profile?.phone ?? null,
      address: addressParts.length > 0 ? addressParts.join(", ") : null,
      portalLoginHref,
    },
    theme: themeParsed.data,
    header: { variant: headerVariant, config: parsedHeaderConfig.data },
    footer: { variant: footerVariant, config: parsedFooterConfig.data },
    navigation: parsedMainNav.data,
    ...(parsedSecondaryNav?.success ? { secondaryNavigation: parsedSecondaryNav.data } : {}),
    ...(parsedFooterNav?.success ? { footerNavigation: parsedFooterNav.data } : {}),
    media: mediaMap,
    pages,
  });

  return {
    websiteId: website.id,
    schoolName: website.school.name,
    primaryHostname: website.school.domains[0]?.normalizedHostname ?? null,
    snapshot,
  };
}
