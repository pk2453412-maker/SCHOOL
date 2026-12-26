"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CheckSquare, Download, Printer } from "lucide-react";
import { cn } from "@arclivo/ui";
import { useMarketingLocale } from "@/features/marketing/localization";
import { StartPanel } from "../public-pages/Editorial";
import s from "../reading/reading.module.css";
import { IMPLEMENTATION_CHECKLIST_ITEMS, IMPLEMENTATION_STAGES } from "./implementation-data";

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
    <main className={s.page + " " + s.lessons} id="main-content">
      <StartPanel
        dark
        en={[
          "Implementation",
          "Prepare for",
          "the first term.",
          "Walk through each stage with your school team. Use the checklist to keep track of the work before launch.",
        ]}
        hi={[
          "कार्यान्वयन",
          "पहले सत्र की",
          "तैयारी करें।",
          "अपनी टीम के साथ सभी चरण देखें और चेकलिस्ट से तैयारी का हिसाब रखें।",
        ]}
      />{" "}
      <section className="marketing-container space-y-12 py-10 lg:py-14">
        {/* 10-Stage Interactive Architecture */}
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <div className="space-y-1.5 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-4 lg:col-span-5">
            {IMPLEMENTATION_STAGES.map((stage) => {
              const selected = stage.id === activeStage.id;
              return (
                <button
                  key={stage.id}
                  aria-pressed={selected}
                  type="button"
                  onClick={() => setSelectedStageId(stage.id)}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors",
                    selected
                      ? "border-[#081B38] bg-[#081B38] font-semibold text-white"
                      : "border-transparent bg-[#F8FAFC] text-[#081B38] hover:border-[#E4E7EC]",
                  )}
                >
                  <span className="font-mono text-[11px] font-semibold">{stage.number}</span>
                  <span>{pick(stage.title)}</span>
                </button>
              );
            })}
          </div>

          <article className="space-y-6 rounded-2xl border border-[#081B38] bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-7">
            <div className="border-b border-[#E4E7EC] pb-4">
              <span className="font-mono text-xs font-semibold text-[#1746D1] uppercase">
                Stage {activeStage.number} of 10
              </span>
              <h2 className="marketing-h3 mt-1 text-[#081B38]">{pick(activeStage.title)}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#475467]">
                {pick(activeStage.objective)}
              </p>
            </div>

            <div className="grid gap-5 text-xs sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4">
                <p className="font-mono text-[10px] font-semibold text-[#475467] uppercase">
                  Prerequisites
                </p>
                <ul className="list-disc space-y-1.5 pl-4 text-[#081B38]">
                  {activeStage.prerequisites.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4">
                <p className="font-mono text-[10px] font-semibold text-[#1746D1] uppercase">
                  Practical Activities
                </p>
                <ul className="list-disc space-y-1.5 pl-4 text-[#081B38]">
                  {activeStage.practicalTasks.map((task) => (
                    <li key={task}>{task}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-xl border border-[#BCE6CB] bg-[#ECFDF3] p-4 text-xs text-[#0F3B24]">
              <strong>Stage Completion Criteria:</strong> {activeStage.completionCriteria}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Link
                href={activeStage.relatedDocHref}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#1746D1] px-4 text-xs font-semibold text-white hover:bg-[#1238A8]"
              >
                <span>{activeStage.relatedDocLabel}</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
              <span className="font-mono text-[11px] text-[#475467]">
                Informational guide · Zero prospect data stored
              </span>
            </div>
          </article>
        </div>

        {/* Printable / Downloadable School Preparation Checklist */}
        <div className="space-y-5 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E7EC] pb-4">
            <div>
              <span className="font-mono text-xs font-semibold tracking-wider text-[#1746D1] uppercase">
                Local Preparation Checklist ({checkedItems.length}/
                {IMPLEMENTATION_CHECKLIST_ITEMS.length} Ready)
              </span>
              <h2 className="marketing-h3 text-[#081B38]">
                School Data &amp; Governance Preparation List
              </h2>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#081B38]"
              >
                <Printer className="size-3.5" aria-hidden="true" />
                Print
              </button>
              <button
                type="button"
                onClick={handleDownloadChecklist}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#081B38] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Download className="size-3.5" aria-hidden="true" />
                Download Checklist (.txt)
              </button>
            </div>
          </div>

          <div className="grid gap-3 text-xs md:grid-cols-2 lg:grid-cols-3">
            {IMPLEMENTATION_CHECKLIST_ITEMS.map((item, idx) => {
              const checked = checkedItems.includes(idx);
              return (
                <label
                  key={idx}
                  className={cn(
                    "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 transition-colors",
                    checked
                      ? "border-[#1746D1] bg-[#F5F7FF]"
                      : "border-[#E4E7EC] bg-[#F8FAFC] hover:border-[#081B38]",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleChecklistItem(idx)}
                    className="mt-0.5 accent-[#1746D1]"
                  />
                  <span className="leading-relaxed text-[#081B38]">{item}</span>
                </label>
              );
            })}
          </div>
          <p className="flex items-center gap-1.5 text-[11px] text-[#475467]">
            <CheckSquare className="size-3.5 text-[#1746D1]" aria-hidden="true" />
            Interactive state remains local to your browser; not a migration SLA guarantee.
          </p>
        </div>
      </section>
    </main>
  );
}
