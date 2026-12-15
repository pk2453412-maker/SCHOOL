"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CheckSquare, Download, Printer } from "lucide-react";
import { cn } from "@arclivo/ui";
import { useMarketingLocale } from "@/features/marketing/localization";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
import {
  IMPLEMENTATION_CHECKLIST_ITEMS,
  IMPLEMENTATION_STAGES,
} from "./implementation-data";

export function ImplementationPageClient() {
  const { pick } = useMarketingLocale();
  const [selectedStageId, setSelectedStageId] = useState<string>(IMPLEMENTATION_STAGES[0]!.id);
  const [checkedItems, setCheckedItems] = useState<number[]>([]);

  const activeStage =
    IMPLEMENTATION_STAGES.find((s) => s.id === selectedStageId) ?? IMPLEMENTATION_STAGES[0]!;

  function toggleChecklistItem(idx: number) {
    setCheckedItems((prev) =>
      prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx],
    );
  }

  function handleDownloadChecklist() {
    const text = [
      "ARCLIVO SCHOOL CLOUD — INSTITUTIONAL IMPLEMENTATION PREPARATION CHECKLIST",
      "Informational guide only (never collects or uploads school data; not a migration SLA guarantee).",
      "",
      ...IMPLEMENTATION_CHECKLIST_ITEMS.map(
        (item, idx) => `[${checkedItems.includes(idx) ? "x" : " "}] ${idx + 1}. ${item}`,
      ),
    ].join("\n");

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "arclivo-implementation-checklist.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-12 lg:pt-14">
          <MarketingBreadcrumb
            items={[{ label: "Home", href: "/" }, { label: "School Implementation" }]}
          />

          <div className="mt-6 max-w-3xl space-y-4">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
              YOUR JOURNEY TO A CONNECTED CAMPUS · INFORMATIONAL GUIDE
            </span>
            <h1 className="marketing-hero-h1-compact text-[#161B22]">
              {pick({
                en: "From existing registers to one connected school.",
                hi: "मौजूदा रजिस्टरों से एक एकीकृत डिजिटल विद्यालय तक की यात्रा।",
              })}
            </h1>
            <p className="text-base leading-relaxed text-[#565D69]">
              {pick({
                en: "Explore all ten implementation stages visually without submitting leads or exposing institutional student records. Timelines vary responsibly by data cleanliness and campus structure.",
                hi: "बिना किसी पंजीकरण के दसों कार्यान्वयन चरणों और स्कूल तैयारी चेकलिस्ट का अध्ययन करें।",
              })}
            </p>
          </div>
        </div>
      </section>

      <section className="marketing-container py-10 lg:py-14 space-y-12">
        {/* 10-Stage Interactive Architecture */}
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-4 lg:col-span-5 space-y-1.5">
            {IMPLEMENTATION_STAGES.map((stage) => {
              const selected = stage.id === activeStage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setSelectedStageId(stage.id)}
                  className={cn(
                    "cursor-pointer flex w-full items-center gap-3 rounded-[3px] border px-3.5 py-2.5 text-left text-xs transition-colors",
                    selected
                      ? "border-[#161B22] bg-[#161B22] text-white font-semibold"
                      : "border-transparent bg-[#FAF9F5] text-[#161B22] hover:border-[#DCDCD5]",
                  )}
                >
                  <span className="font-mono text-[11px] font-semibold text-[#3156D8]">
                    {stage.number}
                  </span>
                  <span>{pick(stage.title)}</span>
                </button>
              );
            })}
          </div>

          <article className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-7 space-y-6">
            <div className="border-b border-[#DCDCD5] pb-4">
              <span className="font-mono text-xs font-semibold uppercase text-[#3156D8]">
                Stage {activeStage.number} of 10
              </span>
              <h2 className="mt-1 marketing-h3 text-[#161B22]">
                {pick(activeStage.title)}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#565D69]">
                {pick(activeStage.objective)}
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 text-xs">
              <div className="rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-4 space-y-2">
                <p className="font-mono text-[10px] font-semibold uppercase text-[#565D69]">
                  Prerequisites
                </p>
                <ul className="space-y-1.5 text-[#161B22] list-disc pl-4">
                  {activeStage.prerequisites.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-4 space-y-2">
                <p className="font-mono text-[10px] font-semibold uppercase text-[#3156D8]">
                  Practical Activities
                </p>
                <ul className="space-y-1.5 text-[#161B22] list-disc pl-4">
                  {activeStage.practicalTasks.map((task) => (
                    <li key={task}>{task}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-[3px] border border-[#BCE6CB] bg-[#ECFDF3] p-4 text-xs text-[#0F3B24]">
              <strong>Stage Completion Criteria:</strong> {activeStage.completionCriteria}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Link
                href={activeStage.relatedDocHref}
                className="inline-flex h-10 items-center gap-2 rounded-[3px] bg-[#3156D8] px-4 text-xs font-semibold text-white hover:bg-[#2746B9]"
              >
                <span>{activeStage.relatedDocLabel}</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
              <span className="font-mono text-[11px] text-[#565D69]">
                Informational guide · Zero prospect data stored
              </span>
            </div>
          </article>
        </div>

        {/* Printable / Downloadable School Preparation Checklist */}
        <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCDCD5] pb-4">
            <div>
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#3156D8]">
                Local Preparation Checklist ({checkedItems.length}/{IMPLEMENTATION_CHECKLIST_ITEMS.length} Ready)
              </span>
              <h2 className="marketing-h3 text-[#161B22]">
                School Data &amp; Governance Preparation List
              </h2>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-1.5 text-xs font-semibold text-[#161B22]"
              >
                <Printer className="size-3.5" aria-hidden="true" />
                Print
              </button>
              <button
                type="button"
                onClick={handleDownloadChecklist}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] bg-[#161B22] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Download className="size-3.5" aria-hidden="true" />
                Download Checklist (.txt)
              </button>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 text-xs">
            {IMPLEMENTATION_CHECKLIST_ITEMS.map((item, idx) => {
              const checked = checkedItems.includes(idx);
              return (
                <label
                  key={idx}
                  className={cn(
                    "flex cursor-pointer items-start gap-2.5 rounded-[3px] border p-3.5 transition-colors",
                    checked
                      ? "border-[#3156D8] bg-[#F5F7FF]"
                      : "border-[#DCDCD5] bg-[#FAF9F5] hover:border-[#161B22]",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleChecklistItem(idx)}
                    className="mt-0.5 accent-[#3156D8]"
                  />
                  <span className="leading-relaxed text-[#161B22]">{item}</span>
                </label>
              );
            })}
          </div>
          <p className="flex items-center gap-1.5 text-[11px] text-[#565D69]">
            <CheckSquare className="size-3.5 text-[#3156D8]" aria-hidden="true" />
            Interactive state remains local to your browser; not a migration SLA guarantee.
          </p>
        </div>
      </section>
    </main>
  );
}
