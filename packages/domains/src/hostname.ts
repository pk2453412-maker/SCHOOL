import { isIP } from "node:net";
import { domainToASCII } from "node:url";
import { z } from "zod";

export const reservedPlatformLabels = [
  "admin",
  "portal",
  "api",
  "www",
  "mail",
  "smtp",
  "support",
  "billing",
  "auth",
  "status",
  "assets",
  "static",
  "cdn",
  "monitoring",
  "database",
  "redis",
] as const;

export function normalizeHostname(input: string): string {
  if (typeof input !== "string" || input.length > 253) {
    throw new TypeError("Hostname must be a string no longer than 253 characters");
  }
  if (/^(https?|wss?):\/\//i.test(input) || /[\/?#@]/.test(input) || input.includes(":")) {
    throw new TypeError("Enter a hostname only, without protocol, path, user information, port, or query");
  }
  let ascii: string;
  try {
    ascii = domainToASCII(input.trim().replace(/\.$/, "")).toLowerCase();
  } catch {
    throw new TypeError("Hostname contains invalid internationalized domain characters");
  }
  if (!ascii || ascii.length > 253 || ascii.includes("*") || isIP(ascii) !== 0) {
    throw new TypeError("A valid public DNS hostname is required");
  }
  const labels = ascii.split(".");
  if (
    labels.length < 2 ||
    labels.some((label) =>
      label.length < 1 ||
      label.length > 63 ||
      !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label),
    )
  ) {
    throw new TypeError("A valid DNS hostname is required");
  }
  return ascii;
}

export function assertNotReservedPlatformHostname(
  hostname: string,
  platformDomains: readonly string[],
  reservedLabels: readonly string[] = reservedPlatformLabels,
): string {
  const normalized = normalizeHostname(hostname);
  for (const platformDomain of platformDomains) {
    const platform = normalizeHostname(platformDomain);
    if (normalized === platform || normalized.endsWith(`.${platform}`)) {
      throw new Error("Hostname is reserved for the platform");
    }
  }
  const firstLabel = normalized.split(".")[0];
  if (reservedLabels.includes(firstLabel)) {
    throw new Error("Hostname uses a reserved platform label");
  }
  return normalized;
}

export const domainConnectInputSchema = z.object({
  hostname: z.string().trim().min(3).max(253),
  redirectToPrimary: z.boolean().default(false),
}).strict();
