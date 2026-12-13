import { normalizeCanonicalHostname } from "./canonical";

export interface RobotsTxtOptions {
  canonicalHostname: string | null;
  websitePublished: boolean;
  allowSearchIndexing?: boolean;
  environment?: string;
  protocol?: "https" | "http";
  extraDisallowPaths?: readonly string[];
}

const DEFAULT_PRIVATE_DISALLOWS = [
  "/api/",
  "/admin/",
  "/portal/",
  "/preview/",
  "/apply",
  "/_next/",
] as const;

export function generateSchoolRobotsTxt(input: RobotsTxtOptions): string {
  const host = normalizeCanonicalHostname(input.canonicalHostname);
  const envFromRuntime = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.NODE_ENV;
  const env = input.environment ?? envFromRuntime ?? "production";
  const allowIndex =
    input.websitePublished && input.allowSearchIndexing !== false && env !== "staging";

  if (!allowIndex) {
    return [
      "User-agent: *",
      "Disallow: /",
      "",
    ].join("\n");
  }

  const lines = ["User-agent: *", "Allow: /"];
  const extraSafe = (input.extraDisallowPaths ?? [])
    .map((p) => p.trim())
    .filter((p) => p.startsWith("/") && !p.includes("\n") && !p.includes("\r"));

  for (const path of new Set([...DEFAULT_PRIVATE_DISALLOWS, ...extraSafe])) {
    lines.push(`Disallow: ${path}`);
  }

  if (host) {
    lines.push(`Sitemap: ${input.protocol ?? "https"}://${host}/sitemap.xml`);
  }

  return `${lines.join("\n")}\n`;
}
