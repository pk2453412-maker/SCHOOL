export interface ValidatedDeepLink {
  accepted: boolean;
  reason?: string;
  targetPath: string | null;
  inviteToken?: string;
}

const FORBIDDEN_PARAM_NAMES = new Set([
  "token",
  "access_token",
  "refresh_token",
  "jwt",
  "session",
  "secret",
  "password",
  "student_id",
  "marks",
]);

function getAllowedHosts(configuredPortalUrl: string): Set<string> {
  const hosts = new Set<string>(["portal.school.arclivolabs.com"]);
  try {
    hosts.add(new URL(configuredPortalUrl).host.toLowerCase());
  } catch {
    // Keep default verified host.
  }
  return hosts;
}

function isSafeSegment(segment: string): boolean {
  return /^[a-zA-Z0-9_-]{4,80}$/.test(segment);
}

/**
 * Validates incoming App Links / Universal Links / arclivoschool:// URLs.
 * Always rejects external domains and URLs attempting to transport access secrets.
 */
export function parseAndValidateDeepLink(
  rawUrl: string,
  configuredPortalUrl = "https://portal.school.arclivolabs.com",
): ValidatedDeepLink {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 512) {
    return { accepted: false, reason: "Invalid or oversized link.", targetPath: null };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { accepted: false, reason: "Malformed link URL.", targetPath: null };
  }

  const scheme = parsed.protocol.replace(/:$/, "").toLowerCase();
  if (scheme !== "https" && scheme !== "arclivoschool") {
    return { accepted: false, reason: "Unsupported deep-link protocol.", targetPath: null };
  }

  if (scheme === "https") {
    const allowedHosts = getAllowedHosts(configuredPortalUrl);
    if (!allowedHosts.has(parsed.host.toLowerCase())) {
      return { accepted: false, reason: "Unverified deep-link domain rejected.", targetPath: null };
    }
  }

  // Never permit secrets, tokens, or sensitive fields in deep-link query params
  for (const key of parsed.searchParams.keys()) {
    const lowerKey = key.toLowerCase();
    if (FORBIDDEN_PARAM_NAMES.has(lowerKey) && parsed.pathname !== "/invite") {
      return {
        accepted: false,
        reason: "Sensitive token parameter rejected from deep link.",
        targetPath: null,
      };
    }
  }

  const normalizedPath =
    scheme === "arclivoschool" && parsed.host
      ? `/${parsed.host}${parsed.pathname}`.replace(/\/+/g, "/")
      : parsed.pathname.replace(/\/+/g, "/");

  const segments = normalizedPath.split("/").filter(Boolean);

  if (segments[0] === "invite") {
    const code = parsed.searchParams.get("code") ?? parsed.searchParams.get("inviteToken") ?? segments[1];
    if (code && /^[a-zA-Z0-9._-]{8,160}$/.test(code)) {
      return {
        accepted: true,
        targetPath: `/(auth)/activate?code=${encodeURIComponent(code)}`,
        inviteToken: code,
      };
    }
    return { accepted: true, targetPath: "/(auth)/activate" };
  }

  if (segments[0] === "assignments" && segments[1] && isSafeSegment(segments[1])) {
    return { accepted: true, targetPath: `/(student)/homework/${segments[1]}` };
  }

  if (segments[0] === "student" && segments[1]) {
    if (segments[1] === "homework" && segments[2] && isSafeSegment(segments[2])) {
      return { accepted: true, targetPath: `/(student)/homework/${segments[2]}` };
    }
    if (segments[1] === "lessons" && segments[2] && isSafeSegment(segments[2])) {
      return { accepted: true, targetPath: `/(student)/lessons/${segments[2]}` };
    }
    if (segments[1] === "subjects" && segments[2] && isSafeSegment(segments[2])) {
      return { accepted: true, targetPath: `/(student)/subjects/${segments[2]}` };
    }
    if (segments[1] === "examinations") {
      return { accepted: true, targetPath: "/(student)/examinations" };
    }
    if (segments[1] === "results") {
      return { accepted: true, targetPath: "/(student)/results" };
    }
    if (segments[1] === "attendance") {
      return { accepted: true, targetPath: "/(student)/attendance" };
    }
    if (segments[1] === "timetable" || segments[1] === "calendar") {
      return { accepted: true, targetPath: "/(student)/calendar" };
    }
    if (segments[1] === "notices") {
      return { accepted: true, targetPath: "/(student)/notices" };
    }
    if (segments[1] === "documents" || segments[1] === "id-card" || segments[1] === "certificates") {
      return { accepted: true, targetPath: `/(student)/${segments[1]}` };
    }
  }

  if (segments[0] === "results") {
    return { accepted: true, targetPath: "/(student)/results" };
  }

  if (segments[0] === "payments") {
    return { accepted: true, targetPath: "/(parent)/payment-return" };
  }

  if (segments[0] === "notifications") {
    return { accepted: true, targetPath: "/(shared)/notifications" };
  }

  if (segments[0] === "meetings") {
    return { accepted: true, targetPath: "/(parent)/meetings" };
  }

  if (segments[0] === "mobile") {
    return { accepted: true, targetPath: "/(workspace)/select" };
  }

  return {
    accepted: false,
    reason: "Deep-link path is outside the allowed mobile route map.",
    targetPath: null,
  };
}
