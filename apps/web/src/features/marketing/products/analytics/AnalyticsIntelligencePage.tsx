"use client";

import { useState } from "react";
import { cn } from "@arclivo/ui";
import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";
import { AvailabilityPill } from "../../shared/AvailabilityPill";
import { ContextualConversionBand } from "../../shared/ContextualConversionBand";
import { MarketingBreadcrumb } from "../../shared/MarketingBreadcrumb";
import { ProductCrossNavigation } from "../../shared/ProductCrossNavigation";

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
    summary: "Tracks completed registers cleanly while excluding holidays and flagging unmarked sheets separately.",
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
    summary: "Reflects posted minor-unit settlements per billing tier without mixing SaaS subscription revenue.",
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
    headline: "Track inquiry conversion cleanly through dossier stages.",
    summary: "Monitors progression from initial enquiry to reviewed eligibility and final section placement.",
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
    summary: "Measures approved marks submissions cleanly without publishing punitive class rank charts.",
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
    summary: "Separates regular campus attendance cleanly from pre-approved casual and medical leave.",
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
  const HeroHeading = embedded ? "h2" : "h1";
  const [datasetId, setDatasetId] = useState<SampleDataset["id"]>("student-attendance");
  const [period, setPeriod] = useState<"term1" | "term2" | "full">("term1");
  const [viewMode, setViewMode] = useState<"chart" | "table">("chart");

  const entry = getProductEntry("analytics");
  const related = getRelatedProductEntries(entry.relatedIds);
  const dataset = sampleDatasets.find((d) => d.id === datasetId) ?? sampleDatasets[0]!;
  const maxValue = datasetId === "admissions" ? 340 : 100;

  return (
    <PageLandmark id={embedded ? undefined : "main-content"} className="min-h-screen bg-[#FFFFFF]">
      {/* DEEP NAVY ANALYTICS HERO */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-10 pb-16 lg:pt-14 lg:pb-24">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Understand", href: "/product" },
              { label: "Analytics & Reports" },
            ]}
          />

          <EditorialReveal className="grid gap-10 lg:grid-cols-12 lg:items-end mb-12">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#0F172A] uppercase">
                  From Information to Understanding
                </span>
                <AvailabilityPill status={entry.availability} />
              </div>

              <HeroHeading className="marketing-hero-h1 marketing-hero-h1-compact text-[#161B22]">
                See the bigger picture.{" "}
                <span className="marketing-serif-emphasis text-[#3156D8]">
                  Understand
                </span>{" "}
                the details.
              </HeroHeading>
            </div>

            <p className="lg:col-span-5 marketing-lead">
              Inspect consistent operational, academic, and fee datasets structured with explicit units, accessible table alternatives, and CSV formula guards. Figures below are internally consistent fictional samples.
            </p>
          </EditorialReveal>

          {/* Interactive Sample Report Explorer */}
          <EditorialReveal delay={0.08} className="overflow-hidden rounded-[4px] border border-[#0F172A] bg-[#F5F3EE] shadow-xs">
            {/* Top Explorer Controls */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCDCD5] bg-[#0F172A] px-5 py-4 text-white">
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Select sample dataset">
                {sampleDatasets.map((ds) => (
                  <button
                    key={ds.id}
                    type="button"
                    role="tab"
                    aria-selected={ds.id === datasetId}
                    onClick={() => setDatasetId(ds.id)}
                    className={cn(
                      "rounded-[3px] px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors",
                      ds.id === datasetId
                        ? "bg-[#3156D8] text-white"
                        : "bg-white/10 text-[#AEB6C1] hover:text-white",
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
                      "rounded-[3px] border px-2.5 py-1 font-mono text-[10px] cursor-pointer transition-colors",
                      period === p
                        ? "border-[#FFCB70] bg-[#FFCB70] text-[#161B22] font-semibold"
                        : "border-white/25 text-[#AEB6C1] hover:text-white",
                    )}
                  >
                    {p === "term1" ? "Term I" : p === "term2" ? "Term II" : "Full Session"}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setViewMode((v) => (v === "chart" ? "table" : "chart"))}
                  className="rounded-[3px] border border-white/30 bg-white/10 px-2.5 py-1 font-mono text-[10px] text-white hover:bg-white/20 transition-colors cursor-pointer"
                >
                  {viewMode === "chart" ? "View Accessible Table" : "View Bar Visualization"}
                </button>
              </div>
            </div>

            <PlateSwitchPanel switchKey={`${dataset.id}-${viewMode}`} className="p-6 lg:p-10 space-y-6">
              <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[#DCDCD5] pb-4">
                <div>
                  <h2 className="marketing-h3 text-[#161B22]">{dataset.headline}</h2>
                  <p className="mt-1 text-sm text-[#565D69]">{dataset.summary}</p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#0F172A]">
                  Unit: {dataset.unitLabel}
                </span>
              </div>

              {viewMode === "chart" ? (
                <div className="rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-5">
                  {dataset.bars.map((bar) => {
                    const value = bar[period];
                    const widthPct = Math.min(100, Math.round((value / maxValue) * 100));
                    return (
                      <div key={bar.label} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-semibold text-[#161B22]">
                          <span>{bar.label}</span>
                          <span className="font-mono text-[#3156D8] tabular-nums">
                            {datasetId === "admissions" ? `${value} applicants` : `${value}%`}
                          </span>
                        </div>
                        <div className="h-4 w-full overflow-hidden rounded-[2px] bg-[#F5F3EE] border border-[#DCDCD5]">
                          <div
                            className="h-full bg-[#0F172A] transition-all duration-300"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF]">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#DCDCD5] bg-[#F9F8F4] font-mono text-[11px] uppercase text-[#565D69]">
                      <tr>
                        <th className="px-4 py-3">Segment</th>
                        <th className="px-4 py-3">Selected Period Value</th>
                        <th className="px-4 py-3">Measurement Unit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCDCD5]">
                      {dataset.bars.map((bar) => (
                        <tr key={bar.label}>
                          <td className="px-4 py-3 font-semibold text-[#161B22]">{bar.label}</td>
                          <td className="px-4 py-3 font-mono text-[#3156D8]">{bar[period]}</td>
                          <td className="px-4 py-3 text-xs text-[#565D69]">{dataset.unitLabel}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="text-[11px] text-[#565D69]">
                Fictional Sample Data Notice: Charts showcase consistent mock school data strictly for layout exploration; production workspaces evaluate user RBAC &amp; tenant isolation prior to export.
              </p>
            </PlateSwitchPanel>
          </EditorialReveal>
        </div>
      </section>

      <ProductCrossNavigation related={related} />

      <ContextualConversionBand
        eyebrow="Institutional Intelligence"
        title="Turn verified term activity into clear trustee and leadership summaries."
        description={entry.longDescription}
        primaryLabel={entry.ctaLabel}
        primaryHref={entry.ctaHref}
        accentHex="#0F172A"
      />
    </PageLandmark>
  );
}
