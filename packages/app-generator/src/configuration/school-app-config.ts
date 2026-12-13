import { z } from "zod";

export const schoolAppConfigSchema = z
  .object({
    schoolId: z.string().uuid(),
    applicationId: z.string().uuid(),
    appName: z.string().min(2).max(200),
    shortName: z.string().min(2).max(32),
    androidPackage: z
      .string()
      .regex(/^com\.arclivolabs\.school\.[a-z0-9]+$/),
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    versionCode: z.number().int().min(1),
    primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    secondaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    backgroundColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    apiBaseUrl: z.url(),
    startUrl: z.string().startsWith("/"),
    features: z.array(z.string()).max(15),
    schoolCode: z.string().optional(),
    schoolName: z.string().optional(),
  })
  .strict();

export type SchoolAppConfig = z.infer<typeof schoolAppConfigSchema>;
