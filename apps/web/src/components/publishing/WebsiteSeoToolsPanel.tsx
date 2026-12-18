"use client";

import Link from "next/link";
import { CheckCircle2, FileCode2, Globe, Search, Share2 } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import type { WebsiteQualityFinding, WebsiteQualityReport } from "@arclivo/website-builder";

export function WebsiteSeoToolsPanel({
  mode,
  baseRoutePrefix,
  primaryHostname,
  websiteName,
  defaultDescription,
  seoPages,
  qualityReport,
  robotsTxtPreview,
  allowIndexing = true,
}: {
  mode: string;
  baseRoutePrefix: string;
  primaryHostname: string | null;
  websiteName: string;
  defaultDescription: string;
  seoPages: Array<{ id: string; title: string; slug: string; seoTitle: string | null; seoDescription: string | null }>;
  qualityReport?: WebsiteQualityReport | null;
  robotsTxtPreview?: string | null;
  allowIndexing?: boolean;
}) {
  const hostDisplay = primaryHostname || "your-school-domain.edu";
  const pagesWithTitle = seoPages.filter((p) => Boolean(p.seoTitle?.trim())).length;
  const pagesWithDesc = seoPages.filter((p) => Boolean(p.seoDescription?.trim())).length;

  // Duplicate title detection across configured pages
  const titleCounts = new Map<string, number>();
  for (const p of seoPages) {
    const t = (p.seoTitle || p.title || "").trim().toLowerCase();
    if (t) titleCounts.set(t, (titleCounts.get(t) ?? 0) + 1);
  }
  const duplicateTitles = [...titleCounts.entries()].filter(([, cnt]) => cnt > 1).map(([t]) => t);

  const seoLinkIssues: WebsiteQualityFinding[] = (qualityReport?.findings ?? []).filter(
    (i: WebsiteQualityFinding) =>
      i.category === "links" ||
      i.category === "seo" ||
      i.category === "media" ||
      i.category === "accessibility",
  );

  const checklist = [
    {
      label: "All pages have unique SEO titles",
      ok: seoPages.length > 0 && pagesWithTitle === seoPages.length && duplicateTitles.length === 0,
      detail:
        duplicateTitles.length > 0
          ? `Duplicate title(s): ${duplicateTitles.join(", ")}`
          : `${pagesWithTitle}/${seoPages.length} pages configured`,
    },
    {
      label: "All pages have meta descriptions",
      ok: seoPages.length > 0 && pagesWithDesc === seoPages.length,
      detail: `${pagesWithDesc}/${seoPages.length} pages configured`,
    },
    {
      label: "No broken internal links detected",
      ok: !seoLinkIssues.some((i: WebsiteQualityFinding) => i.category === "links"),
      detail: seoLinkIssues.some((i: WebsiteQualityFinding) => i.category === "links")
        ? `${seoLinkIssues.filter((i: WebsiteQualityFinding) => i.category === "links").length} link warning(s)`
        : "Internal page links valid",
    },
    {
      label: "Heading hierarchy (H1) & image alt text verified",
      ok: !seoLinkIssues.some(
        (i: WebsiteQualityFinding) => i.category === "accessibility" || i.category === "media",
      ),
      detail: seoLinkIssues.some(
        (i: WebsiteQualityFinding) => i.category === "accessibility" || i.category === "media",
      )
        ? `${seoLinkIssues.filter((i: WebsiteQualityFinding) => i.category === "accessibility" || i.category === "media").length} heading/alt check item(s)`
        : "Clean structure",
    },
  ];
  const passedCount = checklist.filter((c) => c.ok).length;
  const explainableScore = Math.round((passedCount / checklist.length) * 100);

  const subTabs = [
    { id: "seo", label: "Global SEO & Sitemap", href: `${baseRoutePrefix}/seo` },
    { id: "seo-pages", label: "Page-by-Page SEO", href: `${baseRoutePrefix}/seo/pages` },
    { id: "seo-audit", label: "Technical Audit & Links", href: `${baseRoutePrefix}/seo/audit` },
    { id: "seo-redirects", label: "URL Redirects", href: `${baseRoutePrefix}/seo/redirects` },
    { id: "seo-verification", label: "Search Console", href: `${baseRoutePrefix}/seo/verification` },
  ];

  return (
    <div className="space-y-4">
      <nav aria-label="SEO tool sections" className="flex flex-wrap gap-1.5">
        {subTabs.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              mode === t.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Google Search + Social Preview */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Search size={16} aria-hidden="true" />
              Search Result &amp; Social Sharing Preview
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              How your school homepage typically appears when shared on Google Search or social links.
            </p>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-background p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                <Globe size={12} aria-hidden="true" />
                <span>https://{hostDisplay}</span>
              </div>
              <div className="text-sm font-semibold text-blue-700 dark:text-blue-400 line-clamp-1">
                {seoPages[0]?.seoTitle || websiteName}
              </div>
              <p className="text-xs text-muted-foreground line-clamp-2">
                {seoPages[0]?.seoDescription || defaultDescription || "Official website of the school community — academics, admissions, notices, and campus life."}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-background p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                <Share2 size={12} aria-hidden="true" />
                OpenGraph Social Card Preview
              </div>
              <div className="text-sm font-semibold line-clamp-1">
                {seoPages[0]?.seoTitle || websiteName}
              </div>
              <p className="text-xs text-muted-foreground line-clamp-2">
                {defaultDescription || "Explore admissions, faculty highlights, and campus notices."}
              </p>
              <div className="text-[11px] font-mono text-muted-foreground">{hostDisplay}</div>
            </div>
          </CardContent>
        </Card>

        {/* Explainable SEO Readiness Score */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">SEO Readiness Checklist</CardTitle>
              <Badge variant={explainableScore >= 75 ? "success" : "warning"}>
                {explainableScore}/100
              </Badge>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Checks technical metadata, headings, alt text, and internal links. Does not represent actual Google ranking or search traffic.
            </p>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {checklist.map((item) => (
              <div key={item.label} className="flex items-start gap-2">
                <CheckCircle2
                  size={14}
                  className={item.ok ? "mt-0.5 shrink-0 text-emerald-600" : "mt-0.5 shrink-0 text-amber-500"}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="font-medium text-foreground">{item.label}</div>
                  <div className="text-[11px] text-muted-foreground">{item.detail}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {robotsTxtPreview && mode === "seo" ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <FileCode2 size={14} aria-hidden="true" />
              Robots.txt Configuration ({allowIndexing ? "Search Indexing Allowed When Published" : "Search Indexing Disabled"})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="rounded-lg border border-border bg-muted/30 p-3 text-xs font-mono overflow-x-auto">
              {robotsTxtPreview}
            </pre>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
