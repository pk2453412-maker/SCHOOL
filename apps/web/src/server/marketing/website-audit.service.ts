import { lookup } from "node:dns/promises";
import {
  isPublicIpAddress,
  validateAuditTargetUrl,
} from "@/features/marketing/tools/website-audit/ssrf-guard";
import {
  analyzePublicHtmlDocument,
  type WebsiteAuditReport,
} from "@/features/marketing/tools/website-audit/html-analyzer";

const MAX_REDIRECTS = 3;
const MAX_BODY_BYTES = 1_500_000;
const REQUEST_TIMEOUT_MS = 5_500;
const MAX_CONCURRENT_AUDITS = 4;

let activeAuditsCount = 0;

export class WebsiteAuditError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: "INVALID_URL" | "SSRF_BLOCKED" | "CONCURRENCY_LIMIT" | "FETCH_UNAVAILABLE",
  ) {
    super(message);
    this.name = "WebsiteAuditError";
  }
}

export interface AuditNetworkDeps {
  resolveHostIps?: (hostname: string) => Promise<string[]>;
  fetchFn?: typeof fetch;
}

async function defaultResolveHostIps(hostname: string): Promise<string[]> {
  const results = await lookup(hostname, { all: true, verbatim: true });
  return results.map((entry) => entry.address);
}

async function resolveAndValidateTarget(
  rawUrl: string,
  resolveHostIps: (hostname: string) => Promise<string[]>,
): Promise<URL> {
  const urlCheck = validateAuditTargetUrl(rawUrl);
  if (!urlCheck.valid) {
    throw new WebsiteAuditError(urlCheck.reason, 400, "SSRF_BLOCKED");
  }

  const host = urlCheck.normalizedUrl.hostname.replace(/^\[|\]$/g, "");
  let resolvedIps: string[];
  try {
    resolvedIps = await resolveHostIps(host);
  } catch {
    throw new WebsiteAuditError(
      `Could not resolve public DNS address for "${host}". Check network connectivity or use the HTML Snippet Audit tab.`,
      422,
      "FETCH_UNAVAILABLE",
    );
  }

  if (resolvedIps.length === 0) {
    throw new WebsiteAuditError("No DNS addresses returned for target host.", 422, "FETCH_UNAVAILABLE");
  }

  for (const ip of resolvedIps) {
    if (!isPublicIpAddress(ip)) {
      throw new WebsiteAuditError(
        `Resolved target IP "${ip}" falls outside public Internet address ranges and was blocked by SSRF protections.`,
        403,
        "SSRF_BLOCKED",
      );
    }
  }

  return urlCheck.normalizedUrl;
}

async function readBoundedTextResponse(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) {
    return (await response.text()).slice(0, maxBytes);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: false });
  let total = 0;
  let text = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        text += decoder.decode(value.slice(0, Math.max(0, maxBytes - (total - value.byteLength))), {
          stream: false,
        });
        await reader.cancel();
        break;
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } catch {
    // Return partial captured text safely
  }

  return text;
}

export async function executeSafePublicWebsiteAudit(
  rawUrl: string,
  deps?: AuditNetworkDeps,
): Promise<WebsiteAuditReport> {
  if (activeAuditsCount >= MAX_CONCURRENT_AUDITS) {
    throw new WebsiteAuditError(
      "Too many concurrent audits running right now. Retry in a few seconds.",
      429,
      "CONCURRENCY_LIMIT",
    );
  }

  const resolveHostIps = deps?.resolveHostIps ?? defaultResolveHostIps;
  const fetchImpl = deps?.fetchFn ?? fetch;

  activeAuditsCount += 1;
  try {
    let currentUrl = await resolveAndValidateTarget(rawUrl, resolveHostIps);
    let response: Response | null = null;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const candidate = await fetchImpl(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: {
          "user-agent": "ArclivoPublicWebsiteHygieneCheck/1.0 (+https://arclivolabs.example/tools/website-audit)",
          accept: "text/html,application/xhtml+xml",
        },
      });

      if (candidate.status >= 300 && candidate.status < 400) {
        const location = candidate.headers.get("location");
        if (!location) {
          throw new WebsiteAuditError("Redirect response lacked Location header.", 502, "FETCH_UNAVAILABLE");
        }
        if (hop === MAX_REDIRECTS) {
          throw new WebsiteAuditError("Exceeded maximum redirect limit (3).", 400, "SSRF_BLOCKED");
        }
        const resolvedRedirect = new URL(location, currentUrl);
        currentUrl = await resolveAndValidateTarget(resolvedRedirect.toString(), resolveHostIps);
        continue;
      }

      response = candidate;
      break;
    }

    if (!response) {
      throw new WebsiteAuditError("Unable to obtain HTTP response from target.", 502, "FETCH_UNAVAILABLE");
    }

    const html = await readBoundedTextResponse(response, MAX_BODY_BYTES);

    // Bounded same-origin link hygiene check (up to 4 unique internal paths)
    const linkMatches = Array.from(html.matchAll(/<a[^>]+href=["']([^"'#]+)["']/gi))
      .map((m) => m[1] ?? "")
      .filter((href) => href.startsWith("/") && !href.startsWith("//"));
    const uniquePaths = Array.from(new Set(linkMatches)).slice(0, 4);
    const brokenLinks: string[] = [];

    for (const relPath of uniquePaths) {
      try {
        const targetLinkUrl = new URL(relPath, currentUrl.origin);
        if (targetLinkUrl.origin !== currentUrl.origin) continue;
        await resolveAndValidateTarget(targetLinkUrl.toString(), resolveHostIps);
        const linkRes = await fetchImpl(targetLinkUrl.toString(), {
          method: "HEAD",
          redirect: "manual",
          signal: AbortSignal.timeout(1500),
        });
        if (linkRes.status >= 400) {
          brokenLinks.push(`${relPath} (${linkRes.status})`);
        }
      } catch {
        // Ignore individual link check timeouts cleanly
      }
    }

    return analyzePublicHtmlDocument({
      mode: "LIVE_FETCH",
      testedTarget: currentUrl.toString(),
      isHttps: currentUrl.protocol === "https:",
      httpStatus: response.status,
      html,
      brokenLinksChecked:
        uniquePaths.length > 0
          ? { checked: uniquePaths.length, broken: brokenLinks }
          : null,
    });
  } catch (err) {
    if (err instanceof WebsiteAuditError) {
      throw err;
    }
    throw new WebsiteAuditError(
      "Could not reach target host within timeout or network constraints. You may inspect your site HTML directly using the HTML Snippet option below.",
      502,
      "FETCH_UNAVAILABLE",
    );
  } finally {
    activeAuditsCount = Math.max(0, activeAuditsCount - 1);
  }
}
