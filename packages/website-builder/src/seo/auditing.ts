import type { ReleaseSnapshot } from "../schemas/page.schema";
import { normalizePageSlug } from "../utils/safety";
import { normalizeCanonicalHostname } from "./canonical";
import { validateRedirectCandidate, type WebsiteRedirectRule } from "./redirects";

export type SeoAuditSeverity = "blocking" | "warning" | "info";
export type SeoAuditCategory =
  | "metadata"
  | "technical"
  | "content"
  | "links"
  | "accessibility"
  | "media";

export interface SeoAuditFinding {
  category: SeoAuditCategory;
  severity: SeoAuditSeverity;
  code: string;
  pageSlug?: string;
  message: string;
  remediation: string;
}

export interface SeoAuditCategoryScore {
  category: SeoAuditCategory;
  earned: number;
  possible: number;
  applicableChecks: number;
}

export interface SeoAuditReport {
  score: number;
  categoryScores: Record<SeoAuditCategory, SeoAuditCategoryScore>;
  blockingErrors: number;
  warningsCount: number;
  passedChecks: number;
  findings: SeoAuditFinding[];
}

export function isSsrfSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host.endsWith(".invalid") ||
      host.includes(":") // Reject literal IPv6 loopback/ULA directly
    ) {
      return false;
    }
    const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const a = Number(ipv4[1]);
      const b = Number(ipv4[2]);
      if (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        a >= 224
      ) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function extractInternalLinksFromSnapshot(snapshot: ReleaseSnapshot): Array<{ sourceSlug: string; targetHref: string }> {
  const links: Array<{ sourceSlug: string; targetHref: string }> = [];
  for (const nav of snapshot.navigation ?? []) {
    if (nav.enabled !== false && nav.href.startsWith("/")) {
      links.push({ sourceSlug: "_navigation", targetHref: nav.href });
    }
    for (const child of nav.children ?? []) {
      if (child.enabled !== false && child.href.startsWith("/")) {
        links.push({ sourceSlug: "_navigation", targetHref: child.href });
      }
    }
  }
  for (const page of snapshot.pages) {
    for (const sec of page.content.sections) {
      const props = sec.props ?? sec.config ?? {};
      const scanValue = (val: unknown) => {
        if (!val) return;
        if (Array.isArray(val)) {
          for (const entry of val) scanValue(entry);
          return;
        }
        if (typeof val === "object") {
          for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
            if ((k === "href" || k === "ctaHref") && typeof v === "string" && v.startsWith("/")) {
              links.push({ sourceSlug: page.slug || "home", targetHref: v });
            } else {
              scanValue(v);
            }
          }
        }
      };
      scanValue(props);
    }
  }
  return links;
}

const KNOWN_PUBLIC_CMS_PREFIXES = new Set([
  "about", "principal-message", "director-message", "management", "teachers",
  "academics", "curriculum", "admissions", "apply", "fee-structure",
  "facilities", "infrastructure", "gallery", "videos", "events", "notices",
  "achievements", "calendar", "downloads", "mandatory-disclosure", "careers",
  "alumni", "contact", "privacy-policy", "login",
]);

export function runDeterministicSeoAudit(input: {
  snapshot: ReleaseSnapshot;
  canonicalHostname: string | null;
  websitePublished: boolean;
  allowSearchIndexing?: boolean;
  redirects?: readonly WebsiteRedirectRule[];
  knownCmsSlugs?: readonly string[];
}): SeoAuditReport {
  const findings: SeoAuditFinding[] = [];
  let passedChecks = 0;

  const weights: Record<SeoAuditCategory, number> = {
    metadata: 20,
    technical: 25,
    content: 20,
    links: 15,
    accessibility: 10,
    media: 10,
  };
  const deductions: Record<SeoAuditCategory, number> = {
    metadata: 0,
    technical: 0,
    content: 0,
    links: 0,
    accessibility: 0,
    media: 0,
  };

  const seenTitles = new Map<string, string>();
  const seenDescs = new Map<string, string>();
  const pageSlugs = new Set(input.snapshot.pages.map((p) => normalizePageSlug(p.slug).slug));
  const extraKnown = new Set((input.knownCmsSlugs ?? []).map((s) => s.replace(/^\/+|\/+$/g, "").toLowerCase()));

  // 1. Metadata checks (20 pts)
  for (const page of input.snapshot.pages) {
    const slugLabel = page.slug || "/";
    if (!page.seoTitle?.trim()) {
      deductions.metadata += 4;
      findings.push({
        category: "metadata",
        severity: "warning",
        code: "MISSING_SEO_TITLE",
        pageSlug: slugLabel,
        message: `Page "${page.title}" has no explicit SEO title configured.`,
        remediation: "Set a concise unique SEO title in Page SEO settings.",
      });
    } else {
      const normalized = page.seoTitle.trim().toLowerCase();
      if (seenTitles.has(normalized)) {
        deductions.metadata += 4;
        findings.push({
          category: "metadata",
          severity: "warning",
          code: "DUPLICATE_SEO_TITLE",
          pageSlug: slugLabel,
          message: `SEO title matches "${seenTitles.get(normalized)}".`,
          remediation: "Differentiate page titles to avoid duplicate snippets.",
        });
      } else {
        seenTitles.set(normalized, slugLabel);
        passedChecks += 1;
      }
    }

    if (!page.seoDescription?.trim()) {
      deductions.metadata += 3;
      findings.push({
        category: "metadata",
        severity: "info",
        code: "MISSING_META_DESCRIPTION",
        pageSlug: slugLabel,
        message: `Page "${page.title}" does not set a meta description.`,
        remediation: "Add a summary description explaining the page content.",
      });
    } else {
      const desc = page.seoDescription.trim().toLowerCase();
      if (seenDescs.has(desc)) {
        deductions.metadata += 3;
        findings.push({
          category: "metadata",
          severity: "warning",
          code: "DUPLICATE_META_DESCRIPTION",
          pageSlug: slugLabel,
          message: `Meta description duplicates "${seenDescs.get(desc)}".`,
          remediation: "Write an independent description for each page.",
        });
      } else {
        seenDescs.set(desc, slugLabel);
        passedChecks += 1;
      }
    }
  }

  // 2. Technical SEO (25 pts)
  const validHost = normalizeCanonicalHostname(input.canonicalHostname);
  if (!validHost) {
    deductions.technical += 10;
    findings.push({
      category: "technical",
      severity: "warning",
      code: "NO_VERIFIED_CANONICAL_DOMAIN",
      message: "No verified primary canonical domain is attached yet.",
      remediation: "Verify a primary custom domain or tenant subdomain for canonical URLs and sitemaps.",
    });
  } else {
    passedChecks += 1;
  }

  if (input.websitePublished && input.allowSearchIndexing === false) {
    findings.push({
      category: "technical",
      severity: "info",
      code: "SEARCH_INDEXING_DISABLED",
      message: "Search indexing is turned off (robots disallows crawling).",
      remediation: "Enable search indexing once the school website is ready for search engines.",
    });
  } else {
    passedChecks += 1;
  }

  for (const r of input.redirects ?? []) {
    if (!r.isEnabled) continue;
    const check = validateRedirectCandidate({
      sourcePath: r.sourcePath,
      destination: r.destination,
      statusCode: r.statusCode,
      allowExternal: true,
      existingRules: input.redirects,
    });
    if (!check.valid) {
      deductions.technical += 12;
      findings.push({
        category: "technical",
        severity: "blocking",
        code: "INVALID_REDIRECT_CHAIN_OR_LOOP",
        pageSlug: r.sourcePath,
        message: check.reason ?? "Redirect rule conflict detected.",
        remediation: "Resolve circular or unsafe redirect target before publishing.",
      });
    }
  }

  // 3. Content Structure & 5. Accessibility (20 pts + 10 pts)
  for (const page of input.snapshot.pages) {
    const enabledSections = page.content.sections.filter((s) => s.enabled !== false);
    if (enabledSections.length === 0) {
      deductions.content += 8;
      findings.push({
        category: "content",
        severity: "warning",
        code: "EMPTY_PAGE_SECTIONS",
        pageSlug: page.slug || "/",
        message: `Page "${page.title}" has no enabled content sections.`,
        remediation: "Add or enable at least one content section.",
      });
    } else {
      const hasHeading = enabledSections.some((s) => {
        const p = s.props ?? s.config ?? {};
        return typeof p.heading === "string" && p.heading.trim().length > 0;
      });
      if (!hasHeading) {
        deductions.accessibility += 4;
        findings.push({
          category: "accessibility",
          severity: "warning",
          code: "MISSING_PRIMARY_HEADING",
          pageSlug: page.slug || "/",
          message: `Page "${page.title}" lacks an explicit section heading.`,
          remediation: "Configure a primary heading in the top hero or intro section.",
        });
      } else {
        passedChecks += 1;
      }
    }
  }

  // 4. Links & Navigation (15 pts)
  const internalLinks = extractInternalLinksFromSnapshot(input.snapshot);
  for (const link of internalLinks) {
    const cleanTarget = link.targetHref.split(/[?#]/)[0]!.replace(/^\/+|\/+$/g, "").toLowerCase();
    const firstSeg = cleanTarget.split("/")[0] ?? "";
    const resolved =
      cleanTarget === "" ||
      pageSlugs.has(cleanTarget) ||
      KNOWN_PUBLIC_CMS_PREFIXES.has(cleanTarget) ||
      KNOWN_PUBLIC_CMS_PREFIXES.has(firstSeg) ||
      extraKnown.has(cleanTarget);
    if (!resolved) {
      deductions.links += 5;
      findings.push({
        category: "links",
        severity: "warning",
        code: "UNRESOLVED_INTERNAL_LINK",
        pageSlug: link.sourceSlug,
        message: `Link "${link.targetHref}" on "${link.sourceSlug}" does not match a configured page or known route.`,
        remediation: "Create the target page, add an approved redirect, or update navigation link.",
      });
    } else {
      passedChecks += 1;
    }
  }

  // 6. Media & Social Configuration (10 pts)
  const mediaValues = Object.values(input.snapshot.media ?? {});
  for (const asset of mediaValues) {
    if (!asset.alt?.trim()) {
      deductions.accessibility += 3;
      deductions.media += 3;
      findings.push({
        category: "media",
        severity: "warning",
        code: "MISSING_IMAGE_ALT_TEXT",
        message: `Image asset ${asset.assetId} lacks descriptive alternative text.`,
        remediation: "Add meaningful alt text in Media Library.",
      });
    } else {
      passedChecks += 1;
    }
    if (asset.approvedForPublic === false) {
      deductions.media += 10;
      findings.push({
        category: "media",
        severity: "blocking",
        code: "UNAPPROVED_PUBLIC_MEDIA",
        message: `Image asset ${asset.assetId} is not approved for public delivery.`,
        remediation: "Replace with an approved asset or verify consent.",
      });
    }
  }

  const categoryScores = {} as Record<SeoAuditCategory, SeoAuditCategoryScore>;
  let total = 0;
  (Object.keys(weights) as SeoAuditCategory[]).forEach((cat) => {
    const possible = weights[cat];
    const earned = Math.max(0, possible - deductions[cat]);
    total += earned;
    categoryScores[cat] = {
      category: cat,
      earned,
      possible,
      applicableChecks: Math.max(1, passedChecks),
    };
  });

  return {
    score: Math.max(0, Math.min(100, total)),
    categoryScores,
    blockingErrors: findings.filter((f) => f.severity === "blocking").length,
    warningsCount: findings.filter((f) => f.severity === "warning").length,
    passedChecks,
    findings,
  };
}
