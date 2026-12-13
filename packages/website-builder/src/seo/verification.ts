import { z } from "zod";

export const verificationInputSchema = z
  .object({
    provider: z.enum(["google", "bing"]),
    method: z.enum(["meta_tag", "dns_txt", "html_token"]),
    token: z
      .string()
      .trim()
      .min(8, "Verification token is too short")
      .max(128, "Verification token exceeds safe limit")
      .regex(/^[A-Za-z0-9._-]+$/, "Token may contain only letters, digits, dots, underscores, and hyphens"),
  })
  .strict();

export function buildVerificationMetaTags(
  records: ReadonlyArray<{ provider: string; method: string; verificationToken: string }>,
): Record<string, string> {
  const tags: Record<string, string> = {};
  for (const r of records) {
    if (r.method !== "meta_tag") continue;
    if (!/^[A-Za-z0-9._-]{8,128}$/.test(r.verificationToken)) continue;
    if (r.provider === "google") {
      tags["google-site-verification"] = r.verificationToken;
    } else if (r.provider === "bing") {
      tags["msvalidate.01"] = r.verificationToken;
    }
  }
  return tags;
}

export function buildDnsVerificationInstruction(provider: "google" | "bing", hostname: string, token: string): string {
  if (provider === "google") {
    return `Add TXT record on ${hostname}: google-site-verification=${token}`;
  }
  return `Add TXT record on ${hostname}: msvalidate=${token}`;
}
