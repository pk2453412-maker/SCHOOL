"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, Download, Printer, RotateCcw } from "lucide-react";
import { cn } from "@arclivo/ui";
import { useMarketingLocale } from "@/features/marketing/localization";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
import {
  calculateReadinessAssessment,
  READINESS_CATEGORIES,
  READINESS_QUESTIONS,
  type ReadinessResponseValue,
} from "./readiness-engine";

const OPTIONS: readonly {
  value: ReadinessResponseValue;
  label: { en: string; hi: string };
  pointsBadge: string;
}[] = [
  { value: "NOT_IMPLEMENTED", label: { en: "Not Implemented", hi: "लागू नहीं" }, pointsBadge: "0 pts" },
  { value: "PARTIALLY_IMPLEMENTED", label: { en: "Partially Implemented", hi: "आंशिक लागू" }, pointsBadge: "1 pt" },
  { value: "FULLY_IMPLEMENTED", label: { en: "Fully Implemented", hi: "पूर्णतः लागू" }, pointsBadge: "2 pts" },
  { value: "NOT_APPLICABLE", label: { en: "Not Applicable", hi: "लागू नहीं (N/A)" }, pointsBadge: "Excluded" },
] as const;

export function ReadinessAssessmentClient() {
  const { pick } = useMarketingLocale();
  const [responses, setResponses] = useState<Record<string, ReadinessResponseValue>>({});
  const [activeCategoryId, setActiveCategoryId] = useState<string>("all");

  const report = useMemo(() => calculateReadinessAssessment(responses), [responses]);

  const displayedQuestions =
    activeCategoryId === "all"
      ? READINESS_QUESTIONS
      : READINESS_QUESTIONS.filter((q) => q.categoryId === activeCategoryId);

  function handleDownloadReport() {
    const payload = {
      generatedAt: new Date().toISOString(),
      disclaimer:
        "Self-assessment benchmark generated via Arclivo Public Readiness Tool. Not an industry certification or regulatory guarantee.",
      report,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "arclivo-digital-readiness-report.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-10 lg:pt-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <MarketingBreadcrumb
              items={[
                { label: "Home", href: "/" },
                { label: "Free Tools", href: "/tools" },
                { label: "Readiness Assessment" },
              ]}
            />
            <button
              type="button"
              onClick={() => setResponses({})}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#161B22]"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset Responses
            </button>
          </div>

          <div className="mt-6 max-w-3xl space-y-3">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
              22-Question Institutional Audit · Zero Email Required
            </span>
            <h1 className="marketing-hero-h1-compact text-[#161B22]">
              {pick({
                en: "School Digital Readiness Assessment",
                hi: "विद्यालय डिजिटल तैयारी स्व-मूल्यांकन",
              })}
            </h1>
            <p className="text-base leading-relaxed text-[#565D69]">
              {pick({
                en: "Score your campus honestly across ten core departments. Items marked Not Applicable are cleanly excluded from the 0–100 denominator.",
                hi: "दस विभागों के 22 प्रश्नों के उत्तर दें। N/A चिह्नित प्रश्न स्कोर की गणना से बाहर रखे जाते हैं।",
              })}
            </p>
          </div>
        </div>
      </section>

      <section className="marketing-container py-10 lg:py-14">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Questions Questionnaire */}
          <div className="space-y-5 lg:col-span-7">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter readiness category">
              <button
                type="button"
                onClick={() => setActiveCategoryId("all")}
                className={cn(
                  "cursor-pointer rounded-[3px] border px-2.5 py-1 text-xs font-medium",
                  activeCategoryId === "all"
                    ? "border-[#161B22] bg-[#161B22] text-white"
                    : "border-[#DCDCD5] bg-white text-[#161B22]",
                )}
              >
                All Categories ({READINESS_QUESTIONS.length})
              </button>
              {READINESS_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategoryId(cat.id)}
                  className={cn(
                    "cursor-pointer rounded-[3px] border px-2.5 py-1 text-xs font-medium",
                    activeCategoryId === cat.id
                      ? "border-[#161B22] bg-[#161B22] text-white"
                      : "border-[#DCDCD5] bg-white text-[#565D69] hover:text-[#161B22]",
                  )}
                >
                  {pick(cat.label)}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              {displayedQuestions.map((question, idx) => {
                const cat = READINESS_CATEGORIES.find((c) => c.id === question.categoryId)!;
                const selected = responses[question.id];
                return (
                  <fieldset
                    key={question.id}
                    className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold uppercase text-[#3156D8]">
                        {question.id.toUpperCase()} · {pick(cat.label)}
                      </span>
                      <span className="font-mono text-[10px] text-[#565D69]">
                        #{idx + 1}
                      </span>
                    </div>
                    <legend className="text-sm font-semibold text-[#161B22] leading-snug">
                      {pick(question.prompt)}
                    </legend>
                    <p className="text-xs text-[#565D69]">{pick(question.helpHint)}</p>

                    <div className="grid gap-2 sm:grid-cols-2">
                      {OPTIONS.map((opt) => {
                        const checked = selected === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={checked}
                            onClick={() =>
                              setResponses((prev) => ({ ...prev, [question.id]: opt.value }))
                            }
                            className={cn(
                              "cursor-pointer flex items-center justify-between rounded-[3px] border px-3 py-2 text-left text-xs transition-colors",
                              checked
                                ? "border-[#3156D8] bg-[#E8EEFF] font-semibold text-[#161B22]"
                                : "border-[#DCDCD5] bg-[#FAF9F5] text-[#565D69] hover:border-[#161B22]",
                            )}
                          >
                            <span>{pick(opt.label)}</span>
                            <span className="font-mono text-[10px] opacity-75">
                              {opt.pointsBadge}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                );
              })}
            </div>
          </div>

          {/* Right Live Score & Printable Personalized Report */}
          <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
            <div className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-6 space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-[#DCDCD5] pb-4">
                <div>
                  <span className="font-mono text-[10px] font-semibold uppercase text-[#3156D8]">
                    Live Deterministic Readiness Score
                  </span>
                  <p className="mt-1 marketing-font-display text-4xl font-bold text-[#161B22]">
                    {report.overallScore}
                    <span className="text-lg font-normal text-[#565D69]"> / 100</span>
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#0F766E]">
                    {pick(report.readinessBand)}
                  </p>
                </div>
                <div className="text-right font-mono text-[11px] text-[#565D69]">
                  <p>{report.answeredQuestions}/{report.totalQuestions} answered</p>
                  <p>{report.naCount} marked N/A</p>
                </div>
              </div>

              {/* Accessible Category Score Bars */}
              <div className="space-y-3" aria-label="Category readiness scores">
                <h2 className="font-mono text-[11px] font-semibold uppercase text-[#565D69]">
                  Category Breakdown
                </h2>
                {report.categories.map((cat) => (
                  <div key={cat.categoryId} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-medium text-[#161B22]">{pick(cat.label)}</span>
                      <span className="font-mono text-[#565D69]">
                        {cat.score === null ? "Unscored" : `${cat.score}%`}
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`${cat.label.en} readiness percentage`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={cat.score ?? 0}
                      className="h-2 w-full overflow-hidden rounded-full bg-[#EFECE5]"
                    >
                      <div
                        className="h-full bg-[#3156D8] transition-all duration-300"
                        style={{ width: `${cat.score ?? 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Priority Gaps & Action Links */}
              {report.priorityAreas.length > 0 ? (
                <div className="rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-4 space-y-2 text-xs">
                  <p className="font-mono text-[10px] font-semibold uppercase text-[#B45309]">
                    Priority Improvement Areas
                  </p>
                  {report.priorityAreas.slice(0, 3).map((gap) => (
                    <div key={gap.categoryId} className="flex items-center justify-between gap-2">
                      <span>{pick(gap.label)} ({gap.score}%)</span>
                      <Link href={gap.recommendedHref} className="font-semibold text-[#3156D8] hover:underline">
                        Explore Module →
                      </Link>
                    </div>
                  ))}
                </div>
              ) : null}

              {/* Report Actions */}
              <div className="flex flex-wrap gap-2.5 border-t border-[#DCDCD5] pt-4">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#161B22] bg-[#161B22] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <Printer className="size-3.5" aria-hidden="true" />
                  Print Report
                </button>
                <button
                  type="button"
                  onClick={handleDownloadReport}
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3.5 py-2 text-xs font-semibold text-[#161B22]"
                >
                  <Download className="size-3.5" aria-hidden="true" />
                  Download JSON Summary
                </button>
              </div>

              <p className="flex items-start gap-2 rounded-[3px] border border-[#E3B252] bg-[#FFCB70]/25 p-3 text-[11px] text-[#3D2800]">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Self-assessment benchmark only: scores use documented formula{" "}
                  <code>(Not Implemented=0, Partial=1, Full=2, N/A=excluded)</code> and do not certify legal, cybersecurity, or regulatory compliance.
                </span>
              </p>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
