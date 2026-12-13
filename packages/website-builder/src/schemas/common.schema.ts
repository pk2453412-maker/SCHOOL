import { z } from "zod";
import {
  isSafeApprovedMapEmbedUrl,
  isSafeExternalHttpsHref,
  isSafeInternalHref,
  isSafePosterOrMediaUrl,
  isSafeText,
} from "../utils/safety";

export const safeTextSchema = z
  .string()
  .max(5_000)
  .refine(isSafeText, "Website text must not contain markup or executable URL/CSS values");

export const shortLabelSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .refine(isSafeText, "Label must not contain markup or unsafe values");

export const richTextStringSchema = z
  .string()
  .max(12_000)
  .refine(
    (value) =>
      !/javascript\s*:/i.test(value) &&
      !/vbscript\s*:/i.test(value) &&
      !/data\s*:\s*text\/html/i.test(value) &&
      !/\bexpression\s*\(/i.test(value),
    "Rich text must not contain executable script or CSS expressions",
  );

export const internalHrefSchema = z.string().refine(isSafeInternalHref, "Invalid internal path");
export const externalHrefSchema = z.string().refine(isSafeExternalHttpsHref, "External links must use HTTPS");
export const safeHrefSchema = z.union([internalHrefSchema, externalHrefSchema]);
export const safeMapEmbedUrlSchema = z
  .string()
  .max(600)
  .refine(isSafeApprovedMapEmbedUrl, "Map embed URL must be an approved HTTPS Google Maps or OpenStreetMap embed URL");
export const safeMediaUrlSchema = z
  .string()
  .max(600)
  .refine(isSafePosterOrMediaUrl, "Media URL must use local approved media endpoints or HTTPS");

export const hexColorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex code");

export const ctaButtonSchema = z
  .object({
    label: shortLabelSchema,
    href: safeHrefSchema,
    openInNewTab: z.boolean().optional(),
  })
  .strict();

const BLOCKED_CONFIG_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "innerhtml",
  "outerhtml",
  "dangerouslysetinnerhtml",
  "rawhtml",
  "html",
  "script",
  "srcdoc",
]);

export const configKeySchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[A-Za-z][A-Za-z0-9_-]*$/)
  .refine(
    (key) => {
      const lowered = key.toLowerCase();
      return !/^on[A-Z]/.test(key) && !BLOCKED_CONFIG_KEYS.has(lowered);
    },
    "Unsupported configuration key",
  );

export type SafeConfigPrimitive = string | number | boolean | null;
export type SafeConfigValue = SafeConfigPrimitive | SafeConfigValue[] | { [key: string]: SafeConfigValue };

function makeSafeValueSchema(depth = 0): z.ZodType<SafeConfigValue> {
  if (depth >= 4) {
    return z.union([safeTextSchema, z.number().finite(), z.boolean(), z.null()]);
  }
  const child = makeSafeValueSchema(depth + 1);
  return z.union([
    safeTextSchema,
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(child).max(40),
    z.record(configKeySchema, child),
  ]);
}

export const safeConfigValueSchema = makeSafeValueSchema(0);
export const safeConfigRecordSchema = z.record(configKeySchema, safeConfigValueSchema);

export const websiteTemplateKeySchema = z.enum([
  "modern-premium",
  "luxury-private",
  "modern-global-academy",
  "premium-institution",
  "classic-academic",
  "cbse-academic",
  "icse-academic",
  "heritage-school",
  "creative-kindergarten",
  "playful-preschool",
  "little-learners",
  "montessori-inspired",
  "modern-minimal",
  "bold-contemporary",
  "science-technology",
  "future-learning",
  "residential-boarding",
  "sports-academy",
  "rural-community",
  "multi-branch-group",
]);
