"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { marketingAvailabilityLabels, marketingRoutes } from "../config/marketing-config";
import { campusBuildings, type CampusBuilding } from "../content/campus-data";
import { CampusMasterIllustration } from "../illustrations/CampusMasterIllustration";
import { useMarketingLocale } from "../localization";
import { PlateSwitchPanel } from "../motion/MarketingMotion";

const heroChapters = [
  { label: "01 · Campus Map", href: marketingRoutes.sections.campus },
  { label: "02 · School Day", href: marketingRoutes.sections.schoolDay },
  { label: "03 · ERP Workbench", href: marketingRoutes.sections.productExperience },
  { label: "04 · Website Studio", href: marketingRoutes.sections.websiteStudio },
  { label: "05 · Mobile Suite", href: marketingRoutes.sections.mobileApps },
] as const;

export function Section01CampusHero() {
  const { locale, pick, t } = useMarketingLocale();
  const [selectedBuildingId, setSelectedBuildingId] =
    useState<CampusBuilding["id"]>("administration");

  const activeBuilding =
    campusBuildings.find((item) => item.id === selectedBuildingId) ?? campusBuildings[0]!;

  return (
    <section
      id="campus"
      aria-labelledby="hero-heading"
      className="relative border-b border-[#DCDCD5] bg-[#F5F3EE] marketing-blueprint-grid"
    >
      <div className="marketing-container pt-8 pb-8 sm:pt-10 lg:pt-14 lg:pb-12">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-x-10 lg:gap-y-6 lg:items-start">
          {/* Primary Editorial Typography & Actions (always first on both desktop & mobile) */}
          <div className="space-y-5 lg:col-span-5 lg:row-start-1">
            <div className="inline-flex items-center gap-2.5 rounded-[2px] border border-[#DCDCD5] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#161B22]">
              <span className="size-2 rounded-[1px] bg-[#3156D8]" aria-hidden="true" />
              <span className="font-mono tracking-[0.09em] uppercase text-[11px]">
                {pick({
                  en: "Enterprise Campus Architecture",
                  hi: "संयुक्त परिसर डिजिटल वास्तुकला",
                })}
              </span>
            </div>

            <h1 id="hero-heading" className="marketing-hero-h1 text-[#161B22]">
              {locale === "hi" ? (
                <>
                  विद्यालय केवल{" "}
                  <span className="marketing-font-devanagari font-semibold text-[#3156D8]">
                    कक्षाओं से बढ़कर हैं।
                  </span>{" "}
                  <span className="inline-block">हमारी प्रणाली भी।</span>
                </>
              ) : (
                <>
                  Schools are more than{" "}
                  <span className="marketing-font-serif italic font-normal text-[#3156D8]">
                    classrooms.
                  </span>{" "}
                  <span className="inline-block">So are we.</span>
                </>
              )}
            </h1>

            <p className="marketing-lead max-w-lg text-[#565D69]">
              {t("heroDescription")}
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={marketingRoutes.sections.schoolDay}
                className="inline-flex min-h-12 items-center gap-2 rounded-[3px] bg-[#3156D8] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#2746B9]"
              >
                <span>{pick({ en: "Explore the campus", hi: "परिसर प्रणाली देखें" })}</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/studio"
                className="inline-flex min-h-12 items-center gap-2 rounded-[3px] border border-[#161B22] bg-[#FFFFFF] px-5 text-sm font-semibold text-[#161B22] transition-colors hover:bg-[#161B22] hover:text-white"
              >
                <span>{t("heroPrimaryCta")}</span>
              </Link>
              <Link
                href={marketingRoutes.sections.bookDemo}
                className="inline-flex min-h-12 items-center gap-1.5 px-2 text-sm font-medium text-[#565D69] underline-offset-4 hover:text-[#3156D8] hover:underline"
              >
                <span>{pick({ en: "Book a demo", hi: "डेमो बुक करें" })}</span>
              </Link>
            </div>
          </div>

          {/* Right Interactive Architectural Campus Plate (appears right below CTAs on mobile, right column spanning both rows on desktop) */}
          <div className="lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:row-span-2">
            <CampusMasterIllustration
              selectedId={selectedBuildingId}
              onSelect={setSelectedBuildingId}
            />
          </div>

          {/* Selected Campus Wing Live Detail Panel */}
          <div
            role="region"
            aria-live="polite"
            aria-label={`Details for ${activeBuilding.name}`}
            className="marketing-plate p-5 lg:col-span-5 lg:row-start-2"
          >
            <PlateSwitchPanel switchKey={activeBuilding.id}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#3156D8]">
                    WING {activeBuilding.code}
                  </span>
                  <span className="text-xs font-semibold tracking-tight text-[#161B22]">
                    {activeBuilding.name}
                  </span>
                </div>
                <span className="rounded-[2px] border border-[#DCDCD5] bg-[#F5F3EE] px-2 py-0.5 text-[10px] font-medium text-[#565D69]">
                  {marketingAvailabilityLabels[activeBuilding.status]}
                </span>
              </div>

              <p className="mt-3 marketing-font-display text-base font-semibold leading-snug text-[#161B22]">
                {activeBuilding.headline}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#565D69]">
                {activeBuilding.description}
              </p>

              <div className="mt-4 rounded-r-[2px] border-l-2 border-[#3156D8] bg-[#F9F8F4] px-3.5 py-2.5">
                <p className="font-mono text-[10px] font-semibold tracking-[0.1em] text-[#3156D8] uppercase">
                  {activeBuilding.useCaseTitle}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#161B22]">
                  {activeBuilding.schoolUseCase}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between pt-1">
                <span className="text-[11px] font-medium text-[#565D69]">
                  Pillar · {activeBuilding.pillar}
                </span>
                <Link
                  href={activeBuilding.ctaHref}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#3156D8] hover:text-[#2746B9]"
                >
                  <span>{activeBuilding.ctaLabel}</span>
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </PlateSwitchPanel>
          </div>
        </div>

        {/* Lower Architectural Chapter Navigation Bar */}
        <div className="mt-10 border-t border-[#DCDCD5] pt-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <span className="font-mono text-[11px] tracking-[0.12em] text-[#565D69] uppercase">
              Architectural Index · Navigate Page Chapters
            </span>
            <nav aria-label="Homepage sections index" className="flex flex-wrap items-center gap-2">
              {heroChapters.map((chapter) => (
                <Link
                  key={chapter.label}
                  href={chapter.href}
                  className="rounded-[2px] border border-[#DCDCD5] bg-[#FFFFFF]/80 px-3 py-1.5 font-mono text-[11px] font-medium text-[#161B22] transition-colors hover:border-[#3156D8] hover:bg-[#FFFFFF] hover:text-[#3156D8]"
                >
                  {chapter.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </div>
    </section>
  );
}
