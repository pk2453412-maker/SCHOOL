const UNSAFE_TEXT_PATTERNS = [
  /[<>]/,
  /javascript\s*:/i,
  /vbscript\s*:/i,
  /data\s*:\s*text\/html/i,
  /\burl\s*\(/i,
  /\bexpression\s*\(/i,
];

export function isSafeText(value: string): boolean {
  return !UNSAFE_TEXT_PATTERNS.some((pattern) => pattern.test(value));
}

const INTERNAL_HREF_REGEX = /^\/(?!\/)[A-Za-z0-9/_-]*(?:\?[A-Za-z0-9_=&%-]*)?(?:#[A-Za-z0-9_-]+)?$/;
const FRAGMENT_HREF_REGEX = /^#[A-Za-z0-9_-]+$/;

export function isSafeInternalHref(href: string): boolean {
  return INTERNAL_HREF_REGEX.test(href) || FRAGMENT_HREF_REGEX.test(href);
}

export function isSafeExternalHttpsHref(href: string): boolean {
  try {
    const parsed = new URL(href);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function isSafeHref(href: string): boolean {
  return isSafeInternalHref(href) || isSafeExternalHttpsHref(href);
}

export function sanitizeHref(href: string | undefined | null, fallback = "/"): string {
  if (!href) return fallback;
  const trimmed = href.trim();
  return isSafeHref(trimmed) ? trimmed : fallback;
}

const RESERVED_PATH_PREFIXES = new Set([
  "api",
  "admin",
  "portal",
  "dev",
  "preview",
  "_next",
  "sites",
  "robots.txt",
  "sitemap.xml",
  "favicon.ico",
]);

export function isReservedPageSlug(rawSlug: string): boolean {
  const firstSegment = rawSlug
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .toLowerCase()
    .split("/")[0];
  return Boolean(firstSegment && RESERVED_PATH_PREFIXES.has(firstSegment));
}

export function normalizePageSlug(rawPath: string | readonly string[] | undefined): {
  slug: string;
  reserved: boolean;
  valid: boolean;
} {
  const joined = Array.isArray(rawPath) ? rawPath.join("/") : (rawPath ?? "");
  const trimmed = String(joined).trim().replace(/^\/+|\/+$/g, "");
  if (!trimmed || trimmed === "home") {
    return { slug: "", reserved: false, valid: true };
  }
  const lowered = trimmed.toLowerCase();
  if (lowered.includes("..") || lowered.includes("\\") || /[^a-z0-9/_-]/.test(lowered)) {
    return { slug: "", reserved: false, valid: false };
  }
  const segments = lowered.split("/").filter(Boolean);
  if (segments.length === 0 || segments.length > 5) {
    return { slug: "", reserved: false, valid: false };
  }
  if (RESERVED_PATH_PREFIXES.has(segments[0]!)) {
    return { slug: segments.join("/"), reserved: true, valid: false };
  }
  return { slug: segments.join("/"), reserved: false, valid: true };
}

const APPROVED_MAP_EMBED_HOSTS = new Set([
  "www.openstreetmap.org",
  "openstreetmap.org",
  "maps.google.com",
  "www.google.com",
]);

export function isSafeApprovedMapEmbedUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    if (!APPROVED_MAP_EMBED_HOSTS.has(parsed.hostname.toLowerCase())) return false;
    if (
      (parsed.hostname === "www.google.com" || parsed.hostname === "google.com") &&
      !parsed.pathname.startsWith("/maps/")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function isSafePosterOrMediaUrl(url: string): boolean {
  if (url.startsWith("/api/public/website-media/")) {
    return !/[<>"'`]/.test(url);
  }
  return isSafeExternalHttpsHref(url);
}
