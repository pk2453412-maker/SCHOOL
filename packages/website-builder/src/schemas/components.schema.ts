import { z } from "zod";
import {
  ctaButtonSchema,
  richTextStringSchema,
  safeHrefSchema,
  safeTextSchema,
  shortLabelSchema,
} from "./common.schema";

const optionalAssetId = z.uuid().optional();

export const heroFullWidthConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(240),
    description: safeTextSchema.max(1000).optional(),
    imageAssetId: optionalAssetId,
    imageAlt: safeTextSchema.max(240).optional(),
    overlayStrength: z.enum(["light", "medium", "dark"]).optional(),
    primaryLabel: shortLabelSchema.optional(),
    primaryHref: safeHrefSchema.optional(),
    secondaryLabel: shortLabelSchema.optional(),
    secondaryHref: safeHrefSchema.optional(),
    primaryButton: ctaButtonSchema.optional(),
    secondaryButton: ctaButtonSchema.optional(),
  })
  .strict();

export const heroSplitImageConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(240),
    description: safeTextSchema.max(1000).optional(),
    highlights: z.array(safeTextSchema.max(160)).max(5).optional(),
    imageAssetId: optionalAssetId,
    imageAlt: safeTextSchema.max(240).optional(),
    imagePosition: z.enum(["right", "left"]).optional(),
    primaryLabel: shortLabelSchema.optional(),
    primaryHref: safeHrefSchema.optional(),
    secondaryLabel: shortLabelSchema.optional(),
    secondaryHref: safeHrefSchema.optional(),
    primaryButton: ctaButtonSchema.optional(),
    secondaryButton: ctaButtonSchema.optional(),
  })
  .strict();

export const heroSlideSchema = z
  .object({
    id: z.string().max(80).optional(),
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(240),
    description: safeTextSchema.max(800).optional(),
    imageAssetId: optionalAssetId,
    imageAlt: safeTextSchema.max(240).optional(),
    primaryLabel: shortLabelSchema.optional(),
    primaryHref: safeHrefSchema.optional(),
  })
  .strict();

export const heroSliderConfigSchema = z
  .object({
    heading: safeTextSchema.max(240).optional(),
    description: safeTextSchema.max(800).optional(),
    autoAdvance: z.boolean().optional(),
    intervalMs: z.number().int().min(4000).max(15000).optional(),
    slides: z.array(heroSlideSchema).max(6).default([]),
  })
  .strict();

export const heroCreativeConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(240),
    description: safeTextSchema.max(1000).optional(),
    badges: z.array(safeTextSchema.max(80)).max(6).optional(),
    imageAssetId: optionalAssetId,
    imageAlt: safeTextSchema.max(240).optional(),
    primaryLabel: shortLabelSchema.optional(),
    primaryHref: safeHrefSchema.optional(),
    secondaryLabel: shortLabelSchema.optional(),
    secondaryHref: safeHrefSchema.optional(),
  })
  .strict();

export const heroMinimalConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(240),
    description: safeTextSchema.max(1000).optional(),
    establishedLabel: safeTextSchema.max(120).optional(),
    primaryLabel: shortLabelSchema.optional(),
    primaryHref: safeHrefSchema.optional(),
    secondaryLabel: shortLabelSchema.optional(),
    secondaryHref: safeHrefSchema.optional(),
  })
  .strict();

export const aboutConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(200),
    body: safeTextSchema.max(3000).optional(),
    description: safeTextSchema.max(1000).optional(),
    highlights: z.array(safeTextSchema.max(200)).max(8).optional(),
    imageAssetId: optionalAssetId,
    imageAlt: safeTextSchema.max(240).optional(),
    ctaLabel: shortLabelSchema.optional(),
    ctaHref: safeHrefSchema.optional(),
  })
  .strict();

export const principalMessageConfigSchema = z
  .object({
    heading: safeTextSchema.min(1).max(200),
    name: safeTextSchema.max(160).optional(),
    roleTitle: safeTextSchema.max(160).optional(),
    quote: safeTextSchema.max(500).optional(),
    body: safeTextSchema.max(4000).optional(),
    description: safeTextSchema.max(1000).optional(),
    portraitAssetId: optionalAssetId,
    portraitAlt: safeTextSchema.max(240).optional(),
  })
  .strict();

export const statisticsConfigSchema = z
  .object({
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(600).optional(),
    items: z
      .array(
        z
          .object({
            value: safeTextSchema.min(1).max(40),
            label: safeTextSchema.min(1).max(120),
            detail: safeTextSchema.max(200).optional(),
          })
          .strict(),
      )
      .max(8)
      .default([]),
  })
  .strict();

export const missionVisionConfigSchema = z
  .object({
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(600).optional(),
    missionTitle: safeTextSchema.max(120).optional(),
    mission: safeTextSchema.max(1500).optional(),
    visionTitle: safeTextSchema.max(120).optional(),
    vision: safeTextSchema.max(1500).optional(),
    values: z.array(safeTextSchema.max(120)).max(8).optional(),
  })
  .strict();

export const cardItemListConfigSchema = z
  .object({
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(800).optional(),
    columns: z.union([z.literal(2), z.literal(3), z.literal(4)]).optional(),
    items: z
      .array(
        z
          .object({
            title: safeTextSchema.min(1).max(160),
            description: safeTextSchema.max(800).optional(),
            subtitle: safeTextSchema.max(160).optional(),
            badge: safeTextSchema.max(80).optional(),
            icon: safeTextSchema.max(40).optional(),
            imageAssetId: optionalAssetId,
            imageAlt: safeTextSchema.max(240).optional(),
            href: safeHrefSchema.optional(),
          })
          .strict(),
      )
      .max(16)
      .default([]),
  })
  .strict();

export const testimonialsConfigSchema = z
  .object({
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(600).optional(),
    items: z
      .array(
        z
          .object({
            quote: safeTextSchema.min(1).max(1000),
            author: safeTextSchema.min(1).max(120),
            role: safeTextSchema.max(120).optional(),
          })
          .strict(),
      )
      .max(12)
      .default([]),
  })
  .strict();

export const galleryConfigSchema = z
  .object({
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(600).optional(),
    columns: z.union([z.literal(2), z.literal(3), z.literal(4)]).optional(),
    items: z
      .array(
        z
          .object({
            imageAssetId: optionalAssetId,
            title: safeTextSchema.max(160).optional(),
            caption: safeTextSchema.max(300).optional(),
            alt: safeTextSchema.max(240).optional(),
            category: safeTextSchema.max(80).optional(),
          })
          .strict(),
      )
      .max(24)
      .default([]),
  })
  .strict();

export const eventsAndAnnouncementsConfigSchema = z
  .object({
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(600).optional(),
    items: z
      .array(
        z
          .object({
            title: safeTextSchema.min(1).max(200),
            dateLabel: safeTextSchema.max(80).optional(),
            category: safeTextSchema.max(80).optional(),
            summary: safeTextSchema.max(800).optional(),
            location: safeTextSchema.max(160).optional(),
            href: safeHrefSchema.optional(),
          })
          .strict(),
      )
      .max(16)
      .default([]),
  })
  .strict();

export const admissionCtaConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(200),
    body: safeTextSchema.max(1000).optional(),
    description: safeTextSchema.max(1000).optional(),
    steps: z.array(safeTextSchema.max(200)).max(6).optional(),
    label: shortLabelSchema.optional(),
    href: safeHrefSchema.optional(),
    secondaryLabel: shortLabelSchema.optional(),
    secondaryHref: safeHrefSchema.optional(),
  })
  .strict();

export const faqConfigSchema = z
  .object({
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(600).optional(),
    items: z
      .array(
        z
          .object({
            question: safeTextSchema.min(1).max(300),
            answer: safeTextSchema.min(1).max(2000),
          })
          .strict(),
      )
      .max(20)
      .default([]),
  })
  .strict();

export const contactConfigSchema = z
  .object({
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(600).optional(),
    address: safeTextSchema.max(400).optional(),
    phone: safeTextSchema.max(60).optional(),
    email: safeTextSchema.max(200).optional(),
    officeHours: safeTextSchema.max(200).optional(),
    admissionsEmail: safeTextSchema.max(200).optional(),
    mapNote: safeTextSchema.max(300).optional(),
  })
  .strict();

export const socialLinksConfigSchema = z
  .object({
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(600).optional(),
    items: z
      .array(
        z
          .object({
            platform: z.enum(["facebook", "instagram", "youtube", "linkedin", "x", "website"]),
            label: shortLabelSchema,
            href: safeHrefSchema,
            handle: safeTextSchema.max(120).optional(),
          })
          .strict(),
      )
      .max(10)
      .default([]),
  })
  .strict();

export const richTextConfigSchema = z
  .object({
    heading: safeTextSchema.max(200).optional(),
    body: richTextStringSchema.default(""),
    description: safeTextSchema.max(800).optional(),
  })
  .strict();
