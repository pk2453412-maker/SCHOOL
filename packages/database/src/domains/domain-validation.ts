import { isIP } from "node:net";
import { domainToASCII } from "node:url";
import { z } from "zod";

const reservedHostnames = [
  "localhost",
  "test",
  "invalid",
  "example",
  "example.com",
  "example.net",
  "example.org",
];

const domainInputSchema = z
  .object({
    hostname: z.string().trim().min(1).max(253),
    type: z.enum(["PLATFORM_SUBDOMAIN", "CUSTOM"]),
  })
  .strict();

export function normalizeHostname(
  input: string,
  options: { allowReservedHostnames?: boolean } = {},
): string {
  const hostname = domainToASCII(input.trim().replace(/\.$/, "")).toLowerCase();
  if (
    !hostname ||
    hostname.length > 253 ||
    hostname.includes("*") ||
    hostname.includes(":") ||
    isIP(hostname) !== 0
  ) {
    throw new Error("A valid DNS hostname is required");
  }

  const labels = hostname.split(".");
  if (
    (labels.length < 2 && options.allowReservedHostnames !== true) ||
    labels.some(
      (label) =>
        label.length < 1 ||
        label.length > 63 ||
        !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label),
    )
  ) {
    throw new Error("A valid DNS hostname is required");
  }

  const isReserved =
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    reservedHostnames.some(
      (reserved) => hostname === reserved || hostname.endsWith(`.${reserved}`),
    );
  if (isReserved && !options.allowReservedHostnames) {
    throw new Error("The requested hostname is reserved");
  }

  return hostname;
}

export function validateDomainRegistration(
  input: unknown,
  platformDomain: string,
  options: { allowReservedPlatformDomain?: boolean } = {},
) {
  const parsed = domainInputSchema.parse(input);
  const allowReservedPlatformDomain =
    options.allowReservedPlatformDomain === true && process.env.NODE_ENV !== "production";
  const platformHostname = normalizeHostname(platformDomain, {
    allowReservedHostnames: allowReservedPlatformDomain,
  });
  const hostname = normalizeHostname(parsed.hostname, {
    allowReservedHostnames:
      parsed.type === "PLATFORM_SUBDOMAIN" &&
      allowReservedPlatformDomain,
  });

  if (parsed.type === "PLATFORM_SUBDOMAIN") {
    const prefix = `.${platformHostname}`;
    if (!hostname.endsWith(prefix)) {
      throw new Error("Platform subdomains must use the configured platform domain");
    }
    const subdomain = hostname.slice(0, -prefix.length);
    if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(subdomain)) {
      throw new Error("Platform subdomains must contain exactly one valid school slug");
    }
  } else if (hostname === platformHostname || hostname.endsWith(`.${platformHostname}`)) {
    throw new Error("Custom domains cannot use the platform domain");
  }

  return { hostname, type: parsed.type };
}
