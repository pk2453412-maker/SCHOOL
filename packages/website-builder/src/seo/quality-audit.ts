import type { ReleaseSnapshot } from "../schemas/page.schema";
import { normalizeWebsiteTheme } from "../themes/theme-compiler";
import { auditThemeContrast, type ContrastAuditIssue } from "../utils/contrast";
import { normalizePageSlug } from "../utils/safety";
import { runDeterministicSeoAudit, type SeoAuditReport } from "./auditing";

export type WebsiteQualityCategory =
  | "responsive"
  | "accessibility"
  | "seo"
  | "links"
  | "media";

export interface WebsiteQualityFinding {
  id: string;
  category: WebsiteQualityCategory;
  severity: "blocking" | "warning" | "info";
  title: string;
  message: string;
  remediation: string;
  pageId?: string;
  pageSlug?: string;
  sectionId?: string;
  viewportScope?: "mobile" | "tablet" | "desktop" | "all";
}

export interface WebsiteQualityReport {
  checkedAtIso: string;
  totalChecksExecuted: number;
  passedChecks: number;
  blockingCount: number;
  warningCount: number;
  infoCount: number;
  contrastPassed: boolean;
  contrastIssues: ContrastAuditIssue[];
  seoReport: SeoAuditReport;
  findings: WebsiteQualityFinding[];
}

export function auditWebsiteDocumentQuality(options: {
  snapshot: ReleaseSnapshot;
  canonicalHostname?: string | null;
  websitePublished?: boolean;
  allowSearchIndexing?: boolean;
  knownCmsSlugs?: readonly string[];
}): WebsiteQualityReport {
  const { snapshot } = options;
  const findings: WebsiteQualityFinding[] = [];
  let passedChecks = 0;
  let totalChecksExecuted = 0;

  const seoReport = runDeterministicSeoAudit({
    snapshot,
    canonicalHostname: options.canonicalHostname ?? null,
    websitePublished: Boolean(options.websitePublished),
    allowSearchIndexing: options.allowSearchIndexing,
    knownCmsSlugs: options.knownCmsSlugs,
  });

  const normalizedTheme = normalizeWebsiteTheme(snapshot.theme);
  const contrastAudit = auditThemeContrast(normalizedTheme);
  totalChecksExecuted += contrastAudit.issues.length;
  for (const issue of contrastAudit.issues) {
    if (issue.passed) {
      passedChecks += 1;
    } else {
      findings.push({
        id: `contrast-${issue.pair}`,
        category: "accessibility",
        severity: "warning",
        title: `Low color contrast (${issue.ratio}:1)`,
        message: `${issue.pair} has ratio ${issue.ratio}:1 (WCAG AA requires ${issue.requiredRatio}:1).`,
        remediation: "Adjust brand foreground/background colors in Theme Settings.",
        viewportScope: "all",
      });
    }
  }

  // Responsive navigation checks
  const topLevelNav = (snapshot.navigation ?? []).filter((item) => item.enabled !== false);
  totalChecksExecuted += 1;
  if (topLevelNav.length > 7) {
    findings.push({
      id: "responsive-nav-density",
      category: "responsive",
      severity: "warning",
      title: `Dense top navigation (${topLevelNav.length} items)`,
      message: "Top-level navigation exceeds 7 items and may wrap on 1024px/1280px screens.",
      remediation: "Group secondary links into dropdown submenus in Navigation Builder.",
      viewportScope: "desktop",
    });
  } else {
    passedChecks += 1;
  }

  const announcementText = snapshot.header.config.announcement ?? "";
  if (announcementText.length > 0) {
    totalChecksExecuted += 1;
    if (announcementText.length > 140) {
      findings.push({
        id: "responsive-long-announcement",
        category: "responsive",
        severity: "info",
        title: "Long header announcement bar",
        message: `Announcement text is ${announcementText.length} characters and wraps across multiple lines on 320px–390px viewports.`,
        remediation: "Keep top announcement messages concise (under 140 characters).",
        viewportScope: "mobile",
      });
    } else {
      passedChecks += 1;
    }
  }

  // Map SEO findings into actionable pageId/sectionId quality items
  const pageBySlug = new Map(
    snapshot.pages.map((p) => [normalizePageSlug(p.slug).slug, p]),
  );

  for (let i = 0; i < seoReport.findings.length; i += 1) {
    const f = seoReport.findings[i]!;
    const mappedPage = f.pageSlug ? pageBySlug.get(normalizePageSlug(f.pageSlug).slug) : undefined;
    findings.push({
      id: `seo-${f.code}-${i}`,
      category:
        f.category === "links"
          ? "links"
          : f.category === "media"
            ? "media"
            : f.category === "accessibility"
              ? "accessibility"
              : "seo",
      severity: f.severity,
      title: f.code.replace(/_/g, " "),
      message: f.message,
      remediation: f.remediation,
      pageId: mappedPage?.id,
      pageSlug: f.pageSlug,
      viewportScope: "all",
    });
  }
  totalChecksExecuted += seoReport.passedChecks + seoReport.findings.length;
  passedChecks += seoReport.passedChecks;

  // Section-level image alt text & empty container checks with direct section jumping
  for (const page of snapshot.pages) {
    const enabledSections = page.content.sections.filter((s) => s.enabled !== false);
    for (const sec of enabledSections) {
      const props = (sec.props ?? sec.config ?? {}) as Record<string, unknown>;
      const componentKey = sec.component ?? sec.componentId ?? "section";

      if (typeof props.imageAssetId === "string" && props.imageAssetId.length > 0) {
        totalChecksExecuted += 1;
        const alt = typeof props.imageAlt === "string" ? props.imageAlt.trim() : "";
        const mediaRecord = snapshot.media?.[props.imageAssetId];
        if (!alt && !mediaRecord?.alt?.trim()) {
          findings.push({
            id: `section-alt-${sec.id}`,
            category: "media",
            severity: "warning",
            title: `Missing image alt text (${componentKey})`,
            message: `Section on "${page.title}" references an image without descriptive alt text.`,
            remediation: "Set Image Alternative Text in section Content settings or Media Library.",
            pageId: page.id,
            pageSlug: page.slug,
            sectionId: sec.id,
            viewportScope: "all",
          });
        } else {
          passedChecks += 1;
        }
      }

      if (Array.isArray(props.items)) {
        totalChecksExecuted += 1;
        if (props.items.length === 0) {
          findings.push({
            id: `section-empty-${sec.id}`,
            category: "responsive",
            severity: "warning",
            title: `Empty list section (${componentKey})`,
            message: `Section "${componentKey}" on "${page.title}" has zero items configured.`,
            remediation: "Add items in Properties Inspector or hide this section before publishing.",
            pageId: page.id,
            pageSlug: page.slug,
            sectionId: sec.id,
            viewportScope: "all",
          });
        } else {
          passedChecks += 1;
        }
      }
    }
  }

  return {
    checkedAtIso: new Date().toISOString(),
    totalChecksExecuted,
    passedChecks,
    blockingCount: findings.filter((f) => f.severity === "blocking").length,
    warningCount: findings.filter((f) => f.severity === "warning").length,
    infoCount: findings.filter((f) => f.severity === "info").length,
    contrastPassed: contrastAudit.passed,
    contrastIssues: contrastAudit.issues,
    seoReport,
    findings,
  };
}
