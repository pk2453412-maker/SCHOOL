"use client";

import "@arclivo/website-builder/styles.css";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Circle,
  ExternalLink,
  Eye,
  FilePlus2,
  FolderKanban,
  Globe,
  Paintbrush,
  Rocket,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InlineAlert,
  Progress,
} from "@arclivo/ui";
import {
  ResponsivePreviewViewport,
  WebsiteRenderer,
} from "@arclivo/website-builder";
import type { WebsiteOverviewV2Data } from "@/server/school/school-website-v2.service";
import { WebsiteReleaseActions } from "./WebsiteReleaseActions";

const STATUS_BADGE_VARIANT: Record<string, "default" | "secondary" | "success" | "warning"> = {
  NOT_CREATED: "secondary",
  DRAFT: "warning",
  PUBLISHED: "success",
  UNPUBLISHED_CHANGES: "default",
  DOMAIN_PENDING: "warning",
};

function formatDateDisplay(iso: string | null): string {
  if (!iso) return "Not yet";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Not yet";
  return d.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function WebsiteOverviewDashboard({
  data,
  basePath,
}: {
  data: WebsiteOverviewV2Data;
  basePath: "/portal/website" | "/website";
}) {
  const [markingMobile, setMarkingMobile] = useState(false);
  const [mobileMarked, setMobileMarked] = useState(false);
  const [qualityFilter, setQualityFilter] = useState<"all" | "blocking" | "warning">("all");

  const domainsHref = "/portal/settings/domains";
  const resolveChecklistHref = (suffix: string) =>
    suffix === "__DOMAINS__" ? domainsHref : `${basePath}${suffix}`;

  const findings = (data.qualityReport?.findings ?? []).filter((f) =>
    qualityFilter === "all" ? true : f.severity === qualityFilter,
  );

  async function handleConfirmMobileReviewed() {
    setMarkingMobile(true);
    try {
      const res = await fetch("/api/v1/school/website/overview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark-mobile-reviewed" }),
      });
      if (res.ok) setMobileMarked(true);
    } finally {
      setMarkingMobile(false);
    }
  }

  return (
    <div className="space-y-6">
      {data.entitlements.readOnlyDueToBilling ? (
        <InlineAlert
          variant="warning"
          title="Subscription read-only status"
          description="Existing website content is preserved, but publishing new changes requires an active or trial subscription with website builder entitlement."
        />
      ) : null}

      {/* Onboarding Banner when website is not created or incomplete wizard exists */}
      {!data.hasWebsite ? (
        <Card className="border-primary/30 bg-gradient-to-br from-primary/5 via-card to-card">
          <CardContent className="flex flex-col gap-4 py-8 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2 max-w-2xl">
              <Badge variant="outline">Guided Website Setup</Badge>
              <h2 className="text-xl font-bold tracking-tight">
                Launch {data.schoolName}&apos;s official website in minutes
              </h2>
              <p className="text-sm text-muted-foreground">
                Our 7-step guided wizard auto-fills your school profile, lets you preview 20 school templates on desktop &amp; mobile, creates standard school pages, and prepares a safe draft without publishing prematurely.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`${basePath}/setup`}
                className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground shadow-xs transition hover:opacity-90"
              >
                <Sparkles className="size-4" aria-hidden="true" />
                {data.hasSavedWizard ? `Resume Setup (Step ${data.wizardStep ?? 1})` : "Start Guided Setup Wizard"}
              </Link>
              <Link
                href={`${basePath}/templates`}
                className="inline-flex h-10 items-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
              >
                Browse Templates
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Primary Website Operations Hero */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Live Thumbnail + Identity */}
        <Card className="lg:col-span-5 overflow-hidden">
          <div className="border-b border-border bg-muted/40 p-3">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-rose-400/80" />
                <span className="size-2.5 rounded-full bg-amber-400/80" />
                <span className="size-2.5 rounded-full bg-emerald-400/80" />
                <span className="ml-1 truncate font-mono text-[11px]">
                  {data.activeDomain ?? data.pendingDomain ?? "draft-preview.local"}
                </span>
              </div>
              <Badge variant={STATUS_BADGE_VARIANT[data.statusCode] ?? "secondary"}>
                {data.statusLabel}
              </Badge>
            </div>

            {data.draftSnapshot ? (
              <div className="pointer-events-none h-52 overflow-hidden rounded-lg border border-border bg-white">
                <ResponsivePreviewViewport
                  viewportWidthPx={1280}
                  viewportHeightPx={760}
                  zoom="fit"
                  mode="container"
                  className="p-0!"
                >
                  <WebsiteRenderer
                    snapshot={data.draftSnapshot}
                    schoolName={data.schoolName}
                    pageSlug=""
                    mode="preview"
                    activeBreakpoint="desktop"
                  />
                </ResponsivePreviewViewport>
              </div>
            ) : (
              <div className="flex h-52 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-background/60 p-4 text-center">
                <Globe className="mb-2 size-8 text-muted-foreground/60" aria-hidden="true" />
                <p className="text-sm font-medium">No pages drafted yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Start the Guided Setup Wizard to create your homepage and school pages.
                </p>
              </div>
            )}
          </div>

          <CardContent className="space-y-4 pt-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold">{data.websiteName}</h2>
                <p className="text-xs text-muted-foreground">
                  Template: <strong className="text-foreground">{data.templateName}</strong> (v{data.templateVersion})
                </p>
              </div>
              <Link
                href={`${basePath}/setup`}
                className="text-xs font-medium text-primary hover:underline"
              >
                {data.hasSavedWizard ? "Resume Setup Wizard" : "Run Setup Wizard"}
              </Link>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                href={`${basePath}/builder`}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
              >
                <Paintbrush className="size-3.5" aria-hidden="true" />
                Edit Website
              </Link>
              <Link
                href={`${basePath}/preview`}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted"
              >
                <Eye className="size-3.5" aria-hidden="true" />
                Preview
              </Link>
              <Link
                href={`${basePath}/publishing`}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted"
              >
                <Rocket className="size-3.5" aria-hidden="true" />
                Publish
              </Link>
              {data.liveUrl ? (
                <a
                  href={data.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-3 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                >
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                  View Live
                </a>
              ) : null}
            </div>
          </CardContent>
        </Card>

        {/* Key Operational Details & Quick Links */}
        <div className="space-y-4 lg:col-span-7">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">Pages Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold tabular-nums">{data.totalPages}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.publishedPages} published · {data.draftPages} draft
                  {data.entitlements.maxPages !== null ? ` · Max ${data.entitlements.maxPages}` : ""}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">Active Domain</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="truncate text-sm font-semibold">
                  {data.activeDomain ?? data.pendingDomain ?? "Not configured"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.activeDomain ? (
                    <span className="text-emerald-600 dark:text-emerald-400">SSL &amp; routing active</span>
                  ) : data.pendingDomain ? (
                    <Link href={domainsHref} className="text-amber-600 hover:underline dark:text-amber-400">
                      Verification pending →
                    </Link>
                  ) : (
                    <Link href={`${domainsHref}/connect`} className="text-primary hover:underline">
                      Connect custom domain →
                    </Link>
                  )}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">Timeline</CardTitle>
              </CardHeader>
              <CardContent className="space-y-0.5 text-xs">
                <p>
                  <span className="text-muted-foreground">Last edited:</span>{" "}
                  <strong>{formatDateDisplay(data.lastEditedAt)}</strong>
                </p>
                <p>
                  <span className="text-muted-foreground">Last published:</span>{" "}
                  <strong>{formatDateDisplay(data.lastPublishedAt)}</strong>
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Progress Meters */}
          <div className="grid gap-3 sm:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">Website Setup Progress</CardTitle>
                  <span className="text-sm font-bold tabular-nums text-primary">{data.setupProgressPct}%</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <Progress value={data.setupProgressPct} aria-label="Website setup completion" />
                <p className="text-xs text-muted-foreground">
                  {data.setupChecklist.filter((c) => c.completed).length} of {data.setupChecklist.length} launch milestones complete.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">SEO Configuration</CardTitle>
                  <span className="text-sm font-bold tabular-nums text-primary">{data.seoProgressPct}%</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <Progress value={data.seoProgressPct} aria-label="SEO configuration completion" />
                <p className="text-xs text-muted-foreground">
                  {data.pagesWithSeoCount} / {data.totalPages} pages have title &amp; meta description
                  {data.seoAuditScore !== null ? ` · Audit ${data.seoAuditScore}/100` : ""}.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Contextual Quick Actions */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Common Website Actions</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2">
              <Link
                href={`${basePath}/pages`}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted"
              >
                <FilePlus2 className="size-3.5" aria-hidden="true" />
                Add Page
              </Link>
              <Link
                href={`${basePath}/cms`}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted"
              >
                <FolderKanban className="size-3.5" aria-hidden="true" />
                Manage Content (CMS)
              </Link>
              <Link
                href={`${basePath}/media`}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted"
              >
                Media Library ({data.mediaCount})
              </Link>
              <Link
                href={`${basePath}/navigation`}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted"
              >
                Header &amp; Footer
              </Link>
              <Link
                href={`${basePath}/seo`}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted"
              >
                SEO Settings
              </Link>
            </CardContent>
          </Card>

          {/* Quick Release Actions */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Release Snapshot Controls</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <WebsiteReleaseActions
                endpoint="/api/v1/school/website/releases"
                latestDraftReleaseId={data.latestDraftReleaseId}
              />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Checklist + Quality Checker + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* 9-Item Setup Checklist */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
              Website Launch Checklist
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.setupChecklist.map((item) => {
              const isDone = item.completed || (item.id === "mobile" && mobileMarked);
              return (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-border/70 p-2.5 text-xs"
                >
                  <div className="flex items-start gap-2.5">
                    {isDone ? (
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    )}
                    <div>
                      <p className={`font-medium ${isDone ? "line-through text-muted-foreground" : "text-foreground"}`}>
                        {item.label}
                      </p>
                      <p className="text-[11px] text-muted-foreground">{item.description}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {item.id === "mobile" && !isDone ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={markingMobile}
                        onClick={() => void handleConfirmMobileReviewed()}
                      >
                        Mark done
                      </Button>
                    ) : null}
                    <Link
                      href={resolveChecklistHref(item.hrefSuffix)}
                      className="rounded border border-border px-2 py-1 text-[11px] font-medium hover:bg-muted"
                    >
                      {item.actionLabel}
                    </Link>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Integrated Website Quality Checker (Requirement 21) */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Activity className="size-4 text-primary" aria-hidden="true" />
                Website Quality Checker
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Live automated checks for missing images, alt text, broken internal links, metadata, and responsive readiness.
              </p>
            </div>
            <div className="flex items-center gap-1">
              {(["all", "blocking", "warning"] as const).map((f) => (
                <Button
                  key={f}
                  type="button"
                  size="sm"
                  variant={qualityFilter === f ? "primary" : "outline"}
                  onClick={() => setQualityFilter(f)}
                >
                  {f === "all" ? "All" : f === "blocking" ? "Blocking" : "Warnings"}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.qualityReport ? (
              <>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
                  <div className="rounded-lg border border-border p-2.5">
                    <p className="text-muted-foreground">Checks Passed</p>
                    <p className="text-lg font-bold text-emerald-600">
                      {data.qualityReport.passedChecks}/{data.qualityReport.totalChecksExecuted}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-2.5">
                    <p className="text-muted-foreground">Blocking</p>
                    <p className={`text-lg font-bold ${data.qualityReport.blockingCount > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                      {data.qualityReport.blockingCount}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-2.5">
                    <p className="text-muted-foreground">Warnings</p>
                    <p className={`text-lg font-bold ${data.qualityReport.warningCount > 0 ? "text-amber-600" : "text-emerald-600"}`}>
                      {data.qualityReport.warningCount}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-2.5">
                    <p className="text-muted-foreground">Contrast AA</p>
                    <p className={`text-lg font-bold ${data.qualityReport.contrastPassed ? "text-emerald-600" : "text-amber-600"}`}>
                      {data.qualityReport.contrastPassed ? "Pass" : "Review"}
                    </p>
                  </div>
                </div>

                {findings.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50/50 p-3 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                    <span>No quality issues detected for this filter.</span>
                  </div>
                ) : (
                  <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                    {findings.slice(0, 12).map((finding) => {
                      const targetHref = finding.pageId
                        ? `${basePath}/builder/${finding.pageId}${finding.sectionId ? `?section=${encodeURIComponent(finding.sectionId)}` : ""}`
                        : `${basePath}/builder`;
                      return (
                        <div
                          key={finding.id}
                          className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border p-2.5 text-xs"
                        >
                          <div className="space-y-0.5 max-w-lg">
                            <div className="flex items-center gap-1.5 font-semibold">
                              <AlertTriangle
                                className={`size-3.5 shrink-0 ${
                                  finding.severity === "blocking"
                                    ? "text-rose-600"
                                    : finding.severity === "warning"
                                      ? "text-amber-600"
                                      : "text-blue-600"
                                }`}
                                aria-hidden="true"
                              />
                              <span>{finding.title}</span>
                              <Badge variant="outline" className="text-[10px]">
                                {finding.category}
                              </Badge>
                            </div>
                            <p className="text-muted-foreground">{finding.message}</p>
                            <p className="text-[11px] text-muted-foreground/85">{finding.remediation}</p>
                          </div>
                          <Link
                            href={targetHref}
                            className="inline-flex h-7 shrink-0 items-center gap-1 rounded border border-border bg-background px-2.5 text-[11px] font-medium hover:bg-muted"
                          >
                            <Wrench className="size-3" aria-hidden="true" />
                            Fix in Builder
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                Create or initialize a website draft to run automated website quality checks.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Website Activity */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Website Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {data.recentActivity.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No recent website edits or publication actions recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-border/60 text-xs">
              {data.recentActivity.map((act) => (
                <div key={act.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="font-medium capitalize-first">{act.summary}</span>
                  <span className="text-muted-foreground">{formatDateDisplay(act.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
