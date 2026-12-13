import { isReservedPageSlug, isSafeExternalHttpsHref, isSafeInternalHref } from "../utils/safety";

export type RedirectStatusCode = 301 | 302 | 307 | 308;

export interface WebsiteRedirectRule {
  id: string;
  sourcePath: string;
  destination: string;
  statusCode: RedirectStatusCode;
  isEnabled: boolean;
  reason?: string | null;
}

export function normalizeRedirectPath(rawPath: string): string | null {
  const cleaned = rawPath.trim().split("?")[0] ?? "";
  const stripped = cleaned.replace(/^\/+|\/+$/g, "").toLowerCase();
  if (!stripped) return "/";
  if (stripped.includes("..") || stripped.includes("\\") || /[^a-z0-9/_-]/.test(stripped)) {
    return null;
  }
  return `/${stripped}`;
}

export function validateRedirectCandidate(input: {
  sourcePath: string;
  destination: string;
  statusCode: number;
  allowExternal?: boolean;
  existingRules?: readonly WebsiteRedirectRule[];
}): { valid: boolean; reason?: string; normalizedSource?: string; normalizedDestination?: string } {
  if (![301, 302, 307, 308].includes(input.statusCode)) {
    return { valid: false, reason: "Redirect status must be 301, 302, 307, or 308." };
  }

  const source = normalizeRedirectPath(input.sourcePath);
  if (!source || source === "/") {
    return { valid: false, reason: "Source path cannot be empty or the root homepage." };
  }
  if (isReservedPageSlug(source.slice(1))) {
    return { valid: false, reason: "Reserved platform/portal routes cannot be overridden with redirects." };
  }

  const destTrimmed = input.destination.trim();
  if (/javascript:|vbscript:|data:|\/\//i.test(destTrimmed.replace(/^https:\/\//i, ""))) {
    return { valid: false, reason: "Unsafe URL scheme or protocol-relative open redirect blocked." };
  }

  let normalizedDest = destTrimmed;
  if (isSafeInternalHref(destTrimmed)) {
    normalizedDest = destTrimmed.startsWith("#") ? `/${destTrimmed}` : destTrimmed.toLowerCase();
    if (normalizedDest === source) {
      return { valid: false, reason: "Self-referential redirect loop is not allowed." };
    }
  } else if (isSafeExternalHttpsHref(destTrimmed)) {
    if (!input.allowExternal) {
      return { valid: false, reason: "External redirects require explicit reviewed approval." };
    }
  } else {
    return { valid: false, reason: "Destination must be an internal school path or approved HTTPS URL." };
  }

  const rules = input.existingRules ?? [];
  const graph = new Map<string, string>();
  for (const r of rules) {
    if (!r.isEnabled) continue;
    const normS = normalizeRedirectPath(r.sourcePath);
    if (normS && r.destination.startsWith("/")) {
      graph.set(normS, r.destination.toLowerCase());
    }
  }
  if (normalizedDest.startsWith("/")) {
    graph.set(source, normalizedDest.split("?")[0]!.replace(/\/+$/, "") || "/");
  }

  // Detect cycle & > 3 hop chains
  for (const startNode of graph.keys()) {
    const visited = new Set<string>();
    let cursor: string | undefined = startNode;
    let hops = 0;
    while (cursor && graph.has(cursor)) {
      if (visited.has(cursor)) {
        return { valid: false, reason: `Redirect cycle detected involving "${cursor}".` };
      }
      visited.add(cursor);
      cursor = graph.get(cursor);
      hops += 1;
      if (hops > 3) {
        return { valid: false, reason: "Redirect chain exceeds maximum safe depth of 3 hops." };
      }
    }
  }

  return { valid: true, normalizedSource: source, normalizedDestination: normalizedDest };
}

export function matchActiveRedirect(
  requestPath: string,
  rules: readonly WebsiteRedirectRule[],
): WebsiteRedirectRule | null {
  const normalized = normalizeRedirectPath(requestPath);
  if (!normalized) return null;
  for (const rule of rules) {
    if (!rule.isEnabled) continue;
    if (normalizeRedirectPath(rule.sourcePath) === normalized) {
      return rule;
    }
  }
  return null;
}
