"use client";

import { useState } from "react";
import { BarChart3, CheckCircle2, FileCode2, Link2, Search, ShieldAlert } from "lucide-react";
import type { AggregatedAnalyticsSummary } from "../analytics";
import type { SeoAuditFinding, SeoAuditReport, WebsiteRedirectRule } from "../seo";

export function SEOSearchPreview({
  title,
  description,
  canonicalUrl,
}: {
  title: string;
  description: string;
  canonicalUrl: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900 space-y-1">
      <p className="text-[11px] uppercase tracking-wide text-slate-500">Illustrative Search Result Snippet Preview</p>
      <p className="text-slate-600 truncate">{canonicalUrl || "https://your-school-domain.example/"}</p>
      <p className="text-base font-medium text-indigo-700 dark:text-indigo-400 truncate">{title || "School Page Title"}</p>
      <p className="text-slate-600 dark:text-slate-300 line-clamp-2">{description || "Add a meta description summarizing this page for visitors."}</p>
      <p className="pt-1 text-[10px] text-slate-400">Preview is an editorial guide only; search engines choose actual displayed snippets.</p>
    </div>
  );
}

export function SocialSharePreview({
  title,
  description,
  imageUrl,
  siteName,
}: {
  title: string;
  description: string;
  imageUrl?: string | null;
  siteName: string;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white text-xs dark:border-slate-800 dark:bg-slate-900">
      {imageUrl ? (
        <img src={imageUrl} alt={title} className="h-36 w-full object-cover" />
      ) : (
        <div className="flex h-24 items-center justify-center bg-slate-100 text-slate-500 dark:bg-slate-800">
          No Open Graph Image Selected
        </div>
      )}
      <div className="p-3 space-y-1">
        <p className="text-[10px] uppercase text-slate-500">{siteName}</p>
        <p className="font-semibold text-sm">{title}</p>
        <p className="text-slate-600 dark:text-slate-300 line-clamp-2">{description}</p>
      </div>
    </div>
  );
}

export function SEOEditor({
  initialTitle = "",
  initialDescription = "",
  initialCanonicalPath = "",
  initialNoIndex = false,
  canonicalHostname,
  schoolName,
  onSaveSeo,
}: {
  initialTitle?: string;
  initialDescription?: string;
  initialCanonicalPath?: string;
  initialNoIndex?: boolean;
  canonicalHostname: string | null;
  schoolName: string;
  onSaveSeo: (payload: {
    seoTitle: string;
    metaDescription: string;
    canonicalPath: string;
    noIndex: boolean;
  }) => void;
}) {
  const [seoTitle, setSeoTitle] = useState(initialTitle);
  const [metaDescription, setMetaDescription] = useState(initialDescription);
  const [canonicalPath, setCanonicalPath] = useState(initialCanonicalPath);
  const [noIndex, setNoIndex] = useState(initialNoIndex);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSaveSeo({ seoTitle, metaDescription, canonicalPath, noIndex });
        }}
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <h3 className="text-sm font-semibold">SEO Metadata Settings</h3>
        <label className="block space-y-1">
          <span>Title ({seoTitle.length} chars · suggested guidance 30–65)</span>
          <input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} className="h-9 w-full rounded border border-slate-300 px-3 dark:border-slate-700 dark:bg-slate-950" />
        </label>
        <label className="block space-y-1">
          <span>Meta Description ({metaDescription.length} chars · suggested guidance 70–160)</span>
          <textarea rows={3} value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} className="w-full rounded border border-slate-300 p-2.5 dark:border-slate-700 dark:bg-slate-950" />
        </label>
        <label className="block space-y-1">
          <span>Relative Canonical Path Override (optional)</span>
          <input value={canonicalPath} onChange={(e) => setCanonicalPath(e.target.value)} placeholder="/admissions" className="h-9 w-full rounded border border-slate-300 px-3 dark:border-slate-700 dark:bg-slate-950" />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={noIndex} onChange={(e) => setNoIndex(e.target.checked)} />
          <span>Exclude this page from search indexing (noindex)</span>
        </label>
        <button type="submit" className="h-9 rounded-md bg-indigo-600 px-4 font-medium text-white hover:bg-indigo-700">
          Save SEO Settings
        </button>
      </form>

      <div className="space-y-4">
        <SEOSearchPreview
          title={seoTitle || schoolName}
          description={metaDescription}
          canonicalUrl={canonicalHostname ? `https://${canonicalHostname}${canonicalPath || "/"}` : ""}
        />
        <SocialSharePreview
          title={seoTitle || schoolName}
          description={metaDescription}
          siteName={schoolName}
        />
      </div>
    </div>
  );
}

export function SEOIssueTable({ findings }: { findings: readonly SeoAuditFinding[] }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900 space-y-2">
      <h4 className="text-sm font-semibold">Technical SEO Findings ({findings.length})</h4>
      {findings.length === 0 ? (
        <p className="text-emerald-700">No SEO issues flagged across checked pages.</p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {findings.map((f, i) => (
            <div key={`${f.code}-${i}`} className="py-2 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${f.severity === "blocking" ? "bg-rose-100 text-rose-800" : f.severity === "warning" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"}`}>
                  {f.severity}
                </span>
                <span className="font-mono text-slate-500">{f.code}</span>
                {f.pageSlug ? <span className="font-medium">({f.pageSlug})</span> : null}
              </div>
              <p className="font-medium">{f.message}</p>
              <p className="text-slate-500">{f.remediation}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SEOAuditDashboard({
  report,
  onRunAudit,
  busy = false,
}: {
  report: SeoAuditReport | null;
  onRunAudit?: () => void;
  busy?: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 text-indigo-600" />
          <div>
            <p className="text-sm font-semibold">Internal Technical SEO Readiness Score</p>
            <p className="text-slate-500">Deterministic internal rubric across metadata, structure, links, accessibility &amp; media (not a Google ranking score).</p>
          </div>
        </div>
        {onRunAudit ? (
          <button type="button" disabled={busy} onClick={onRunAudit} className="h-9 rounded-md bg-indigo-600 px-3 font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
            {busy ? "Auditing..." : "Run Technical SEO Audit"}
          </button>
        ) : null}
      </div>

      {report ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-slate-500">Internal Audit Score</div>
              <div className="text-2xl font-bold">{report.score} / 100</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-slate-500">Passed Checks</div>
              <div className="text-2xl font-bold text-emerald-600">{report.passedChecks}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-slate-500">Blocking Issues</div>
              <div className="text-2xl font-bold text-rose-600">{report.blockingErrors}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-slate-500">Warnings</div>
              <div className="text-2xl font-bold text-amber-600">{report.warningsCount}</div>
            </div>
          </div>
          <SEOIssueTable findings={report.findings} />
        </>
      ) : null}
    </div>
  );
}

export function RedirectManager({
  redirects,
  onCreateRedirect,
  onToggleRedirect,
}: {
  redirects: readonly WebsiteRedirectRule[];
  onCreateRedirect: (payload: { sourcePath: string; destination: string; statusCode: 301 | 302 | 307 | 308; reason: string }) => void;
  onToggleRedirect?: (id: string, isEnabled: boolean) => void;
}) {
  const [sourcePath, setSourcePath] = useState("");
  const [destination, setDestination] = useState("");
  const [statusCode, setStatusCode] = useState<301 | 302 | 307 | 308>(301);
  const [reason, setReason] = useState("");

  return (
    <div className="space-y-4 text-xs">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onCreateRedirect({ sourcePath, destination, statusCode, reason });
          setSourcePath("");
          setDestination("");
          setReason("");
        }}
        className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <input required value={sourcePath} onChange={(e) => setSourcePath(e.target.value)} placeholder="/old-page" className="h-9 rounded border border-slate-300 px-2.5 dark:border-slate-700 dark:bg-slate-950" />
        <input required value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="/new-page" className="h-9 rounded border border-slate-300 px-2.5 dark:border-slate-700 dark:bg-slate-950" />
        <select value={statusCode} onChange={(e) => setStatusCode(Number(e.target.value) as 301 | 302 | 307 | 308)} className="h-9 rounded border border-slate-300 px-2 dark:border-slate-700 dark:bg-slate-950">
          <option value={301}>301 Permanent</option>
          <option value={302}>302 Temporary</option>
          <option value={307}>307 Temp Preserve</option>
          <option value={308}>308 Perm Preserve</option>
        </select>
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional audit reason" className="h-9 rounded border border-slate-300 px-2.5 dark:border-slate-700 dark:bg-slate-950" />
        <button type="submit" className="h-9 rounded bg-indigo-600 px-3 font-medium text-white hover:bg-indigo-700">Add Redirect</button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Link2 className="h-4 w-4 text-indigo-600" />
          <span>Configured Redirect Rules ({redirects.length})</span>
        </div>
        {redirects.map((rule) => (
          <div key={rule.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-2 dark:border-slate-800/60">
            <div>
              <span className="font-mono font-semibold">{rule.sourcePath}</span> → <span className="font-mono">{rule.destination}</span>{" "}
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] dark:bg-slate-800">HTTP {rule.statusCode}</span>
            </div>
            {onToggleRedirect ? (
              <button type="button" onClick={() => onToggleRedirect(rule.id, !rule.isEnabled)} className="rounded border border-slate-300 px-2 py-0.5 dark:border-slate-700">
                {rule.isEnabled ? "Disable" : "Enable"}
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SitemapPreview({ xml }: { xml: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900 space-y-2">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <FileCode2 className="h-4 w-4 text-indigo-600" />
        <span>Generated Sitemap Preview (Tenant Canonical URLs)</span>
      </div>
      <pre className="max-h-64 overflow-auto rounded bg-slate-950 p-3 font-mono text-[11px] text-slate-100">{xml}</pre>
    </div>
  );
}

export function VerificationSettings({
  records,
  onSaveToken,
}: {
  records: ReadonlyArray<{ id: string; provider: string; method: string; verificationToken: string; status: string }>;
  onSaveToken: (payload: { provider: "google" | "bing"; method: "meta_tag" | "dns_txt" | "html_token"; token: string }) => void;
}) {
  const [provider, setProvider] = useState<"google" | "bing">("google");
  const [method, setMethod] = useState<"meta_tag" | "dns_txt" | "html_token">("meta_tag");
  const [token, setToken] = useState("");

  return (
    <div className="space-y-4 text-xs">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSaveToken({ provider, method, token });
          setToken("");
        }}
        className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <select value={provider} onChange={(e) => setProvider(e.target.value as "google" | "bing")} className="h-9 rounded border border-slate-300 px-2 dark:border-slate-700 dark:bg-slate-950">
          <option value="google">Google Search Console</option>
          <option value="bing">Bing Webmaster Tools</option>
        </select>
        <select value={method} onChange={(e) => setMethod(e.target.value as "meta_tag" | "dns_txt" | "html_token")} className="h-9 rounded border border-slate-300 px-2 dark:border-slate-700 dark:bg-slate-950">
          <option value="meta_tag">HTML Meta Token</option>
          <option value="dns_txt">DNS TXT Instruction</option>
          <option value="html_token">Verified File Token</option>
        </select>
        <input required value={token} onChange={(e) => setToken(e.target.value)} placeholder="Verification token (alphanumeric)" className="h-9 rounded border border-slate-300 px-2.5 dark:border-slate-700 dark:bg-slate-950" />
        <button type="submit" className="h-9 rounded bg-indigo-600 px-3 font-medium text-white hover:bg-indigo-700">Save Verification Record</button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-2">
        <p className="font-semibold">Configured Records ({records.length})</p>
        {records.map((rec) => (
          <div key={rec.id} className="flex items-center justify-between border-b border-slate-100 py-2 dark:border-slate-800/60">
            <span>{rec.provider.toUpperCase()} ({rec.method}) — <code>{rec.verificationToken}</code></span>
            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] dark:bg-slate-800">
              {rec.status === "VERIFIED" ? <CheckCircle2 className="h-3 w-3 text-emerald-600" /> : <ShieldAlert className="h-3 w-3 text-amber-600" />}
              {rec.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function WebsiteAnalyticsDashboard({
  summary,
  analyticsEnabled,
}: {
  summary: AggregatedAnalyticsSummary;
  analyticsEnabled: boolean;
}) {
  return (
    <div className="space-y-4 text-xs">
      {!analyticsEnabled ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900">
          Aggregate website analytics collection is disabled in configuration (`WEBSITE_ANALYTICS_ENABLED=false`). Showing genuinely stored records only without synthetic traffic.
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-slate-500">Total Page Views</div>
          <div className="mt-1 text-2xl font-bold">{summary.totalPageViews}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-slate-500">Admission Enquiries</div>
          <div className="mt-1 text-2xl font-bold">{summary.totalEnquirySubmissions}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-slate-500">Contact Enquiries</div>
          <div className="mt-1 text-2xl font-bold">{summary.totalContactSubmissions}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-slate-500">Device Split (D / T / M)</div>
          <div className="mt-1 font-mono font-semibold">
            {summary.deviceBreakdown.desktop} / {summary.deviceBreakdown.tablet} / {summary.deviceBreakdown.mobile}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <BarChart3 className="h-4 w-4 text-indigo-600" />
          <span>Top Public Pages (Aggregate Views Only — No Visitor Fingerprinting)</span>
        </div>
        {summary.topPages.length === 0 ? (
          <p className="text-slate-500">No public page views recorded for the selected period.</p>
        ) : (
          summary.topPages.map((p) => (
            <div key={p.pagePath} className="flex items-center justify-between border-b border-slate-100 py-1.5 dark:border-slate-800/60">
              <span className="font-mono">{p.pagePath}</span>
              <span className="font-semibold">{p.views}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
