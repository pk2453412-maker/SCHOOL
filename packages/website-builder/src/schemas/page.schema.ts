import { z } from "zod";
import { configKeySchema, hexColorSchema, safeConfigRecordSchema, safeTextSchema } from "./common.schema";
import {
  footerVariantSchema,
  headerVariantSchema,
  websiteFooterConfigSchema,
  websiteHeaderConfigSchema,
} from "./header-footer.schema";
import { websiteNavigationSchema } from "./navigation.schema";
import { websiteFontKeySchema, websiteThemeSchema } from "./theme.schema";

export const registeredComponentKeys = [
  "hero.full-width",
  "hero.split-image",
  "hero.split-image-left",
  "hero.slider",
  "hero.creative",
  "hero.minimal",
  "hero.international-premium",
  "hero.classic-academic",
  "hero.video-poster",
  "hero.bento-grid",
  "hero.fullscreen",
  "hero.admission-focused",
  "hero.editorial-magazine",
  "hero.principal-welcome",
  "hero.statistics-integrated",
  "hero.image-collage",
  "hero.illustrated-learning",
  "hero.boarding-campus",
  "hero.science-tech",
  "hero.modern-asymmetric",
  "about",
  "about.reverse-split",
  "about.fullwidth-intro",
  "about.history-timeline",
  "mission-vision",
  "principal-message",
  "about.founder-message",
  "about.values-grid",
  "about.campus-collage",
  "about.editorial-intro",
  "academic-programs",
  "academics.grade-levels",
  "academics.curriculum-overview",
  "academics.early-childhood",
  "academics.primary-education",
  "academics.secondary-education",
  "academics.senior-secondary",
  "academics.subject-highlights",
  "academics.learning-methodology",
  "academics.journey-timeline",
  "facilities-grid",
  "campus-highlights",
  "facilities.carousel",
  "facilities.science-labs",
  "facilities.computer-labs",
  "facilities.library",
  "facilities.sports",
  "facilities.transport",
  "facilities.hostel",
  "facilities.safety",
  "facilities.infrastructure-bento",
  "gallery-grid",
  "gallery-masonry",
  "gallery.carousel",
  "gallery.fullwidth-showcase",
  "gallery.album-grid",
  "gallery.category-filtered",
  "gallery.editorial-collage",
  "gallery.campus-photography",
  "gallery.events-photography",
  "gallery.accessible-lightbox",
  "testimonials",
  "testimonials.carousel",
  "testimonials.featured-parent",
  "testimonials.minimal-quote",
  "testimonials.alumni-stories",
  "admission-cta",
  "admissions.announcement-banner",
  "admissions.process-timeline",
  "admissions.eligibility",
  "admissions.documents-checklist",
  "admissions.inquiry-layout",
  "admissions.fee-information",
  "admissions.faq",
  "admissions.benefits",
  "admissions.deadline-panel",
  "contact",
  "contact.cards-grid",
  "contact.split-map",
  "contact.fullwidth-map",
  "contact.office-hours",
  "contact.department-directory",
  "contact.branch-directory",
  "contact.inquiry-layout",
  "contact.minimal-cta",
  "contact.campus-visit",
  "statistics",
  "statistics.minimal-row",
  "statistics.animated-counters",
  "statistics.image-metrics",
  "statistics.achievement-metrics",
  "announcements",
  "announcements.ticker",
  "announcements.notice-grid",
  "announcements.important-banner",
  "announcements.featured",
  "why-choose-us",
  "teacher-highlights",
  "achievements",
  "events-list",
  "faq",
  "social-links",
  "rich-text",
  "additional.management-profiles",
  "additional.awards-recognition",
  "additional.events-calendar",
  "additional.download-center",
  "additional.school-newsletter",
  "additional.alumni-highlights",
  "additional.student-clubs",
  "additional.extracurriculars",
  "additional.partner-logos",
  "school-app-download",
] as const;

export const legacyComponentAliases = [
  "hero",
  "text",
  "feature_grid",
  "image_banner",
  "call_to_action",
  "notice",
  "gallery",
  "contact_card",
] as const;

export const allowedComponentIds = [...registeredComponentKeys, ...legacyComponentAliases] as const;

export const sectionResponsiveStyleOverrideSchema = z
  .object({
    spacing: z.enum(["compact", "standard", "comfortable", "large"]).optional(),
    paddingPreset: z.enum(["none", "compact", "standard", "large"]).optional(),
    alignment: z.enum(["left", "center", "right"]).optional(),
    columns: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
    fontSizePreset: z.enum(["inherit", "compact", "standard", "large"]).optional(),
    imagePlacement: z.enum(["left", "right", "top", "background"]).optional(),
    hidden: z.boolean().optional(),
  })
  .strict();

export const sectionStyleSchema = z
  .object({
    spacing: z.enum(["compact", "standard", "comfortable", "large"]).optional(),
    paddingPreset: z.enum(["none", "compact", "standard", "large"]).optional(),
    marginPreset: z.enum(["none", "compact", "standard", "large"]).optional(),
    background: z.enum(["transparent", "light", "surface", "primary", "accent"]).optional(),
    backgroundColor: hexColorSchema.optional(),
    textColor: hexColorSchema.optional(),
    borderColor: hexColorSchema.optional(),
    backgroundGradient: z.enum(["none", "soft-surface", "primary-fade", "accent-glow"]).optional(),
    alignment: z.enum(["left", "center", "right"]).optional(),
    verticalAlign: z.enum(["top", "center", "bottom"]).optional(),
    containerWidth: z.enum(["narrow", "standard", "wide", "full"]).optional(),
    columns: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
    columnGap: z.enum(["compact", "standard", "wide"]).optional(),
    rowGap: z.enum(["compact", "standard", "wide"]).optional(),
    minHeight: z.enum(["auto", "medium", "tall"]).optional(),
    imagePlacement: z.enum(["left", "right", "top", "background"]).optional(),
    borderRadius: z.enum(["inherit", "none", "small", "medium", "large"]).optional(),
    shadow: z.enum(["inherit", "none", "subtle", "medium"]).optional(),
    fontFamily: websiteFontKeySchema.optional(),
    fontWeight: z.enum(["inherit", "regular", "medium", "semibold", "bold"]).optional(),
    fontSizePreset: z.enum(["inherit", "compact", "standard", "large"]).optional(),
    lineHeightPreset: z.enum(["inherit", "compact", "standard", "relaxed"]).optional(),
    animation: z
      .enum([
        "none",
        "fade",
        "fade-up",
        "fade-down",
        "slide-left",
        "slide-right",
        "slide-in",
        "scale",
        "stagger",
        "image-reveal",
        "number-count",
      ])
      .optional(),
    animationDuration: z.enum(["fast", "normal", "slow"]).optional(),
    animationDelay: z.enum(["none", "short", "medium"]).optional(),
    hideOnMobile: z.boolean().optional(),
    hideOnTablet: z.boolean().optional(),
    hideOnDesktop: z.boolean().optional(),
    anchorId: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]{0,63}$/)
      .optional(),
    layerName: safeTextSchema.max(100).optional(),
    locked: z.boolean().optional(),
    responsiveOverrides: z
      .object({
        desktop: sectionResponsiveStyleOverrideSchema.optional(),
        tablet: sectionResponsiveStyleOverrideSchema.optional(),
        mobile: sectionResponsiveStyleOverrideSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const cmsDataSourceSchema = z
  .object({
    type: z.literal("cms"),
    collection: z.enum([
      "notices",
      "events",
      "gallery-albums",
      "facilities",
      "academic-programs",
      "staff-profiles",
      "achievements",
      "testimonials",
      "downloads",
      "job-openings",
    ]),
    filter: z
      .object({
        category: safeTextSchema.max(60).optional(),
        featured: z.boolean().optional(),
        branchId: z.uuid().optional(),
      })
      .strict()
      .optional(),
    sort: z.enum(["newest", "oldest", "order", "upcoming"]).optional(),
    limit: z.number().int().min(1).max(24).optional(),
    mode: z.enum(["replace", "append"]).optional(),
  })
  .strict();

export const websiteSectionSchema = z
  .object({
    id: z.uuid(),
    componentId: z.enum(allowedComponentIds).optional(),
    component: z.enum(allowedComponentIds).optional(),
    version: z.number().int().min(1).max(100).optional(),
    enabled: z.boolean().optional(),
    order: z.number().int().min(0).max(1000).optional(),
    config: safeConfigRecordSchema.optional(),
    props: safeConfigRecordSchema.optional(),
    style: sectionStyleSchema.optional(),
    mediaReferences: z.array(z.uuid()).max(30).optional(),
    dataSource: cmsDataSourceSchema.optional(),
  })
  .strict()
  .refine(
    (section) => Boolean(section.component ?? section.componentId),
    "A registered component identifier is required",
  )
  .refine(
    (section) => Boolean(section.config ?? section.props),
    "Section configuration properties are required",
  );

export const websitePageContentSchema = z
  .object({
    version: z.literal(1),
    sections: z.array(websiteSectionSchema).max(100),
  })
  .strict();

export const websitePageLayoutSchema = z.enum([
  "standard",
  "narrow",
  "landing",
  "sidebar",
  "hero-first",
  "grid",
  "editorial",
]);

export const websitePageTypeSchema = z.enum([
  "home",
  "about",
  "principal-message",
  "director-message",
  "management",
  "teachers",
  "academics",
  "curriculum",
  "admissions",
  "online-application",
  "fee-structure",
  "facilities",
  "infrastructure",
  "gallery",
  "video-gallery",
  "events",
  "notices",
  "achievements",
  "calendar",
  "downloads",
  "mandatory-disclosure",
  "careers",
  "alumni",
  "contact",
  "privacy-policy",
  "custom",
]);

export const websiteMediaVariantUrlsSchema = z
  .object({
    thumb: z.string().max(300).optional(),
    small: z.string().max(300).optional(),
    medium: z.string().max(300).optional(),
    large: z.string().max(300).optional(),
    hero: z.string().max(300).optional(),
  })
  .strict();

export const websiteResolvedMediaItemSchema = z
  .object({
    assetId: z.uuid(),
    url: z.string().min(1).max(300),
    alt: safeTextSchema.max(300),
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
    mimeType: z.string().max(127).optional(),
    approvedForPublic: z.boolean().optional(),
    variants: websiteMediaVariantUrlsSchema.optional(),
  })
  .strict();

export const websiteSchoolPublicInfoSchema = z
  .object({
    schoolName: safeTextSchema.min(1).max(200),
    tagline: safeTextSchema.max(240).optional(),
    logoAssetId: z.uuid().nullable().optional(),
    faviconAssetId: z.uuid().nullable().optional(),
    email: safeTextSchema.max(200).nullable().optional(),
    phone: safeTextSchema.max(60).nullable().optional(),
    address: safeTextSchema.max(400).nullable().optional(),
    officeHours: safeTextSchema.max(200).nullable().optional(),
    portalLoginHref: z.string().max(300).optional(),
  })
  .strict();

export const releaseSnapshotSchema = z
  .object({
    schemaVersion: z.literal(1),
    website: z
      .object({
        id: z.uuid(),
        name: safeTextSchema.min(1).max(200),
        defaultLocale: z.string().min(2).max(16),
        templateKey: z.string().min(1).max(80),
        templateVersion: z.number().int().min(1).default(1),
      })
      .strict(),
    school: websiteSchoolPublicInfoSchema.optional(),
    theme: websiteThemeSchema,
    header: z
      .object({
        variant: headerVariantSchema,
        config: websiteHeaderConfigSchema.default({}),
      })
      .strict(),
    footer: z
      .object({
        variant: footerVariantSchema,
        config: websiteFooterConfigSchema.default({}),
      })
      .strict(),
    navigation: websiteNavigationSchema,
    secondaryNavigation: websiteNavigationSchema.optional(),
    footerNavigation: websiteNavigationSchema.optional(),
    media: z.record(z.uuid(), websiteResolvedMediaItemSchema).optional(),
    pages: z.array(
      z
        .object({
          id: z.uuid(),
          slug: z.string().max(160),
          title: safeTextSchema.min(1).max(200),
          kind: z.enum(["HOME", "STANDARD", "SYSTEM"]),
          pageType: websitePageTypeSchema.optional(),
          layout: websitePageLayoutSchema.default("standard"),
          content: websitePageContentSchema,
          seoTitle: safeTextSchema.max(200).nullable(),
          seoDescription: safeTextSchema.max(320).nullable(),
          seoImageAssetId: z.uuid().nullable().optional(),
        })
        .strict(),
    ),
  })
  .strict();

export type ReleaseSnapshot = z.infer<typeof releaseSnapshotSchema>;
export { configKeySchema };
