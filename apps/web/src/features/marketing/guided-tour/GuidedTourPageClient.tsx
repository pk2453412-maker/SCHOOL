"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  RotateCcw,
  X,
} from "lucide-react";
import { cn } from "@arclivo/ui";
import { useMarketingLocale } from "@/features/marketing/localization";
import { AvailabilityPill } from "@/features/marketing/shared/AvailabilityPill";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
import { PlateSwitchPanel } from "@/features/marketing/motion/MarketingMotion";
import {
  TOUR_AUDIENCE_ROLES,
  TOUR_CHAPTERS,
  type TourAudienceRoleId,
} from "./tour-data";

export function GuidedTourPageClient() {
  const { pick, t } = useMarketingLocale();
  const [selectedAudience, setSelectedAudience] = useState<TourAudienceRoleId>("all");
  const [chapterIndex, setChapterIndex] = useState(0);

  const activeAudienceConfig =
    TOUR_AUDIENCE_ROLES.find((r) => r.id === selectedAudience) ?? TOUR_AUDIENCE_ROLES[0]!;

  const chapters = useMemo(
    () =>
      activeAudienceConfig.chapterIds
        .map((id) => TOUR_CHAPTERS.find((c) => c.id === id))
        .filter((item): item is (typeof TOUR_CHAPTERS)[number] => Boolean(item)),
    [activeAudienceConfig],
  );

  const safeIndex = Math.min(chapterIndex, Math.max(0, chapters.length - 1));
  const current = chapters[safeIndex] ?? TOUR_CHAPTERS[0]!;

  function selectAudience(audienceId: TourAudienceRoleId) {
    setSelectedAudience(audienceId);
    setChapterIndex(0);
  }

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      {/* Architectural Tour Header */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-10 lg:pt-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <MarketingBreadcrumb
              items={[{ label: "Home", href: "/" }, { label: "Guided Product Tour" }]}
            />
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setChapterIndex(0)}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#161B22] hover:border-[#161B22]"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                {t("tourRestart")}
              </button>
              <Link
                href="/product"
                className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#161B22] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#161B22] hover:bg-[#161B22] hover:text-white"
              >
                <X className="size-3.5" aria-hidden="true" />
                {t("tourExit")}
              </Link>
            </div>
          </div>

          <div className="mt-6 max-w-3xl space-y-4">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
              {t("tourBadge")}
            </span>
            <h1 className="marketing-hero-h1-compact text-[#161B22]">{t("tourTitle")}</h1>
            <p className="text-base leading-relaxed text-[#565D69]">
              {pick({
                en: "Select all ten architectural chapters or filter immediately to your role inside an educational institution.",
                hi: "सभी दस वास्तुशिल्प अध्यायों की यात्रा करें या विद्यालय में अपनी भूमिका के अनुसार मुख्य अध्याय देखें।",
              })}
            </p>
          </div>

          {/* Role Filter Lenses */}
          <div
            className="mt-6 flex flex-wrap gap-2"
            role="tablist"
            aria-label="Filter product tour by school role"
          >
            {TOUR_AUDIENCE_ROLES.map((roleOpt) => {
              const selected = selectedAudience === roleOpt.id;
              return (
                <button
                  key={roleOpt.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => selectAudience(roleOpt.id)}
                  className={cn(
                    "cursor-pointer rounded-[3px] border px-3.5 py-2 text-xs font-semibold transition-colors",
                    selected
                      ? "border-[#161B22] bg-[#161B22] text-white"
                      : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#3156D8]",
                  )}
                >
                  {pick(roleOpt.label)} ({roleOpt.chapterIds.length})
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Tour Stage */}
      <section className="marketing-container py-10 lg:py-14">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Architectural Chapter Index */}
          <aside className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-4 lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#DCDCD5] pb-2.5 text-xs">
              <span className="font-mono font-semibold uppercase tracking-wider text-[#3156D8]">
                Chapters ({safeIndex + 1}/{chapters.length})
              </span>
              <span className="text-[#565D69]">Jump freely</span>
            </div>

            <nav aria-label="Tour chapters list" className="space-y-1.5">
              {chapters.map((chapter, idx) => {
                const isCurrent = idx === safeIndex;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    aria-current={isCurrent ? "step" : undefined}
                    onClick={() => setChapterIndex(idx)}
                    className={cn(
                      "cursor-pointer flex w-full items-center justify-between rounded-[3px] border px-3 py-2.5 text-left text-xs transition-colors",
                      isCurrent
                        ? "border-[#3156D8] bg-[#E8EEFF] font-semibold text-[#161B22]"
                        : "border-transparent bg-[#FAF9F5] text-[#565D69] hover:border-[#DCDCD5] hover:text-[#161B22]",
                    )}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-[11px] font-semibold text-[#3156D8]">
                        {chapter.number}
                      </span>
                      <span className="truncate">{pick(chapter.title)}</span>
                    </span>
                    {chapter.status === "PREVIEW" ? (
                      <span className="shrink-0 rounded-[2px] border border-[#E3B252] bg-[#FFCB70]/35 px-1.5 py-0.5 font-mono text-[9px] text-[#3D2800]">
                        Preview
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Active Chapter Storytelling Canvas */}
          <div className="lg:col-span-8">
            <PlateSwitchPanel switchKey={current.id}>
              <article className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] overflow-hidden shadow-sm">
                {/* Chapter Header */}
                <div className="border-b border-[#DCDCD5] bg-[#161B22] p-6 sm:p-8 text-white">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#FFCB70]">
                      Chapter {current.number} · {pick(activeAudienceConfig.label)}
                    </span>
                    <AvailabilityPill status={current.status} />
                  </div>
                  <h2 className="mt-3 marketing-section-h2 text-white">
                    {pick(current.title)}
                  </h2>
                </div>

                {/* Progress Indicator */}
                <div className="h-1.5 w-full bg-[#EFECE5]" aria-hidden="true">
                  <div
                    className="h-full bg-[#3156D8] transition-all duration-300"
                    style={{ width: `${Math.round(((safeIndex + 1) / chapters.length) * 100)}%` }}
                  />
                </div>

                {/* Structured Narrative */}
                <div className="p-6 sm:p-8 space-y-6">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FAF9F5] p-4 space-y-1.5">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B45309]">
                        Campus Challenge
                      </p>
                      <p className="text-sm leading-relaxed text-[#161B22]">
                        {pick(current.problem)}
                      </p>
                    </div>
                    <div className="rounded-[4px] border border-[#3156D8]/30 bg-[#F5F7FF] p-4 space-y-1.5">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3156D8]">
                        Connected Campus Workflow
                      </p>
                      <p className="text-sm leading-relaxed text-[#161B22]">
                        {pick(current.workflow)}
                      </p>
                    </div>
                  </div>

                  {/* Architectural Safeguards & Outcome */}
                  <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-5 space-y-3">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#565D69]">
                      Verified System Behavior
                    </p>
                    <ul className="space-y-2.5">
                      {current.visualPoints.map((pt, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm text-[#161B22]">
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
                          <span>{pick(pt)}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="border-t border-[#DCDCD5] pt-3 text-sm text-[#565D69]">
                      <strong className="text-[#161B22]">Institutional Outcome:</strong>{" "}
                      {pick(current.outcome)}
                    </div>
                  </div>

                  {/* Action Links + Prev/Next */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#DCDCD5] pt-5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Link
                        href={current.interactiveRoute}
                        className="inline-flex h-10 items-center gap-2 rounded-[3px] bg-[#3156D8] px-4 text-xs font-semibold text-white hover:bg-[#2746B9]"
                      >
                        <Compass className="size-3.5" aria-hidden="true" />
                        <span>{pick(current.interactiveLabel)}</span>
                      </Link>
                      <Link
                        href={current.relatedHref}
                        className="inline-flex h-10 items-center rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-4 text-xs font-semibold text-[#161B22] hover:border-[#161B22]"
                      >
                        Read Module Spec
                      </Link>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={safeIndex === 0}
                        onClick={() => setChapterIndex((i) => Math.max(0, i - 1))}
                        className="cursor-pointer inline-flex h-10 items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-white px-3.5 text-xs font-semibold text-[#161B22] disabled:cursor-not-allowed disabled:opacity-45 hover:border-[#161B22]"
                      >
                        <ArrowLeft className="size-3.5" aria-hidden="true" />
                        <span>{t("tourPrev")}</span>
                      </button>
                      <button
                        type="button"
                        disabled={safeIndex >= chapters.length - 1}
                        onClick={() =>
                          setChapterIndex((i) => Math.min(chapters.length - 1, i + 1))
                        }
                        className="cursor-pointer inline-flex h-10 items-center gap-1.5 rounded-[3px] bg-[#161B22] px-4 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45 hover:bg-[#2C3442]"
                      >
                        <span>{t("tourNext")}</span>
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            </PlateSwitchPanel>
          </div>
        </div>
      </section>
    </main>
  );
}
