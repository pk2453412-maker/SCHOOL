import { z } from "zod";
import { APPLICATION_FEATURE_KEYS } from "../types/white-label";

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Use a six-digit hexadecimal color.");

export const safeAssetKeySchema = z
  .string()
  .trim()
  .min(3)
  .max(500)
  .regex(/^app-assets\/[a-f0-9-]{36}\/[a-f0-9-]{36}\/[a-zA-Z0-9._-]+$/, "Invalid storage asset key.")
  .refine((val) => !val.includes(".."), "Path traversal is not permitted.");

export const safePlainText = (minLen: number, maxLen: number) =>
  z
    .string()
    .trim()
    .min(minLen)
    .max(maxLen)
    .refine(
      (value) => !/(<script|javascript:|onerror\s*=|onload\s*=|<\/?style)/i.test(value),
      "Unsafe markup or script content is not permitted.",
    );

export const applicationFeatureKeySchema = z.enum(APPLICATION_FEATURE_KEYS);

export const schoolApplicationCreateSchema = z
  .object({
    schoolId: z.string().uuid(),
    applicationName: safePlainText(2, 200),
    shortName: safePlainText(2, 32),
    description: safePlainText(0, 500).optional(),
    applicationVersion: z.string().trim().regex(/^\d+\.\d+\.\d+$/).default("1.0.0"),
    androidPackage: z
      .string()
      .trim()
      .regex(
        /^com\.arclivolabs\.school\.[a-z][a-z0-9]{1,50}$/,
        "Android package must use the reserved com.arclivolabs.school namespace.",
      )
      .max(255)
      .optional(),
    primaryColor: hexColorSchema.default("#4F46E5"),
    secondaryColor: hexColorSchema.default("#818CF8"),
    backgroundColor: hexColorSchema.default("#FFFFFF"),
    darkThemeEnabled: z.boolean().default(true),
    supportEmail: z.string().trim().email().max(254).optional(),
    supportPhone: safePlainText(4, 40).optional(),
    features: z.array(applicationFeatureKeySchema).max(15).default([]),
  })
  .strict();

export const schoolApplicationPatchSchema = z
  .object({
    applicationName: safePlainText(2, 200).optional(),
    shortName: safePlainText(2, 32).optional(),
    description: safePlainText(0, 500).nullable().optional(),
    primaryColor: hexColorSchema.optional(),
    secondaryColor: hexColorSchema.optional(),
    backgroundColor: hexColorSchema.optional(),
    darkThemeEnabled: z.boolean().optional(),
    supportEmail: z.string().trim().email().max(254).nullable().optional(),
    supportPhone: safePlainText(4, 40).nullable().optional(),
  })
  .strict();

export const applicationBrandingUpdateSchema = z
  .object({
    primaryColor: hexColorSchema.optional(),
    secondaryColor: hexColorSchema.optional(),
    backgroundColor: hexColorSchema.optional(),
    darkThemeEnabled: z.boolean().optional(),
    supportEmail: z.string().trim().email().max(254).nullable().optional(),
    supportPhone: safePlainText(4, 40).nullable().optional(),
    generateDefaultAssets: z.boolean().default(true),
    logoAssetKey: safeAssetKeySchema.nullable().optional(),
    androidIconAssetKey: safeAssetKeySchema.nullable().optional(),
    adaptiveIconAssetKey: safeAssetKeySchema.nullable().optional(),
    notificationIconAssetKey: safeAssetKeySchema.nullable().optional(),
    iphoneIconAssetKey: safeAssetKeySchema.nullable().optional(),
    splashAssetKey: safeAssetKeySchema.nullable().optional(),
    loginBackgroundAssetKey: safeAssetKeySchema.nullable().optional(),
  })
  .strict();

export const applicationFeaturesUpdateSchema = z
  .object({
    features: z
      .array(
        z
          .object({
            featureKey: applicationFeatureKeySchema,
            enabled: z.boolean(),
          })
          .strict(),
      )
      .min(1)
      .max(15),
  })
  .strict();

export const applicationConfigurationUpdateSchema = z
  .object({
    apiBaseUrl: z.string().trim().url().max(500).optional(),
    applicationVersion: z.string().trim().regex(/^\d+\.\d+\.\d+$/).optional(),
    incrementVersionCode: z.boolean().default(false),
    masterSourceVersion: safePlainText(1, 80).optional(),
  })
  .strict();

export const androidBuildTriggerSchema = z
  .object({
    idempotencyKey: z.string().trim().min(8).max(120).optional(),
    bumpVersionName: z.string().trim().regex(/^\d+\.\d+\.\d+$/).optional(),
    incrementVersionCode: z.boolean().optional(),
    reason: safePlainText(2, 300).optional(),
  })
  .strict();

export const signingKeyProvisionSchema = z
  .object({
    provider: z.enum(["LOCAL_VPS", "HSM_REFERENCE"]).default("LOCAL_VPS"),
    rotate: z.boolean().default(false),
    ownershipConfirmed: z.literal(true),
    reason: safePlainText(4, 300).optional(),
  })
  .strict();
