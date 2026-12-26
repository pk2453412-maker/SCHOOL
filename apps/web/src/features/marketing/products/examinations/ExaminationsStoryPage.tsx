"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductCrossNavigation } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";

import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";

const examPipeline = [
  {
    step: "01",
    label: "Exam Planning",
    detail:
      "Validate room capacities, invigilator leaves, and holiday conflicts prior to date sheet publication.",
  },
  {
    step: "02",
    label: "Marks Entry",
    detail:
      "Assigned teachers enter component scores strictly within subject bounds—leaving absences uncoerced.",
  },
  {
    step: "03",
    label: "Moderation Review",
    detail:
      "Coordinators verify missing entries and component totals before freezing evaluation rounds.",
  },
  {
    step: "04",
    label: "Result Approval",
    detail: "Immutable result version hashes lock marks behind database governance checks.",
  },
  {
    step: "05",
    label: "Published Results",
    detail:
      "Verified guardians and own students inspect official report cards—zero draft mark leakage.",
  },
] as const;

type ReportViewTab = "subjects" | "periods" | "student";

const fictionalReportData = {
  studentLabel: "Sample Learner Profile · Cohort 10-A (Fictional Demonstration)",
  subjects: [
    { subject: "Mathematics", max: "100", obtained: "88", note: "Complete · Consistent" },
    { subject: "Science", max: "100", obtained: "84", note: "Lab Component Approved" },
    { subject: "English Literature", max: "100", obtained: "91", note: "Written & Oral Verified" },
    {
      subject: "History & Civics",
      max: "100",
      obtained: "Absent (Pending)",
      note: "Medical Absence — Not Scored as Zero",
    },
  ],
  periods: [
    {
      period: "Unit Assessment I",
      state: "Published",
      summary: "Internal rubric components consolidated",
    },
    {
      period: "Mid-Term Examination",
      state: "Published",
      summary: "Moderated & approved by Examination Cell",
    },
    {
      period: "Annual Evaluation",
      state: "Scheduled",
      summary: "Awaiting final marks entry & principal seal",
    },
  ],
} as const;

export function ExaminationsStoryPage() {
  const [selectedStageIdx, setSelectedStageIdx] = useState(0);
  const [reportTab, setReportTab] = useState<ReportViewTab>("subjects");

  const entry = getProductEntry("examinations");
  const related = getRelatedProductEntries(entry.relatedIds);
  const activeStage = examPipeline[selectedStageIdx] ?? examPipeline[0]!;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="examinations" />
      <div id="explore" className={s.experience} data-page="examinations">
        <section className={s.demo}>
          <div className={"marketing-container " + s.split}>
            <div>
              <div className={s.intro}>
                <p className={s.eyebrow}>Sample report card</p>
                <h2 className={s.title}>How a mark reaches a family.</h2>
                <p>Select a step to see who prepares, reviews and publishes a result.</p>
              </div>
              <div className="space-y-2 pt-2">
                <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#475467] uppercase">
                  Review stages
                </p>
                <div
                  className="grid gap-1.5"
                  role="tablist"
                  aria-label="Examination workflow stages"
                >
                  {examPipeline.map((stage, idx) => (
                    <button
                      key={stage.step}
                      type="button"
                      role="tab"
                      aria-selected={idx === selectedStageIdx}
                      onClick={() => setSelectedStageIdx(idx)}
                      className={cn(
                        "flex cursor-pointer items-center justify-between rounded-lg border px-4 py-2.5 text-left text-xs font-semibold transition-colors",
                        idx === selectedStageIdx
                          ? "border-[#3730A3] bg-[#3730A3] text-white"
                          : "border-[#E4E7EC] bg-[#F8FAFC] text-[#081B38] hover:border-[#3730A3]",
                      )}
                    >
                      <span>
                        {stage.step} · {stage.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className={s.example} data-dark={false}>
              <EditorialReveal
                delay={0.08}
                className="overflow-hidden rounded-2xl border border-[#081B38] bg-[#F8FAFC] shadow-xs lg:col-span-7"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] bg-[#3730A3] px-5 py-3 text-white">
                  <span className="font-mono text-xs font-semibold uppercase">
                    Sample report card
                  </span>
                  <span className="font-mono text-[10px] opacity-85">Fictional Results Only</span>
                </div>

                <div className="space-y-6 p-6 lg:p-8">
                  {/* Active Workflow Explanation */}
                  <PlateSwitchPanel switchKey={activeStage.step}>
                    <div className="space-y-1 rounded-lg border border-[#E4E7EC] bg-[#FFFFFF] p-4">
                      <span className="font-mono text-[11px] font-semibold text-[#3730A3]">
                        GATE {activeStage.step} · {activeStage.label.toUpperCase()}
                      </span>
                      <p className="text-sm text-[#081B38]">{activeStage.detail}</p>
                    </div>
                  </PlateSwitchPanel>

                  {/* Explorer Subtabs */}
                  <div
                    className="flex flex-wrap gap-2"
                    role="group"
                    aria-label="Report card explorer views"
                  >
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
                          "cursor-pointer rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors",
                          reportTab === t.id
                            ? "border-[#081B38] bg-[#081B38] text-white"
                            : "border-[#E4E7EC] bg-[#FFFFFF] text-[#081B38] hover:border-[#3730A3]",
                        )}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <PlateSwitchPanel switchKey={reportTab}>
                    {reportTab === "subjects" && (
                      <div className="overflow-hidden rounded-lg border border-[#E4E7EC] bg-[#FFFFFF]">
                        <div className="border-b border-[#E4E7EC] bg-[#F8FAFC] px-4 py-2 font-mono text-[11px] text-[#475467]">
                          {fictionalReportData.studentLabel}
                        </div>
                        <ul className="divide-y divide-[#E4E7EC]">
                          {fictionalReportData.subjects.map((sub) => (
                            <li
                              key={sub.subject}
                              className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div>
                                <p className="text-sm font-semibold text-[#081B38]">
                                  {sub.subject}
                                </p>
                                <p className="text-xs text-[#475467]">{sub.note}</p>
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
                      <div className="divide-y divide-[#E4E7EC] overflow-hidden rounded-lg border border-[#E4E7EC] bg-[#FFFFFF]">
                        {fictionalReportData.periods.map((per) => (
                          <div
                            key={per.period}
                            className="flex items-center justify-between gap-4 p-4"
                          >
                            <div>
                              <p className="text-sm font-semibold text-[#081B38]">{per.period}</p>
                              <p className="text-xs text-[#475467]">{per.summary}</p>
                            </div>
                            <span className="rounded-[2px] border border-[#3730A3]/40 bg-[#E0E7FF] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#3730A3]">
                              {per.state}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {reportTab === "student" && (
                      <div className="space-y-3 rounded-lg border border-[#081B38] bg-[#FFFFFF] p-5 text-sm text-[#475467]">
                        <div className="flex items-center gap-2 font-semibold text-[#081B38]">
                          <ShieldCheck className="size-4 text-[#3730A3]" aria-hidden="true" />
                          <span>Academic Integrity &amp; Student Privacy Invariants</span>
                        </div>
                        <ul className="space-y-2 text-xs text-[#081B38]">
                          <li>• Missing assessments never become 0 silently during averaging.</li>
                          <li>
                            • Unpaid fee balances do not automatically revoke examination hall admit
                            access.
                          </li>
                          <li>
                            • Public rankings are omitted to prevent punitive comparison of
                            learners.
                          </li>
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
      </div>
      <PageClose page="examinations" primaryHref={entry.ctaHref} />
    </main>
  );
}
