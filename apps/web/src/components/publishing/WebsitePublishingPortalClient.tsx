"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  formatReleaseVersionLabel,
  type AggregatedAnalyticsSummary,
  type ReleaseComparisonDiff,
  type ReleaseValidationReport,
  type SeoAuditReport,
  type WebsiteQualityReport,
  type WebsiteRedirectRule,
} from "@arclivo/website-builder";
import {
  PublicationApprovalPanel,
  PublicationDashboard,
  RedirectManager,
  ReleaseComparison,
  ReleaseHistoryTable,
  RollbackDialog,
  SchedulePublicationDialog,
  SEOAuditDashboard,
  SEOEditor,
  SitemapPreview,
  VerificationSettings,
  type PublicationTimelineEvent,
  type ReleaseHistoryRow,
} from "@arclivo/website-builder/publishing-ui";
import { WebsiteQualityCheckerPanel } from "@/components/website-builder/WebsiteQualityCheckerPanel";
import { WebsiteAnalyticsStudio, type EnrichedWebsiteAnalyticsData } from "@/components/publishing/WebsiteAnalyticsStudio";
import { WebsiteSeoToolsPanel } from "@/components/publishing/WebsiteSeoToolsPanel";

export type PublishingPortalMode =
  | "publishing"
  | "versions"
  | "version-detail"
  | "seo"
  | "seo-pages"
  | "seo-audit"
  | "seo-redirects"
  | "seo-verification"
  | "analytics";

export interface PublishingPortalClientProps {
  mode: PublishingPortalMode;
  websiteId: string;
  websiteName: string;
  schoolName: string;
  publicationStatus: string;
  primaryHostname: string | null;
  currentUserId: string;
  baseRoutePrefix: string;
  releases?: ReleaseHistoryRow[];
  activeRelease?: ReleaseHistoryRow | null;
  candidateRelease?: ReleaseHistoryRow | null;
  selectedRelease?: ReleaseHistoryRow | null;
  comparison?: ReleaseComparisonDiff | null;
  events?: PublicationTimelineEvent[];
  latestHealth?: {
    releaseActivated: boolean;
    routingAvailable: boolean;
    httpsVerified: boolean;
    healthChecksOk: boolean;
    checkedAt?: string | null;
    activeReleaseLabel?: string | null;
    primaryHostname?: string | null;
  } | null;
  submittedByUserId?: string | null;
  seoSettings?: Record<string, unknown> | null;
  seoPages?: Array<{ id: string; title: string; slug: string; seoTitle: string | null; seoDescription: string | null }>;
  sitemapXmlPreview?: string;
  robotsTxtPreview?: string;
  qualityReport?: WebsiteQualityReport | null;
  draftDiff?: ReleaseComparisonDiff | null;
  redirects?: WebsiteRedirectRule[];
  verifications?: Array<{ id: string; provider: string; method: string; verificationToken: string; status: string }>;
  latestAuditReport?: SeoAuditReport | null;
  analyticsSummary?: AggregatedAnalyticsSummary;
  analyticsEnabled?: boolean;
  enrichedAnalytics?: EnrichedWebsiteAnalyticsData;
}

async function callPublishingApi(url: string, method: "POST" | "PATCH", payload?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: payload !== undefined ? JSON.stringify(payload) : undefined,
  });
  const body = (await res.json().catch(() => ({}))) as {
    data?: unknown;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(body.error?.message ?? `Request failed (${res.status})`);
  }
  return body.data;
}

export function WebsitePublishingPortalClient(props: PublishingPortalClientProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [validationReport, setValidationReport] = useState<ReleaseValidationReport | null>(null);
  const [auditReport, setAuditReport] = useState<SeoAuditReport | null>(props.latestAuditReport ?? null);
  const [rollbackTarget, setRollbackTarget] = useState<ReleaseHistoryRow | null>(null);
  const [selectedPageId, setSelectedPageId] = useState(props.seoPages?.[0]?.id ?? "");

  async function runAction(successText: string, fn: () => Promise<void>) {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await fn();
      setStatusMessage(successText);
      router.refresh();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Operation failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {errorMessage ? (
        <div role="alert" className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          {errorMessage}
        </div>
      ) : null}
      {statusMessage ? (
        <div role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          {statusMessage}
        </div>
      ) : null}

      {props.mode === "publishing" ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">Pre-Publish Review &amp; Draft Changes</h3>
                <p className="text-muted-foreground">
                  Draft edits stay isolated from visitors until you create and publish an immutable release snapshot.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded border px-2 py-0.5 font-medium">
                  Domain: {props.primaryHostname ? `${props.primaryHostname} (Configured)` : "Domain configuration pending"}
                </span>
                <Link
                  href={`${props.baseRoutePrefix}/domains`}
                  className="rounded border border-border px-2.5 py-1 font-medium hover:bg-muted"
                >
                  Manage Domains
                </Link>
              </div>
            </div>

            {props.draftDiff ? (
              <div className="grid gap-2 sm:grid-cols-4 rounded-lg border border-border bg-muted/20 p-3">
                <div>
                  <span className="font-semibold text-emerald-700">Added pages:</span>{" "}
                  {props.draftDiff.addedPages.length > 0 ? props.draftDiff.addedPages.join(", ") : "None"}
                </div>
                <div>
                  <span className="font-semibold text-blue-700">Changed pages:</span>{" "}
                  {props.draftDiff.changedPages.length > 0 ? props.draftDiff.changedPages.join(", ") : "None"}
                </div>
                <div>
                  <span className="font-semibold text-amber-700">Removed pages:</span>{" "}
                  {props.draftDiff.removedPages.length > 0 ? props.draftDiff.removedPages.join(", ") : "None"}
                </div>
                <div>
                  <span className="font-semibold">Global settings changed:</span>{" "}
                  {[
                    props.draftDiff.themeChanged ? "Theme" : null,
                    props.draftDiff.headerChanged ? "Header" : null,
                    props.draftDiff.footerChanged ? "Footer" : null,
                    props.draftDiff.navigationChanged ? "Menu" : null,
                  ]
                    .filter(Boolean)
                    .join(", ") || "None"}
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground">
                Initial publication: all draft pages and settings will become Live Version 1 once published.
              </p>
            )}
          </div>

          {props.qualityReport ? (
            <WebsiteQualityCheckerPanel
              report={props.qualityReport}
              basePath={props.baseRoutePrefix as "/website" | "/portal/website"}
              title="Pre-Publish Quality & Blockers Check"
            />
          ) : null}

          <PublicationDashboard
            websiteName={props.websiteName}
            publicationStatus={props.publicationStatus}
            activeRelease={props.activeRelease ?? null}
            candidateRelease={props.candidateRelease ?? null}
            validationReport={validationReport}
            health={props.latestHealth ?? null}
            events={props.events ?? []}
            onCreateSnapshot={() =>
              void runAction("Immutable candidate release created.", async () => {
                await callPublishingApi(`/api/v1/websites/${props.websiteId}/releases`, "POST", {
                  changeSummary: "Created candidate snapshot from Publishing Center",
                });
              })
            }
            onValidate={() =>
              void runAction("Pre-publish validation completed.", async () => {
                const res = (await callPublishingApi(`/api/v1/websites/${props.websiteId}/validate`, "POST")) as {
                  report: ReleaseValidationReport;
                };
                setValidationReport(res.report);
              })
            }
            onPublish={(releaseId) =>
              void runAction("Release activated atomically and caches invalidated.", async () => {
                await callPublishingApi(`/api/v1/websites/${props.websiteId}/releases/${releaseId}/publish`, "POST");
              })
            }
            onUnpublish={(reason) =>
              void runAction("Website unpublished cleanly (drafts & releases preserved).", async () => {
                await callPublishingApi(`/api/v1/websites/${props.websiteId}/unpublish`, "POST", { reason });
              })
            }
          />

          {props.candidateRelease ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <PublicationApprovalPanel
                releaseId={props.candidateRelease.id}
                status={props.candidateRelease.status}
                submittedByUserId={props.submittedByUserId}
                currentUserId={props.currentUserId}
                onSubmitForReview={(relId) =>
                  void runAction("Submitted candidate release for publication approval.", async () => {
                    await callPublishingApi(`/api/v1/websites/${props.websiteId}/releases/${relId}/submit-review`, "POST");
                  })
                }
                onDecide={(relId, decision, comment) =>
                  void runAction(`Release decision saved (${decision}).`, async () => {
                    await callPublishingApi(`/api/v1/websites/${props.websiteId}/releases/${relId}/approve`, "POST", {
                      decision,
                      comment,
                    });
                  })
                }
              />
              {props.candidateRelease.status === "APPROVED" ? (
                <SchedulePublicationDialog
                  releaseId={props.candidateRelease.id}
                  busy={busy}
                  onSchedule={(payload) =>
                    void runAction("Publication scheduled with BullMQ durable queue.", async () => {
                      await callPublishingApi(
                        `/api/v1/websites/${props.websiteId}/releases/${payload.releaseId}/schedule`,
                        "POST",
                        { scheduledForIso: payload.scheduledForIso, timezone: payload.timezone },
                      );
                    })
                  }
                />
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {props.mode === "versions" ? (
        <div className="space-y-6">
          {rollbackTarget ? (
            <RollbackDialog
              targetRelease={{ id: rollbackTarget.id, version: rollbackTarget.version, label: rollbackTarget.label }}
              busy={busy}
              onConfirmRollback={(releaseId, reason) =>
                void runAction(`Rolled back cleanly to ${formatReleaseVersionLabel(rollbackTarget.version)}.`, async () => {
                  await callPublishingApi(`/api/v1/websites/${props.websiteId}/releases/${releaseId}/rollback`, "POST", {
                    reason,
                  });
                  setRollbackTarget(null);
                })
              }
            />
          ) : null}

          <ReleaseHistoryTable
            releases={props.releases ?? []}
            onPreview={(releaseId) => router.push(`${props.baseRoutePrefix}/versions/${releaseId}`)}
            onSelectCompare={(releaseId) => router.push(`${props.baseRoutePrefix}/versions/${releaseId}`)}
            onRequestRollback={(release) => setRollbackTarget(release)}
          />
        </div>
      ) : null}

      {props.mode === "version-detail" && props.selectedRelease ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h3 className="text-base font-bold">
                Release {formatReleaseVersionLabel(props.selectedRelease.version)} — {props.selectedRelease.status}
              </h3>
              <p className="text-slate-600">{props.selectedRelease.changeSummary ?? props.selectedRelease.label}</p>
            </div>
            <Link href={`${props.baseRoutePrefix}/versions`} className="rounded border border-slate-300 px-3 py-1.5 hover:bg-slate-50 dark:border-slate-700">
              Back to History
            </Link>
          </div>
          {props.comparison ? (
            <ReleaseComparison
              baseLabel="Currently Live Release"
              targetLabel={formatReleaseVersionLabel(props.selectedRelease.version)}
              diff={props.comparison}
            />
          ) : null}
        </div>
      ) : null}

      {props.mode.startsWith("seo") ? (
        <WebsiteSeoToolsPanel
          mode={props.mode}
          baseRoutePrefix={props.baseRoutePrefix}
          primaryHostname={props.primaryHostname}
          websiteName={props.websiteName}
          defaultDescription={props.seoSettings?.default_description ? String(props.seoSettings.default_description) : ""}
          seoPages={props.seoPages ?? []}
          qualityReport={props.qualityReport}
          robotsTxtPreview={props.robotsTxtPreview}
          allowIndexing={props.seoSettings?.allow_search_indexing !== false}
        />
      ) : null}

      {props.mode === "seo" ? (
        <div className="space-y-6">
          <SEOEditor
            initialTitle={props.seoSettings?.display_title ? String(props.seoSettings.display_title) : props.websiteName}
            initialDescription={props.seoSettings?.default_description ? String(props.seoSettings.default_description) : ""}
            canonicalHostname={props.primaryHostname}
            schoolName={props.schoolName}
            onSaveSeo={(payload) =>
              void runAction("Website SEO configuration saved.", async () => {
                await callPublishingApi(`/api/v1/websites/${props.websiteId}/seo`, "PATCH", {
                  displayTitle: payload.seoTitle,
                  defaultDescription: payload.metaDescription,
                  allowSearchIndexing: !payload.noIndex,
                });
              })
            }
          />
          {props.sitemapXmlPreview ? <SitemapPreview xml={props.sitemapXmlPreview} /> : null}
        </div>
      ) : null}

      {props.mode === "seo-pages" ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
            <label className="block font-medium mb-1.5">Select Page to Configure SEO</label>
            <select
              value={selectedPageId}
              onChange={(e) => setSelectedPageId(e.target.value)}
              className="h-9 w-full max-w-md rounded border border-slate-300 px-2.5 dark:border-slate-700 dark:bg-slate-950"
            >
              {(props.seoPages ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.slug ? `/${p.slug}` : "/"})
                </option>
              ))}
            </select>
          </div>
          {(() => {
            const page = (props.seoPages ?? []).find((p) => p.id === selectedPageId);
            if (!page) return null;
            return (
              <SEOEditor
                key={page.id}
                initialTitle={page.seoTitle ?? ""}
                initialDescription={page.seoDescription ?? ""}
                initialCanonicalPath={page.slug ? `/${page.slug}` : "/"}
                canonicalHostname={props.primaryHostname}
                schoolName={props.schoolName}
                onSaveSeo={(payload) =>
                  void runAction(`Saved SEO metadata for "${page.title}".`, async () => {
                    await callPublishingApi(`/api/v1/websites/${props.websiteId}/seo`, "PATCH", {
                      websitePageId: page.id,
                      ...payload,
                    });
                  })
                }
              />
            );
          })()}
        </div>
      ) : null}

      {props.mode === "seo-audit" ? (
        <SEOAuditDashboard
          report={auditReport}
          busy={busy}
          onRunAudit={() =>
            void runAction("Technical SEO audit saved.", async () => {
              const res = (await callPublishingApi(`/api/v1/websites/${props.websiteId}/seo/audit`, "POST")) as {
                report: SeoAuditReport;
              };
              setAuditReport(res.report);
            })
          }
        />
      ) : null}

      {props.mode === "seo-redirects" ? (
        <RedirectManager
          redirects={props.redirects ?? []}
          onCreateRedirect={(payload) =>
            void runAction("Redirect rule validated and enabled.", async () => {
              await callPublishingApi(`/api/v1/websites/${props.websiteId}/redirects`, "POST", payload);
            })
          }
          onToggleRedirect={(redirectId, isEnabled) =>
            void runAction(`Redirect ${isEnabled ? "enabled" : "disabled"}.`, async () => {
              await callPublishingApi(`/api/v1/websites/${props.websiteId}/redirects/${redirectId}`, "PATCH", {
                isEnabled,
              });
            })
          }
        />
      ) : null}

      {props.mode === "seo-verification" ? (
        <VerificationSettings
          records={props.verifications ?? []}
          onSaveToken={(payload) =>
            void runAction(`Saved ${payload.provider.toUpperCase()} verification token.`, async () => {
              await callPublishingApi(`/api/v1/websites/${props.websiteId}/seo/verification`, "POST", payload);
            })
          }
        />
      ) : null}

      {props.mode === "analytics" && props.enrichedAnalytics ? (
        <WebsiteAnalyticsStudio
          websiteId={props.websiteId}
          initialData={props.enrichedAnalytics}
        />
      ) : null}
    </div>
  );
}
