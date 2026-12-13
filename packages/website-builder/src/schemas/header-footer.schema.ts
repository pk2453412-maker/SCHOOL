import { z } from "zod";
import { ctaButtonSchema, safeHrefSchema, safeTextSchema, shortLabelSchema } from "./common.schema";
import { websiteNavigationSchema } from "./navigation.schema";

export const headerVariantSchema = z.enum([
  "classic",
  "modern",
  "academic",
  "minimal",
  "transparent",
  "admission-focused",
  "top-contact",
  "split-nav",
  "kindergarten",
  "mega-menu",
]);

export const footerVariantSchema = z.enum([
  "classic",
  "modern",
  "academic",
  "contact",
  "large-premium",
  "admission-cta",
  "social-focused",
  "kindergarten",
  "newsletter-ready",
  "split-layout",
]);

export const websiteHeaderConfigSchema = z
  .object({
    variant: headerVariantSchema.optional(),
    sticky: z.boolean().optional(),
    showLogo: z.boolean().optional(),
    showSchoolName: z.boolean().optional(),
    showLoginLink: z.boolean().optional(),
    loginLabel: shortLabelSchema.optional(),
    loginHref: safeHrefSchema.optional(),
    announcement: safeTextSchema.optional(),
    admissionBadgeText: safeTextSchema.max(60).optional(),
    topBarPhone: safeTextSchema.max(40).optional(),
    topBarEmail: safeTextSchema.max(160).optional(),
    topBarHours: safeTextSchema.max(120).optional(),
    megaMenuHighlight: safeTextSchema.max(200).optional(),
    logoAssetId: z.uuid().optional(),
    callToAction: ctaButtonSchema.optional(),
    secondaryCallToAction: ctaButtonSchema.optional(),
  })
  .strict();

export const websiteFooterSocialLinkSchema = z
  .object({
    platform: z.enum(["facebook", "instagram", "youtube", "linkedin", "x", "website"]),
    label: shortLabelSchema,
    href: safeHrefSchema,
  })
  .strict();

export const websiteFooterColumnSchema = z
  .object({
    title: shortLabelSchema,
    links: websiteNavigationSchema.max(12),
  })
  .strict();

export const websiteFooterConfigSchema = z
  .object({
    variant: footerVariantSchema.optional(),
    description: safeTextSchema.max(500).optional(),
    showAddress: z.boolean().optional(),
    showContactDetails: z.boolean().optional(),
    showOfficeHours: z.boolean().optional(),
    showPlatformBranding: z.boolean().optional(),
    address: safeTextSchema.max(300).optional(),
    phone: safeTextSchema.max(40).optional(),
    email: safeTextSchema.max(160).optional(),
    officeHours: safeTextSchema.max(160).optional(),
    privacyPolicyHref: safeHrefSchema.optional(),
    mandatoryDisclosureHref: safeHrefSchema.optional(),
    copyrightText: safeTextSchema.optional(),
    admissionBannerTitle: safeTextSchema.max(160).optional(),
    admissionBannerHref: safeHrefSchema.optional(),
    newsletterHeadline: safeTextSchema.max(120).optional(),
    newsletterNotice: safeTextSchema.max(300).optional(),
    socialHeadline: safeTextSchema.max(120).optional(),
    links: websiteNavigationSchema.optional(),
    socialLinks: z.array(websiteFooterSocialLinkSchema).max(8).optional(),
    columns: z.array(websiteFooterColumnSchema).max(4).optional(),
  })
  .strict();
