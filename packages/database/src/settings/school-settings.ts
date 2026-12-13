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
  })
  .strict();
