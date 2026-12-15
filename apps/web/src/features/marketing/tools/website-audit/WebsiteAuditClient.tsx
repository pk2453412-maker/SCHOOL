"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Globe,
  Info,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { cn } from "@arclivo/ui";
import { useMarketingLocale } from "@/features/marketing/localization";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
import type { WebsiteAuditReport } from "./html-analyzer";

const SAMPLE_HTML_SNIPPET = `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Greenfield Public School — Official Institutional Portal</title>
  <meta name="description" content="Admissions, academic calendars, circular notices, and verified family access for Greenfield Public School." />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
</head>
<body>
  <header><nav><a href="/admissions">Admissions</a></nav></header>
  <main>
    <h1>Welcome to Greenfield Public School</h1>
    <img src="/campus.jpg" alt="Students in the main sunlit school library" />
  </main>
</body>
</html>`;

export function WebsiteAuditClient() {
  const { pick } = useMarketingLocale();
  const [auditMode, setAuditMode] = useState<"url" | "html">("url");
  const [urlInput, setUrlInput] = useState("https://example.org");
  const [htmlLabelInput, setHtmlLabelInput] = useState("Sample School Homepage HTML");
  const [htmlSourceInput, setHtmlSourceInput] = useState(SAMPLE_HTML_SNIPPET);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [report, setReport] = useState<WebsiteAuditReport | null>(null);

  async function handleRunAudit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const payload =
        auditMode === "url"
          ? { mode: "url", url: urlInput }
          : { mode: "html", urlLabel: htmlLabelInput, html: htmlSourceInput };

      const res = await fetch("/api/v1/public/tools/website-audit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as {
        report?: WebsiteAuditReport;
        error?: string;
      };

      if (!res.ok || !json.report) {
        setErrorMsg(json.error ?? "Unable to complete website hygiene audit.");
        setReport(null);
      } else {
        setReport(json.report);
      }
    } catch {
      setErrorMsg("Network error connecting to the website hygiene endpoint.");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }

  function handleDownloadAuditReport() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "arclivo-website-hygiene-audit.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-10 lg:pt-12">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Free Tools", href: "/tools" },
              { label: "Website Audit" },
            ]}
          />

          <div className="mt-6 max-w-3xl space-y-3">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
              SSRF-Hardened Technical &amp; Accessibility Checker
            </span>
            <h1 className="marketing-hero-h1-compact text-[#161B22]">
              {pick({
                en: "School Website Hygiene Audit",
                hi: "विद्यालय वेबसाइट स्वास्थ्य एवं उपयोगिता जाँच",
              })}
            </h1>
            <p className="text-base leading-relaxed text-[#565D69]">
              {pick({
                en: "Inspect public HTTP/HTTPS school websites or paste a public page HTML excerpt to verify metadata, mobile viewport, alt attributes, heading hierarchy, and bounded same-origin links.",
                hi: "सार्वजनिक विद्यालय वेबसाइट या HTML कोड की जाँच कर शीर्षक, मोबाइल व्यूपोर्ट, Alt टेक्स्ट और लिंक संरचना की पुष्टि करें।",
              })}
            </p>
          </div>
        </div>
      </section>

      <section className="marketing-container py-10 lg:py-14 space-y-8">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left Form & SSRF Disclosure */}
          <form
            onSubmit={handleRunAudit}
            className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-5 lg:col-span-5"
          >
            <div className="flex gap-2" role="tablist" aria-label="Audit input mode">
              <button
                type="button"
                role="tab"
                aria-selected={auditMode === "url"}
                onClick={() => setAuditMode("url")}
                className={cn(
                  "cursor-pointer flex-1 rounded-[3px] border px-3 py-2 text-xs font-semibold",
                  auditMode === "url"
                    ? "border-[#161B22] bg-[#161B22] text-white"
                    : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22]",
                )}
              >
                Public URL Check
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={auditMode === "html"}
                onClick={() => setAuditMode("html")}
                className={cn(
                  "cursor-pointer flex-1 rounded-[3px] border px-3 py-2 text-xs font-semibold",
                  auditMode === "html"
                    ? "border-[#161B22] bg-[#161B22] text-white"
                    : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22]",
                )}
              >
                HTML Snippet Mode
              </button>
            </div>

            {auditMode === "url" ? (
              <label className="block text-xs font-medium text-[#161B22]">
                Public School Website URL (https:// or http://)
                <input
                  type="url"
                  required
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://www.example-school.org"
                  className="mt-1.5 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-2.5 text-sm text-[#161B22]"
                />
              </label>
            ) : (
              <div className="space-y-3">
                <label className="block text-xs font-medium text-[#161B22]">
                  Page Label
                  <input
                    type="text"
                    required
                    value={htmlLabelInput}
                    onChange={(e) => setHtmlLabelInput(e.target.value)}
                    className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-2 text-xs"
                  />
                </label>
                <label className="block text-xs font-medium text-[#161B22]">
                  Public HTML Document Excerpt
                  <textarea
                    rows={8}
                    required
                    value={htmlSourceInput}
                    onChange={(e) => setHtmlSourceInput(e.target.value)}
                    className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] p-2.5 font-mono text-[11px] text-[#161B22]"
                  />
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="cursor-pointer w-full inline-flex h-11 items-center justify-center gap-2 rounded-[3px] bg-[#3156D8] px-4 text-xs font-semibold text-white hover:bg-[#2746B9] disabled:opacity-50"
            >
              <Globe className="size-4" aria-hidden="true" />
              <span>{loading ? "Inspecting Document..." : "Run Technical Hygiene Check"}</span>
            </button>

            <div className="rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-3.5 text-[11px] text-[#565D69] space-y-1.5">
              <p className="font-mono font-semibold text-[#161B22] uppercase">
                Strict SSRF &amp; Privacy Guardrails
              </p>
              <p>
                Localhost, private RFC 1918/IPv6 ULA ranges, link-local cloud metadata (<code>169.254.169.254</code>), custom ports, embedded credentials, and unsafe schemes (<code>file://</code>) are rejected server-side with redirect re-verification. Page content is analyzed ephemerally in memory and never stored.
              </p>
            </div>
          </form>

          {/* Right Audit Output */}
          <div className="lg:col-span-7 space-y-5">
            {errorMsg ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-[4px] border border-[#FECACA] bg-[#FEF2F2] p-5 text-sm text-[#991B1B]"
              >
                <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Audit Request Rejected or Unreachable</p>
                  <p className="mt-1 text-xs">{errorMsg}</p>
                </div>
              </div>
            ) : null}

            {report ? (
              <div className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DCDCD5] pb-4">
                  <div>
                    <span className="font-mono text-[10px] font-semibold uppercase text-[#3156D8]">
                      {report.mode === "LIVE_FETCH" ? "Live HTTP/HTML Audit" : "HTML Snippet Inspection"}
                    </span>
                    <h2 className="mt-1 marketing-font-display text-xl font-semibold text-[#161B22] break-all">
                      {report.testedTarget}
                    </h2>
                    <p className="mt-1 font-mono text-[11px] text-[#565D69]">
                      Timestamp: {report.testedAtIso}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadAuditReport}
                    className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-1.5 text-xs font-semibold text-[#161B22]"
                  >
                    <Download className="size-3.5" aria-hidden="true" />
                    Export JSON Report
                  </button>
                </div>

                {/* Summary Badges */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="rounded-[3px] border border-[#BCE6CB] bg-[#ECFDF3] p-3">
                    <p className="font-mono text-lg font-bold text-[#0F3B24]">{report.summaryCounts.pass}</p>
                    <p className="text-[11px] font-medium text-[#0F3B24]">Passed</p>
                  </div>
                  <div className="rounded-[3px] border border-[#E3B252] bg-[#FFCB70]/25 p-3">
                    <p className="font-mono text-lg font-bold text-[#3D2800]">{report.summaryCounts.warn}</p>
                    <p className="text-[11px] font-medium text-[#3D2800]">Warnings</p>
                  </div>
                  <div className="rounded-[3px] border border-[#FECACA] bg-[#FEF2F2] p-3">
                    <p className="font-mono text-lg font-bold text-[#991B1B]">{report.summaryCounts.fail}</p>
                    <p className="text-[11px] font-medium text-[#991B1B]">Failed</p>
                  </div>
                  <div className="rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] p-3">
                    <p className="font-mono text-lg font-bold text-[#565D69]">{report.summaryCounts.unavailable}</p>
                    <p className="text-[11px] font-medium text-[#565D69]">Unavailable</p>
                  </div>
                </div>

                {/* Individual Checks */}
                <div className="divide-y divide-[#DCDCD5]">
                  {report.checks.map((chk) => (
                    <div key={chk.id} className="py-3.5 space-y-1 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 font-semibold text-sm text-[#161B22]">
                          {chk.status === "PASS" && <CheckCircle2 className="size-4 text-[#0F766E]" />}
                          {chk.status === "WARN" && <AlertTriangle className="size-4 text-[#B45309]" />}
                          {chk.status === "FAIL" && <XCircle className="size-4 text-[#B91C1C]" />}
                          {chk.status === "UNAVAILABLE" && <Info className="size-4 text-[#565D69]" />}
                          {chk.label}
                        </span>
                        <span className="font-mono text-[10px] font-semibold uppercase text-[#565D69]">
                          {chk.status}
                        </span>
                      </div>
                      <p className="text-[#161B22] pl-6">{chk.measuredDetail}</p>
                      <p className="text-[#565D69] pl-6">Recommendation: {chk.recommendation}</p>
                    </div>
                  ))}
                </div>

                <p className="rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-3 text-[11px] text-[#565D69]">
                  {report.limitationsNote}
                </p>
              </div>
            ) : (
              <div className="rounded-[4px] border border-dashed border-[#C5C4BA] bg-[#FFFFFF] p-10 text-center text-sm text-[#565D69]">
                Submit a public HTTP/HTTPS school URL or HTML excerpt to inspect live structural checks.
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
