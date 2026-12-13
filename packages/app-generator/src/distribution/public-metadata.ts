import { z } from "zod";

export const publicSchoolAppMetadataSchema = z.object({
  schoolName: z.string().min(1).max(200),
  applicationName: z.string().min(1).max(200),
  description: z.string().max(500).nullable(),
  logoUrl: z.string().url().nullable(),
  supportEmail: z.string().email().nullable(),
  supportPhone: z.string().max(40).nullable(),
  privacyPolicyUrl: z.string().url().nullable(),
  termsUrl: z.string().url().nullable(),
  android: z.object({
    available: z.boolean(),
    version: z.string().nullable(),
    sizeBytes: z.number().int().nonnegative().nullable(),
    downloadUrl: z.string().url().nullable(),
  }),
  iphone: z.object({
    available: z.boolean(),
    version: z.string().nullable(),
    installationUrl: z.string().url().nullable(),
  }),
}).strict();

export function safeApkFilename(applicationName: string, versionName: string): string {
  const base = applicationName.normalize("NFKD").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase();
  return `${base || "school-app"}-${versionName.replace(/[^0-9.]/g, "")}.apk`;
}
