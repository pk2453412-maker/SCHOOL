import { z } from "zod";
import {
  richTextStringSchema,
  safeHrefSchema,
  safeMapEmbedUrlSchema,
  safeMediaUrlSchema,
  safeTextSchema,
  shortLabelSchema,
} from "./common.schema";

const optionalAssetId = z.uuid().optional();

export const videoPosterHeroConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(240),
    description: safeTextSchema.max(1000).optional(),
    posterAssetId: optionalAssetId,
    posterAlt: safeTextSchema.max(240).optional(),
    videoUrl: safeMediaUrlSchema.optional(),
    videoCaption: safeTextSchema.max(200).optional(),
    primaryLabel: shortLabelSchema.optional(),
    primaryHref: safeHrefSchema.optional(),
    secondaryLabel: shortLabelSchema.optional(),
    secondaryHref: safeHrefSchema.optional(),
  })
  .strict();

export const bentoHeroConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(240),
    description: safeTextSchema.max(1000).optional(),
    primaryLabel: shortLabelSchema.optional(),
    primaryHref: safeHrefSchema.optional(),
    mainImageAssetId: optionalAssetId,
    secondaryImageAssetId: optionalAssetId,
    tiles: z
      .array(
        z
          .object({
            label: safeTextSchema.min(1).max(80),
            value: safeTextSchema.min(1).max(160),
            icon: safeTextSchema.max(40).optional(),
          })
          .strict(),
      )
      .max(6)
      .default([]),
  })
  .strict();

export const collageHeroConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(240),
    description: safeTextSchema.max(1000).optional(),
    primaryLabel: shortLabelSchema.optional(),
    primaryHref: safeHrefSchema.optional(),
    secondaryLabel: shortLabelSchema.optional(),
    secondaryHref: safeHrefSchema.optional(),
    images: z
      .array(
        z
          .object({
            imageAssetId: optionalAssetId,
            alt: safeTextSchema.max(240).optional(),
            caption: safeTextSchema.max(160).optional(),
          })
          .strict(),
      )
      .max(4)
      .default([]),
  })
  .strict();

export const statsHeroConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(240),
    description: safeTextSchema.max(1000).optional(),
    primaryLabel: shortLabelSchema.optional(),
    primaryHref: safeHrefSchema.optional(),
    stats: z
      .array(
        z
          .object({
            value: safeTextSchema.min(1).max(40),
            label: safeTextSchema.min(1).max(100),
          })
          .strict(),
      )
      .max(4)
      .default([]),
  })
  .strict();

export const timelineConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(800).optional(),
    orientation: z.enum(["vertical", "grid"]).optional(),
    ctaLabel: shortLabelSchema.optional(),
    ctaHref: safeHrefSchema.optional(),
    steps: z
      .array(
        z
          .object({
            label: safeTextSchema.max(80).optional(),
            title: safeTextSchema.min(1).max(180),
            description: safeTextSchema.max(800).optional(),
            meta: safeTextSchema.max(120).optional(),
          })
          .strict(),
      )
      .max(16)
      .default([]),
  })
  .strict();

export const profileListConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(800).optional(),
    columns: z.union([z.literal(2), z.literal(3), z.literal(4)]).optional(),
    items: z
      .array(
        z
          .object({
            name: safeTextSchema.min(1).max(160),
            role: safeTextSchema.max(160).optional(),
            quote: safeTextSchema.max(500).optional(),
            summary: safeTextSchema.max(800).optional(),
            imageAssetId: optionalAssetId,
            alt: safeTextSchema.max(240).optional(),
          })
          .strict(),
      )
      .max(12)
      .default([]),
  })
  .strict();

export const checklistConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(800).optional(),
    note: safeTextSchema.max(500).optional(),
    ctaLabel: shortLabelSchema.optional(),
    ctaHref: safeHrefSchema.optional(),
    items: z
      .array(
        z
          .object({
            title: safeTextSchema.min(1).max(200),
            detail: safeTextSchema.max(500).optional(),
            required: z.boolean().optional(),
            category: safeTextSchema.max(80).optional(),
          })
          .strict(),
      )
      .max(20)
      .default([]),
  })
  .strict();

export const deadlinePanelConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(800).optional(),
    targetDateIso: z.string().max(40).optional(),
    windowLabel: safeTextSchema.max(160).optional(),
    closedMessage: safeTextSchema.max(240).optional(),
    primaryLabel: shortLabelSchema.optional(),
    primaryHref: safeHrefSchema.optional(),
    milestones: z
      .array(
        z
          .object({
            label: safeTextSchema.min(1).max(120),
            dateText: safeTextSchema.min(1).max(120),
          })
          .strict(),
      )
      .max(8)
      .default([]),
  })
  .strict();

export const mapContactConfigSchema = z
  .object({
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(600).optional(),
    address: safeTextSchema.max(400).optional(),
    phone: safeTextSchema.max(60).optional(),
    email: safeTextSchema.max(200).optional(),
    officeHours: safeTextSchema.max(200).optional(),
    mapEmbedUrl: safeMapEmbedUrlSchema.optional(),
    directionsHref: safeHrefSchema.optional(),
  })
  .strict();

export const branchDirectoryConfigSchema = z
  .object({
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(600).optional(),
    branches: z
      .array(
        z
          .object({
            name: safeTextSchema.min(1).max(160),
            campusCode: safeTextSchema.max(40).optional(),
            address: safeTextSchema.max(300).optional(),
            phone: safeTextSchema.max(60).optional(),
            email: safeTextSchema.max(200).optional(),
            hours: safeTextSchema.max(160).optional(),
            directionsHref: safeHrefSchema.optional(),
          })
          .strict(),
      )
      .max(12)
      .default([]),
  })
  .strict();

export const downloadCenterConfigSchema = z
  .object({
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(600).optional(),
    items: z
      .array(
        z
          .object({
            title: safeTextSchema.min(1).max(200),
            category: safeTextSchema.max(80).optional(),
            fileMeta: safeTextSchema.max(120).optional(),
            href: safeHrefSchema.optional(),
          })
          .strict(),
      )
      .max(20)
      .default([]),
  })
  .strict();

export const featuredAnnouncementConfigSchema = z
  .object({
    badge: safeTextSchema.max(80).optional(),
    heading: safeTextSchema.min(1).max(200),
    summary: safeTextSchema.max(1000).optional(),
    publishedDate: safeTextSchema.max(60).optional(),
    expiresAtIso: z.string().max(40).optional(),
    hideWhenExpired: z.boolean().optional(),
    ctaLabel: shortLabelSchema.optional(),
    ctaHref: safeHrefSchema.optional(),
  })
  .strict();

export const richSplitAboutConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(200),
    quote: safeTextSchema.max(400).optional(),
    body: richTextStringSchema.default(""),
    imageAssetId: optionalAssetId,
    imageAlt: safeTextSchema.max(240).optional(),
    ctaLabel: shortLabelSchema.optional(),
    ctaHref: safeHrefSchema.optional(),
  })
  .strict();

export const mediaWithMetricsConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(800).optional(),
    imageAssetId: optionalAssetId,
    imageAlt: safeTextSchema.max(240).optional(),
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

export const facilityShowcaseConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    heading: safeTextSchema.min(1).max(200),
    description: safeTextSchema.max(1000).optional(),
    imageAssetId: optionalAssetId,
    imageAlt: safeTextSchema.max(240).optional(),
    features: z.array(safeTextSchema.max(180)).max(8).optional(),
    ctaLabel: shortLabelSchema.optional(),
    ctaHref: safeHrefSchema.optional(),
  })
  .strict();

export const minimalQuoteConfigSchema = z
  .object({
    eyebrow: safeTextSchema.max(120).optional(),
    quote: safeTextSchema.min(1).max(800),
    author: safeTextSchema.min(1).max(160),
    role: safeTextSchema.max(160).optional(),
    portraitAssetId: optionalAssetId,
  })
  .strict();
