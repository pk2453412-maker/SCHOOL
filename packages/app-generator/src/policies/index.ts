import { z } from "zod";

export const versionUpdatePolicySchema = z
  .object({
    platform: z.enum(["ANDROID", "IPHONE_PWA"]).default("ANDROID"),
    minimumSupportedVersionCode: z.number().int().min(1).max(2_100_000_000),
    policy: z.enum(["OPTIONAL", "REQUIRED", "BLOCKED"]),
  })
  .strict();

export type VersionUpdatePolicyInput = z.infer<typeof versionUpdatePolicySchema>;
