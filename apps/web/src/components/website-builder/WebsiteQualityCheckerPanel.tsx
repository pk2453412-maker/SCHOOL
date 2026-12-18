"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, ExternalLink, ShieldAlert } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import type { WebsiteQualityFinding, WebsiteQualityReport } from "@arclivo/website-builder";

export function WebsiteQualityCheckerPanel({
  report,
  basePath,
  title = "Website Quality & Readiness Checker",
  description = "Checks for missing images, broken links, missing page metadata, heading structure, alt text, and configuration readiness.",
}: {
  report: WebsiteQualityReport | null | undefined;
  basePath: "/website" | "/portal/website";
  title?: string;
  description?: string;
}) {
  if (!report) {
    return (
      <Card>
        <CardContent className="py-6 text-xs text-muted-foreground">
          Quality check data will appear once your school website draft pages are initialized.
        </CardContent>
      </Card>
    );
  }

  const findings: readonly WebsiteQualityFinding[] = report.findings ?? [];
  const blocking = findings.filter((i) => i.severity === "blocking");
  const warnings = findings.filter((i) => i.severity !== "blocking");
  const score = Math.round((report.passedChecks / Math.max(1, report.totalChecksExecuted)) * 100);
  const passed = report.blockingCount === 0;

  return (
    <Card data-testid="website-quality-checker-panel">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            {blocking.length === 0 && warnings.length === 0 ? (
              <CheckCircle2 size={17} className="text-emerald-600" aria-hidden="true" />
            ) : blocking.length > 0 ? (
              <ShieldAlert size={17} className="text-destructive" aria-hidden="true" />
            ) : (
              <AlertTriangle size={17} className="text-amber-600" aria-hidden="true" />
            )}
            {title}
          </CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={passed ? "success" : "destructive"}>
            Score {score}/100
          </Badge>
          <Badge variant={blocking.length > 0 ? "destructive" : "outline"}>
            {blocking.length} Blocker{blocking.length === 1 ? "" : "s"}
          </Badge>
          <Badge variant={warnings.length > 0 ? "warning" : "outline"}>
            {warnings.length} Warning{warnings.length === 1 ? "" : "s"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 text-xs">
        {findings.length === 0 ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
            All {report.totalChecksExecuted} structural, SEO, media, and link checks passed ({report.seoReport.passedChecks} SEO checks verified).
          </div>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {findings.map((issue, idx) => {
              const isBlocking = issue.severity === "blocking";
              const targetHref = issue.pageId
                ? `${basePath}/builder/${issue.pageId}${issue.sectionId ? `?section=${encodeURIComponent(issue.sectionId)}` : ""}`
                : issue.category === "seo"
                  ? `${basePath}/seo/pages`
                  : `${basePath}/builder`;

              return (
                <div
                  key={`${issue.id}-${idx}`}
                  className={`flex flex-wrap items-start justify-between gap-2 rounded-lg border p-2.5 ${
                    isBlocking
                      ? "border-destructive/40 bg-destructive/5"
                      : "border-amber-300/60 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20"
                  }`}
                >
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                      <Badge variant={isBlocking ? "destructive" : "warning"} className="text-[10px]">
                        {issue.category}
                      </Badge>
                      <span>{issue.pageSlug ?? "Global Settings"} — {issue.title}</span>
                    </div>
                    <p className="text-muted-foreground">{issue.message}</p>
                  </div>
                  <Link
                    href={targetHref}
                    className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-[11px] font-medium hover:bg-muted"
                  >
                    Fix in Builder
                    <ExternalLink size={11} aria-hidden="true" />
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
