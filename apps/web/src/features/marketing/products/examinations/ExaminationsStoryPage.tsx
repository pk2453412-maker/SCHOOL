"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";
import { AvailabilityPill } from "../../shared/AvailabilityPill";
import { ContextualConversionBand } from "../../shared/ContextualConversionBand";
import { MarketingBreadcrumb } from "../../shared/MarketingBreadcrumb";
import { ProductCrossNavigation } from "../../shared/ProductCrossNavigation";
import { editorialPhotos } from "../../content/editorial-photos";
import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";
import { EditorialImage, editorialImageSizes } from "../../shared/EditorialImage";

const examPipeline = [
  { step: "01", label: "Exam Planning", detail: "Validate room capacities, invigilator leaves, and holiday conflicts prior to date sheet publication." },
  { step: "02", label: "Marks Entry", detail: "Assigned teachers enter component scores strictly within subject bounds—leaving absences uncoerced." },
  { step: "03", label: "Moderation Review", detail: "Coordinators verify missing entries and component totals before freezing evaluation rounds." },
  { step: "04", label: "Result Approval", detail: "Immutable result version hashes lock marks behind database governance checks." },
  { step: "05", label: "Published Results", detail: "Verified guardians and own students inspect official report cards—zero draft mark leakage." },
] as const;

type ReportViewTab = "subjects" | "periods" | "student";

const fictionalReportData = {
  studentLabel: "Sample Learner Profile · Cohort 10-A (Fictional Demonstration)",
  subjects: [
    { subject: "Mathematics", max: "100", obtained: "88", note: "Complete · Consistent" },
    { subject: "Science", max: "100", obtained: "84", note: "Lab Component Approved" },
    { subject: "English Literature", max: "100", obtained: "91", note: "Written & Oral Verified" },
    { subject: "History & Civics", max: "100", obtained: "Absent (Pending)", note: "Medical Absence — Not Scored as Zero" },
  ],
  periods: [
    { period: "Unit Assessment I", state: "Published", summary: "Internal rubric components consolidated" },
    { period: "Mid-Term Examination", state: "Published", summary: "Moderated & approved by Examination Cell" },
    { period: "Annual Evaluation", state: "Scheduled", summary: "Awaiting final marks entry & principal seal" },
  ],
} as const;

export function ExaminationsStoryPage() {
  const [selectedStageIdx, setSelectedStageIdx] = useState(0);
  const [reportTab, setReportTab] = useState<ReportViewTab>("subjects");

  const entry = getProductEntry("examinations");
  const related = getRelatedProductEntries(entry.relatedIds);
  const activeStage = examPipeline[selectedStageIdx] ?? examPipeline[0]!;

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      {/* INDIGO SPECTRUM HERO */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-10 pb-16 lg:pt-14 lg:pb-24">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Educate", href: "/product" },
              { label: "Examinations" },
            ]}
          />

          <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
            <EditorialReveal className="space-y-6 lg:col-span-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#3730A3] uppercase">
                  The Academic Progress Story
                </span>
                <AvailabilityPill status={entry.availability} />
              </div>

              <h1 className="marketing-hero-h1 marketing-hero-h1-compact text-[#161B22]">
                See progress{" "}
                <span className="marketing-serif-emphasis text-[#3730A3]">
                  beyond
                </span>{" "}
                the final grade.
              </h1>

              <p className="marketing-lead">
                Examinations combine clash-free planning, subject-teacher mark entry locks, immutable approval versions, and transparent transcripts that protect student dignity—never publishing school-wide rank tables.
              </p>

              {/* 5-Stage Gate Rail */}
              <div className="space-y-2 pt-2">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#565D69]">
                  Assessment Governance Sequence
                </p>
                <div className="grid gap-1.5" role="tablist" aria-label="Examination workflow stages">
                  {examPipeline.map((stage, idx) => (
                    <button
                      key={stage.step}
                      type="button"
                      role="tab"
                      aria-selected={idx === selectedStageIdx}
                      onClick={() => setSelectedStageIdx(idx)}
                      className={cn(
                        "flex items-center justify-between rounded-[3px] border px-4 py-2.5 text-left text-xs font-semibold cursor-pointer transition-colors",
                        idx === selectedStageIdx
                          ? "border-[#3730A3] bg-[#3730A3] text-white"
                          : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#3730A3]",
                      )}
                    >
                      <span>{stage.step} · {stage.label}</span>
                      <span className="font-mono text-[10px] opacity-80">Gate</span>
                    </button>
                  ))}
                </div>
              </div>
              <EditorialImage
                photo={editorialPhotos["school-assessment-classroom"]}
                sizes={editorialImageSizes.half}
                className="aspect-[4/3] sm:aspect-video"
                imageClassName="object-[center_44%]"
              />
            </EditorialReveal>

            {/* Right Interactive Fictional Report Card Showcase */}
            <EditorialReveal delay={0.08} className="overflow-hidden rounded-[4px] border border-[#161B22] bg-[#F5F3EE] shadow-xs lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] bg-[#3730A3] px-5 py-3 text-white">
                <span className="font-mono text-xs font-semibold uppercase">
                  Illustrative Report Card Demonstration
                </span>
                <span className="font-mono text-[10px] opacity-85">Fictional Results Only</span>
              </div>

              <div className="p-6 lg:p-8 space-y-6">
                {/* Active Workflow Explanation */}
                <PlateSwitchPanel switchKey={activeStage.step}>
                  <div className="rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] p-4 space-y-1">
                    <span className="font-mono text-[11px] font-semibold text-[#3730A3]">
                      GATE {activeStage.step} · {activeStage.label.toUpperCase()}
                    </span>
                    <p className="text-sm text-[#161B22]">{activeStage.detail}</p>
                  </div>
                </PlateSwitchPanel>

                {/* Explorer Subtabs */}
                <div className="flex flex-wrap gap-2" role="group" aria-label="Report card explorer views">
                  {(
                    [
                      { id: "subjects", label: "Subject Performance" },
                      { id: "periods", label: "Assessment Periods" },
                      { id: "student", label: "Safeguarding Rules" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={reportTab === t.id}
                      onClick={() => setReportTab(t.id)}
                      className={cn(
                        "rounded-[3px] border px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors",
                        reportTab === t.id
                          ? "border-[#161B22] bg-[#161B22] text-white"
                          : "border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22] hover:border-[#3730A3]",
                      )}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <PlateSwitchPanel switchKey={reportTab}>
                  {reportTab === "subjects" && (
                    <div className="overflow-hidden rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF]">
                      <div className="border-b border-[#DCDCD5] bg-[#F9F8F4] px-4 py-2 font-mono text-[11px] text-[#565D69]">
                        {fictionalReportData.studentLabel}
                      </div>
                      <ul className="divide-y divide-[#DCDCD5]">
                        {fictionalReportData.subjects.map((sub) => (
                          <li
                            key={sub.subject}
                            className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <p className="text-sm font-semibold text-[#161B22]">{sub.subject}</p>
                              <p className="text-xs text-[#565D69]">{sub.note}</p>
                            </div>
                            <span className="font-mono text-xs font-semibold text-[#3730A3]">
                              {sub.obtained === "Absent (Pending)"
                                ? sub.obtained
                                : `${sub.obtained} / ${sub.max}`}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {reportTab === "periods" && (
                    <div className="overflow-hidden rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] divide-y divide-[#DCDCD5]">
                      {fictionalReportData.periods.map((per) => (
                        <div key={per.period} className="p-4 flex items-center justify-between gap-4">
                          <div>
                            <p className="text-sm font-semibold text-[#161B22]">{per.period}</p>
                            <p className="text-xs text-[#565D69]">{per.summary}</p>
                          </div>
                          <span className="rounded-[2px] border border-[#3730A3]/40 bg-[#E0E7FF] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#3730A3]">
                            {per.state}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {reportTab === "student" && (
                    <div className="rounded-[3px] border border-[#161B22] bg-[#FFFFFF] p-5 space-y-3 text-sm text-[#565D69]">
                      <div className="flex items-center gap-2 font-semibold text-[#161B22]">
                        <ShieldCheck className="size-4 text-[#3730A3]" aria-hidden="true" />
                        <span>Academic Integrity &amp; Student Privacy Invariants</span>
                      </div>
                      <ul className="space-y-2 text-xs text-[#161B22]">
                        <li>• Missing assessments never become 0 silently during averaging.</li>
                        <li>• Unpaid fee balances do not automatically revoke examination hall admit access.</li>
                        <li>• Public rankings are omitted to prevent punitive comparison of learners.</li>
                      </ul>
                    </div>
                  )}
                </PlateSwitchPanel>
              </div>
            </EditorialReveal>
          </div>
        </div>
      </section>

      <ProductCrossNavigation related={related} />

      <ContextualConversionBand
        eyebrow="Examination Governance"
        title="Standardize planning, moderation locks, and transcript release."
        description={entry.longDescription}
        primaryLabel={entry.ctaLabel}
        primaryHref={entry.ctaHref}
        accentHex="#3730A3"
      />
    </main>
  );
}
