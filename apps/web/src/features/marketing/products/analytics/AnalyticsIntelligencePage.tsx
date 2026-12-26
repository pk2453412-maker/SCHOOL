"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductCrossNavigation } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import { cn } from "@arclivo/ui";
import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";

interface SampleDataset {
  id: "student-attendance" | "fee-collection" | "admissions" | "academic" | "employee-attendance";
  label: string;
  unitLabel: string;
  headline: string;
  summary: string;
  bars: readonly { label: string; term1: number; term2: number; full: number }[];
}

const sampleDatasets: readonly SampleDataset[] = [
  {
    id: "student-attendance",
    label: "Student Attendance",
    unitLabel: "% Present Days (Illustrative Sample)",
    headline: "Monthly presence compared coherently across school wings.",
    summary:
      "Tracks completed registers while excluding holidays and flagging unmarked sheets separately.",
    bars: [
      { label: "Primary", term1: 93, term2: 91, full: 92 },
      { label: "Middle", term1: 91, term2: 90, full: 91 },
      { label: "Secondary", term1: 89, term2: 92, full: 90 },
      { label: "Sr. Secondary", term1: 87, term2: 88, full: 88 },
    ],
  },
  {
    id: "fee-collection",
    label: "Fee Collection",
    unitLabel: "% Scheduled Billing Settled (Illustrative Sample)",
    headline: "Installment settlements reconciled directly with fee ledgers.",
    summary:
      "Reflects posted minor-unit settlements per billing tier without mixing SaaS subscription revenue.",
    bars: [
      { label: "Tuition", term1: 94, term2: 89, full: 92 },
      { label: "Laboratory", term1: 91, term2: 86, full: 89 },
      { label: "Transport", term1: 88, term2: 84, full: 86 },
      { label: "Hostel", term1: 96, term2: 92, full: 94 },
    ],
  },
  {
    id: "admissions",
    label: "Admissions",
    unitLabel: "Sample Applicant Counts (Illustrative Sample)",
    headline: "Follow enquiries through to admission.",
    summary:
      "Monitors progression from initial enquiry to reviewed eligibility and final section placement.",
    bars: [
      { label: "Enquiries", term1: 180, term2: 145, full: 325 },
      { label: "Verified Apps", term1: 140, term2: 112, full: 252 },
      { label: "Reviewed", term1: 120, term2: 98, full: 218 },
      { label: "Enrolled", term1: 105, term2: 86, full: 191 },
    ],
  },
  {
    id: "academic",
    label: "Academic Performance",
    unitLabel: "% Assessment Completion (Illustrative Sample)",
    headline: "Monitor department marks entry readiness prior to result approval.",
    summary: "Measures approved marks submissions without publishing punitive class rank charts.",
    bars: [
      { label: "Mathematics", term1: 100, term2: 95, full: 98 },
      { label: "Sciences", term1: 100, term2: 92, full: 96 },
      { label: "Humanities", term1: 96, term2: 90, full: 93 },
      { label: "Languages", term1: 98, term2: 94, full: 96 },
    ],
  },
  {
    id: "employee-attendance",
    label: "Employee Attendance",
    unitLabel: "% Scheduled Days Worked (Illustrative Sample)",
    headline: "Coordinate staffing stability alongside approved leave cycles.",
    summary: "Separates regular campus attendance from pre-approved casual and medical leave.",
    bars: [
      { label: "Faculty", term1: 95, term2: 94, full: 95 },
      { label: "Admin Staff", term1: 97, term2: 96, full: 97 },
      { label: "Library & Labs", term1: 96, term2: 95, full: 95 },
      { label: "Transport Crew", term1: 94, term2: 93, full: 94 },
    ],
  },
];

export function AnalyticsIntelligencePage({ embedded = false }: { embedded?: boolean }) {
  const PageLandmark = embedded ? "section" : "main";
  const [datasetId, setDatasetId] = useState<SampleDataset["id"]>("student-attendance");
  const [period, setPeriod] = useState<"term1" | "term2" | "full">("term1");
  const [viewMode, setViewMode] = useState<"chart" | "table">("chart");

  const entry = getProductEntry("analytics");
  const related = getRelatedProductEntries(entry.relatedIds);
  const dataset = sampleDatasets.find((d) => d.id === datasetId) ?? sampleDatasets[0]!;
  const maxValue = datasetId === "admissions" ? 340 : 100;

  return (
    <PageLandmark id={embedded ? undefined : "main-content"} className={s.page}>
      {!embedded && <PageCover page="analytics" />}
      <div id={embedded ? undefined : "explore"} className={s.experience} data-page="analytics">
        <section className={s.demo}>
          <div className="marketing-container">
            <div className={s.intro}>
              <p className={s.eyebrow}>Sample reports</p>
              <h2 className={s.title}>Take a closer look at the numbers.</h2>
              <p>Choose a report to see the figures as a chart or a table.</p>
            </div>
            <div className={s.previewFrame} data-dark={false}>
              <EditorialReveal
                delay={0.08}
                className="overflow-hidden rounded-2xl border border-[#081B38] bg-[#F8FAFC] shadow-xs"
              >
                {/* Top Explorer Controls */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E7EC] bg-[#081B38] px-5 py-4 text-white">
                  <div
                    className="flex flex-wrap gap-1.5"
                    role="tablist"
                    aria-label="Select sample dataset"
                  >
                    {sampleDatasets.map((ds) => (
                      <button
                        key={ds.id}
                        type="button"
                        role="tab"
                        aria-selected={ds.id === datasetId}
                        onClick={() => setDatasetId(ds.id)}
                        className={cn(
                          "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                          ds.id === datasetId
                            ? "bg-[#1746D1] text-white"
                            : "bg-white/10 text-[#B6C5DC] hover:text-white",
                        )}
                      >
                        {ds.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(["term1", "term2", "full"] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        aria-pressed={period === p}
                        onClick={() => setPeriod(p)}
                        className={cn(
                          "cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[10px] transition-colors",
                          period === p
                            ? "border-[#FFCB70] bg-[#FFCB70] font-semibold text-[#081B38]"
                            : "border-white/25 text-[#B6C5DC] hover:text-white",
                        )}
                      >
                        {p === "term1" ? "Term I" : p === "term2" ? "Term II" : "Full Session"}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setViewMode((v) => (v === "chart" ? "table" : "chart"))}
                      className="cursor-pointer rounded-lg border border-white/30 bg-white/10 px-2.5 py-1 font-mono text-[10px] text-white transition-colors hover:bg-white/20"
                    >
                      {viewMode === "chart" ? "View Accessible Table" : "View Bar Visualization"}
                    </button>
                  </div>
                </div>

                <PlateSwitchPanel
                  switchKey={`${dataset.id}-${viewMode}`}
                  className="space-y-6 p-6 lg:p-10"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[#E4E7EC] pb-4">
                    <div>
                      <h2 className="marketing-h3 text-[#081B38]">{dataset.headline}</h2>
                      <p className="mt-1 text-sm text-[#475467]">{dataset.summary}</p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#081B38]">
                      Unit: {dataset.unitLabel}
                    </span>
                  </div>

                  {viewMode === "chart" ? (
                    <div className="space-y-5 rounded-lg border border-[#E4E7EC] bg-[#FFFFFF] p-6">
                      {dataset.bars.map((bar) => {
                        const value = bar[period];
                        const widthPct = Math.min(100, Math.round((value / maxValue) * 100));
                        return (
                          <div key={bar.label} className="space-y-1.5">
                            <div className="flex justify-between text-xs font-semibold text-[#081B38]">
                              <span>{bar.label}</span>
                              <span className="font-mono text-[#1746D1] tabular-nums">
                                {datasetId === "admissions" ? `${value} applicants` : `${value}%`}
                              </span>
                            </div>
                            <div className="h-4 w-full overflow-hidden rounded-[2px] border border-[#E4E7EC] bg-[#F8FAFC]">
                              <div
                                className="h-full bg-[#081B38] transition-all duration-300"
                                style={{ width: `${widthPct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-[#E4E7EC] bg-[#FFFFFF]">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] font-mono text-[11px] text-[#475467] uppercase">
                          <tr>
                            <th className="px-4 py-3">Segment</th>
                            <th className="px-4 py-3">Selected Period Value</th>
                            <th className="px-4 py-3">Measurement Unit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E4E7EC]">
                          {dataset.bars.map((bar) => (
                            <tr key={bar.label}>
                              <td className="px-4 py-3 font-semibold text-[#081B38]">
                                {bar.label}
                              </td>
                              <td className="px-4 py-3 font-mono text-[#1746D1]">{bar[period]}</td>
                              <td className="px-4 py-3 text-xs text-[#475467]">
                                {dataset.unitLabel}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <p className="text-[11px] text-[#475467]">
                    Fictional Sample Data Notice: Charts showcase consistent mock school data
                    strictly for layout exploration; production workspaces evaluate user RBAC &amp;
                    tenant isolation prior to export.
                  </p>
                </PlateSwitchPanel>
              </EditorialReveal>
            </div>
          </div>
        </section>

        <ProductCrossNavigation related={related} />
      </div>
      <PageClose page="analytics" primaryHref={entry.ctaHref} />
    </PageLandmark>
  );
}
