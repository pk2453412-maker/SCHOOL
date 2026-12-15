export type AuditCheckStatus = "PASS" | "FAIL" | "WARN" | "UNAVAILABLE";

export interface WebsiteAuditCheckResult {
  id: string;
  label: string;
  status: AuditCheckStatus;
  measuredDetail: string;
  recommendation: string;
}

export interface WebsiteAuditReport {
  mode: "LIVE_FETCH" | "HTML_SNIPPET";
  testedTarget: string;
  testedAtIso: string;
  httpStatus?: number;
  summaryCounts: {
    pass: number;
    warn: number;
    fail: number;
    unavailable: number;
  };
  checks: WebsiteAuditCheckResult[];
  limitationsNote: string;
}

function decodeBasicText(str: string): string {
  return str
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function analyzePublicHtmlDocument(input: {
  mode: "LIVE_FETCH" | "HTML_SNIPPET";
  testedTarget: string;
  isHttps?: boolean;
  httpStatus?: number;
  html: string;
  brokenLinksChecked?: { checked: number; broken: readonly string[] } | null;
}): WebsiteAuditReport {
  const html = input.html.slice(0, 1_500_000);
  const checks: WebsiteAuditCheckResult[] = [];

  // 1. HTTPS Availability
  if (input.mode === "LIVE_FETCH") {
    checks.push({
      id: "https",
      label: "HTTPS Transport Security",
      status: input.isHttps ? "PASS" : "FAIL",
      measuredDetail: input.isHttps
        ? "Target resolved over HTTPS."
        : "Target served over unencrypted HTTP.",
      recommendation: input.isHttps
        ? "Keep valid TLS certificate renewal active."
        : "Enable HTTPS with automatic HTTP-to-HTTPS redirect.",
    });
    checks.push({
      id: "http-status",
      label: "HTTP Response Availability",
      status:
        input.httpStatus && input.httpStatus >= 200 && input.httpStatus < 400
          ? "PASS"
          : "FAIL",
      measuredDetail: `HTTP ${input.httpStatus ?? "Unknown"} returned on initial document fetch.`,
      recommendation: "Ensure public entry pages return HTTP 200 OK.",
    });
  } else {
    checks.push({
      id: "https",
      label: "HTTPS & HTTP Status",
      status: "UNAVAILABLE",
      measuredDetail: "Offline HTML snippet inspection cannot verify live TLS headers.",
      recommendation: "Run live URL check from a connected server host to confirm HTTPS headers.",
    });
  }

  // 2. Title tag
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const titleText = titleMatch ? decodeBasicText(titleMatch[1]!) : "";
  checks.push({
    id: "title",
    label: "Document <title> Metadata",
    status: !titleText
      ? "FAIL"
      : titleText.length >= 10 && titleText.length <= 70
        ? "PASS"
        : "WARN",
    measuredDetail: titleText
      ? `Found title (${titleText.length} chars): "${titleText.slice(0, 80)}"`
      : "No <title> element found.",
    recommendation: "Provide a concise institutional page title between 15 and 65 characters.",
  });

  // 3. Meta Description
  const descMatch =
    /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i.exec(html) ??
    /<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i.exec(html);
  const descText = descMatch ? descMatch[1]!.trim() : "";
  checks.push({
    id: "meta-description",
    label: "Meta Description",
    status: !descText ? "WARN" : descText.length >= 40 ? "PASS" : "WARN",
    measuredDetail: descText
      ? `Meta description found (${descText.length} chars).`
      : "Missing <meta name=\"description\"> tag.",
    recommendation: "Add a clear summary for parents searching your school name.",
  });

  // 4. Mobile Viewport
  const hasViewport = /<meta[^>]+name=["']viewport["']/i.test(html);
  checks.push({
    id: "mobile-viewport",
    label: "Mobile Viewport Configuration",
    status: hasViewport ? "PASS" : "FAIL",
    measuredDetail: hasViewport
      ? "Responsive <meta name=\"viewport\"> declaration present."
      : "No mobile viewport meta tag detected.",
    recommendation: "Include width=device-width, initial-scale=1 for legible phone layouts.",
  });

  // 5. Heading Structure
  const h1Matches = html.match(/<h1[\s>]/gi) ?? [];
  checks.push({
    id: "headings",
    label: "Primary <h1> Heading Structure",
    status:
      h1Matches.length === 1 ? "PASS" : h1Matches.length === 0 ? "FAIL" : "WARN",
    measuredDetail: `Detected ${h1Matches.length} <h1> element(s) in HTML markup.`,
    recommendation: "Use exactly one <h1> landmark heading per public page followed by <h2>/<h3>.",
  });

  // 6. Image Alt Text
  const imgTags = html.match(/<img\b[^>]*>/gi) ?? [];
  const missingAlt = imgTags.filter((tag) => !/\balt\s*=\s*["'][^"']*["']/i.test(tag)).length;
  checks.push({
    id: "image-alt",
    label: "Image Alternative Text (alt)",
    status:
      imgTags.length === 0
        ? "PASS"
        : missingAlt === 0
          ? "PASS"
          : "WARN",
    measuredDetail:
      imgTags.length === 0
        ? "No <img> tags found in document HTML."
        : `${imgTags.length - missingAlt} of ${imgTags.length} <img> elements include an alt attribute.`,
    recommendation: "Provide descriptive alt attributes on campus photographs and empty alt=\"\" on decorative images.",
  });

  // 7. HTML Lang Attribute
  const hasLang = /<html[^>]+lang=["'][^"']+["']/i.test(html);
  checks.push({
    id: "html-lang",
    label: "Accessible Document Language (lang)",
    status: hasLang ? "PASS" : "WARN",
    measuredDetail: hasLang
      ? "<html lang=\"...\"> attribute present."
      : "No lang attribute found on <html>.",
    recommendation: "Declare lang=\"en\" or lang=\"hi\" so screen readers select proper pronunciation.",
  });

  // 8. Same-origin bounded link verification
  if (input.brokenLinksChecked) {
    checks.push({
      id: "same-origin-links",
      label: "Bounded Same-Origin Link Check",
      status: input.brokenLinksChecked.broken.length === 0 ? "PASS" : "WARN",
      measuredDetail:
        input.brokenLinksChecked.broken.length === 0
          ? `Checked ${input.brokenLinksChecked.checked} same-origin navigation link(s); zero broken links detected.`
          : `Detected ${input.brokenLinksChecked.broken.length} failing link(s) across ${input.brokenLinksChecked.checked} checked.`,
      recommendation: "Repair 404 internal links on admission or circular navigation items.",
    });
  } else {
    checks.push({
      id: "same-origin-links",
      label: "Bounded Same-Origin Link Check",
      status: "UNAVAILABLE",
      measuredDetail: "Bounded link crawl runs only when live URL fetching reaches the origin host.",
      recommendation: "Verify public admission links in a connected browser check.",
    });
  }

  // 9. Honest Performance Disclosure
  checks.push({
    id: "performance-telemetry",
    label: "Core Web Vitals & Search Ranking",
    status: "UNAVAILABLE",
    measuredDetail:
      "Browser runtime timing (LCP/INP/CLS) and external search index ranking are unavailable from lightweight HTTP HTML inspection.",
    recommendation: "Inspect rendered Lighthouse timings directly in Chrome DevTools when staging.",
  });

  return {
    mode: input.mode,
    testedTarget: input.testedTarget,
    testedAtIso: new Date().toISOString(),
    httpStatus: input.httpStatus,
    summaryCounts: {
      pass: checks.filter((c) => c.status === "PASS").length,
      warn: checks.filter((c) => c.status === "WARN").length,
      fail: checks.filter((c) => c.status === "FAIL").length,
      unavailable: checks.filter((c) => c.status === "UNAVAILABLE").length,
    },
    checks,
    limitationsNote:
      "Lightweight structural hygiene inspection only. Does not represent full penetration security testing, legal WCAG certification, or Google Search ranking telemetry.",
  };
}
