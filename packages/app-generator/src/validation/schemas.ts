import { z } from "zod";

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Use a six-digit hexadecimal color.");

export const applicationFeatureKeySchema = z.enum([
  "student",
  "parent",
  "teacher",
  "employee",
  "admin",
  "attendance",
  "fees",
  "examinations",
  "homework",
  "lms",
  "transport",
  "library",
  "hostel",
  "notifications",
  "communication",
]);

export const schoolApplicationCreateSchema = z
  .object({
    schoolId: z.string().uuid(),
    applicationName: z.string().trim().min(2).max(200),
    shortName: z.string().trim().min(2).max(32),
    description: z.string().trim().max(500).optional(),
    applicationVersion: z.string().trim().regex(/^\d+\.\d+\.\d+$/).default("1.0.0"),
    androidPackage: z
      .string()
      .trim()
      .regex(/^com\.arclivolabs\.school\.[a-z0-9]+$/, "Android package must use the reserved com.arclivolabs.school namespace.")
      .max(255)
      .optional(),
    primaryColor: hexColorSchema.default("#4F46E5"),
    secondaryColor: hexColorSchema.default("#818CF8"),
    backgroundColor: hexColorSchema.default("#FFFFFF"),
    darkThemeEnabled: z.boolean().default(true),
    features: z.array(applicationFeatureKeySchema).max(15).default([]),
  })
  .strict();

export const schoolApplicationPatchSchema = z
  .object({
    applicationName: z.string().trim().min(2).max(200).optional(),
    shortName: z.string().trim().min(2).max(32).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    primaryColor: hexColorSchema.optional(),
    secondaryColor: hexColorSchema.optional(),
    backgroundColor: hexColorSchema.optional(),
    darkThemeEnabled: z.boolean().optional(),
    supportEmail: z.string().email().nullable().optional(),
    supportPhone: z.string().trim().max(40).nullable().optional(),
  })
  .strict();
