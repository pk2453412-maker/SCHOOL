import { z } from "zod";

const timezoneSchema = z.string().trim().min(1).max(64).refine((value) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
});

export const schoolSettingsSchema = z
  .object({
    assistantHiddenTopics: z
      .array(z.enum(["admissions", "fees", "contact", "hours", "notices"]))
      .max(5)
      .optional(),
    regional: z
      .object({
        timezone: timezoneSchema.optional(),
        language: z.string().trim().min(2).max(16).optional(),
        currency: z.string().trim().regex(/^[A-Z]{3}$/).optional(),
      })
      .strict()
      .optional(),
    notifications: z
      .object({
        email: z.boolean().optional(),
        sms: z.boolean().optional(),
        push: z.boolean().optional(),
      })
      .strict()
      .optional(),
    documentStudio: z
      .object({
        primaryColorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
        secondaryColorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
        accentColorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
        signatoryName: z.string().trim().max(120).optional(),
        signatoryTitle: z.string().trim().max(120).optional(),
        signatureFileAssetId: z.uuid().nullable().optional(),
        sealFileAssetId: z.uuid().nullable().optional(),
        defaultIdCardTemplateId: z.string().trim().max(80).optional(),
        defaultCertificateTemplates: z.record(z.string().max(48), z.string().max(80)).optional(),
      })
      .strict()
      .optional(),
    websitePortal: z
      .object({
        mobileReviewedAt: z.string().max(64).nullable().optional(),
        wizardState: z
          .record(
            z.string().max(64),
            z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(z.string())]),
          )
          .nullable()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
