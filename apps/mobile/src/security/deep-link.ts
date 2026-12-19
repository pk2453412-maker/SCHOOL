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
  activeRole?: "PARENT" | "TEACHER" | "STUDENT" | "SCHOOL_ADMIN" | "PRINCIPAL" | "LEADERSHIP" | "EMPLOYEE" | "ADMIN",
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
  if (scheme !== "https" && scheme !== "arclivoschool" && scheme !== "arclivo") {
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
    (scheme === "arclivoschool" || scheme === "arclivo") && parsed.host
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
    return {
      accepted: true,
      targetPath: activeRole === "TEACHER" ? "/(teacher)/meetings" : "/(parent)/meetings",
    };
  }

  if (segments[0] === "parent") {
    const sub = segments[1];
    if (sub === "payments" || sub === "fees") return { accepted: true, targetPath: "/(parent)/fees" };
    if (sub === "meetings") return { accepted: true, targetPath: "/(parent)/meetings" };
    if (sub === "leave") return { accepted: true, targetPath: "/(parent)/leave" };
    if (sub === "attendance") return { accepted: true, targetPath: "/(parent)/attendance" };
    if (sub === "homework") {
      return {
        accepted: true,
        targetPath: segments[2] && isSafeSegment(segments[2]) ? `/(parent)/homework/${segments[2]}` : "/(parent)/homework",
      };
    }
    if (sub === "results" || sub === "examinations") {
      return { accepted: true, targetPath: "/(parent)/examinations" };
    }
    if (sub === "messages" || sub === "communication") {
      return { accepted: true, targetPath: "/(parent)/messages" };
    }
    if (sub === "documents") return { accepted: true, targetPath: "/(parent)/documents" };
    return { accepted: true, targetPath: "/(parent)" };
  }

  if (segments[0] === "teacher") {
    const sub = segments[1];
    if (sub === "meetings") return { accepted: true, targetPath: "/(teacher)/meetings" };
    if (sub === "attendance") return { accepted: true, targetPath: "/(teacher)/attendance" };
    if (sub === "homework") {
      return {
        accepted: true,
        targetPath: segments[2] && isSafeSegment(segments[2]) ? `/(teacher)/homework/${segments[2]}` : "/(teacher)/homework",
      };
    }
    if (sub === "marks") return { accepted: true, targetPath: "/(teacher)/marks" };
    if (sub === "tasks") return { accepted: true, targetPath: "/(teacher)/tasks" };
    if (sub === "messages" || sub === "communication") return { accepted: true, targetPath: "/(teacher)/messages" };
    return { accepted: true, targetPath: "/(teacher)" };
  }

  if (segments[0] === "portal") {
    if (segments[1] === "parent") {
      if (segments[2] === "payments" || segments[2] === "fees") {
        return { accepted: true, targetPath: "/(parent)/fees" };
      }
      if (segments[2] === "meetings") {
        return { accepted: true, targetPath: "/(parent)/meetings" };
      }
      return { accepted: true, targetPath: "/(parent)" };
    }
    if (segments[1] === "teacher") {
      if (segments[2] === "meetings") {
        return { accepted: true, targetPath: "/(teacher)/meetings" };
      }
      return { accepted: true, targetPath: "/(teacher)" };
    }
    if (segments[1] === "account" && segments[2] === "requests") {
      return { accepted: true, targetPath: "/(shared)/requests" };
    }
    if (segments[1] === "staff" && segments[2] === "requests") {
      return { accepted: true, targetPath: "/(shared)/requests" };
    }
    if (segments[1] === "communication") {
      if (activeRole === "PARENT") return { accepted: true, targetPath: "/(parent)/messages" };
      if (activeRole === "TEACHER") return { accepted: true, targetPath: "/(teacher)/messages" };
      if (activeRole === "STUDENT") return { accepted: true, targetPath: "/(student)/notices" };
    }
    if (segments[1] === "examinations" && segments[2] === "results") {
      if (activeRole === "PARENT") return { accepted: true, targetPath: "/(parent)/examinations" };
      if (activeRole === "TEACHER") return { accepted: true, targetPath: "/(teacher)/examinations" };
      if (activeRole === "STUDENT") return { accepted: true, targetPath: "/(student)/results" };
    }
    if (segments[1] === "attendance") {
      if (activeRole === "PARENT") return { accepted: true, targetPath: "/(parent)/attendance" };
      if (activeRole === "TEACHER") return { accepted: true, targetPath: "/(teacher)/attendance" };
      if (activeRole === "STUDENT") return { accepted: true, targetPath: "/(student)/attendance" };
      if (activeRole === "EMPLOYEE") return { accepted: true, targetPath: "/(employee)/attendance" };
    }
    if (segments[1] === "leave") {
      if (activeRole === "PARENT") return { accepted: true, targetPath: "/(parent)/leave" };
      if (activeRole === "TEACHER" || activeRole === "EMPLOYEE") return { accepted: true, targetPath: "/(employee)/leave" };
      if (activeRole === "STUDENT") return { accepted: true, targetPath: "/(student)/leave" };
    }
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

export function mapDeepLinkToRoute(
  rawUrl: string,
  activeRole?: "PARENT" | "TEACHER" | "STUDENT" | "SCHOOL_ADMIN" | "PRINCIPAL" | "LEADERSHIP" | "EMPLOYEE" | "ADMIN",
): string | null {
  const result = parseAndValidateDeepLink(rawUrl, undefined, activeRole);
  return result.accepted ? result.targetPath : null;
}
