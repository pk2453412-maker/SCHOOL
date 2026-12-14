"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { marketingAvailabilityLabels, marketingRoutes } from "../config/marketing-config";
import { campusBuildings, type CampusBuilding } from "../content/campus-data";
import { CampusMasterIllustration } from "../illustrations/CampusMasterIllustration";

const heroChapters = [
  { label: "01 · Campus Map", href: marketingRoutes.sections.campus },
  { label: "02 · School Day", href: marketingRoutes.sections.schoolDay },
  { label: "03 · ERP Workbench", href: marketingRoutes.sections.productExperience },
  { label: "04 · Website Studio", href: marketingRoutes.sections.websiteStudio },
  { label: "05 · Mobile Suite", href: marketingRoutes.sections.mobileApps },
] as const;

export function Section01CampusHero() {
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
      <div className="marketing-container pt-10 pb-8 lg:pt-14 lg:pb-12">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left 40% (5 columns): Editorial Typography & Story Context */}
          <div className="space-y-6 lg:col-span-5">
            <div className="inline-flex items-center gap-2.5 border border-[#DCDCD5] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#161B22]">
              <span className="size-2 bg-[#3156D8]" aria-hidden="true" />
              <span className="font-mono tracking-[0.08em] uppercase text-[11px]">
                Enterprise Campus Architecture
              </span>
            </div>

            <h1 id="hero-heading" className="marketing-hero-h1 text-[#161B22]">
              Schools are more than{" "}
              <span className="marketing-font-serif italic font-normal text-[#3156D8]">
                classrooms.
              </span>{" "}
              So are we.
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-[#565D69] sm:text-lg">
              One digital ecosystem bringing your school’s people, processes, learning, and public identity together on an isolated institutional foundation.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={marketingRoutes.sections.schoolDay}
                className="inline-flex h-12 items-center gap-2 bg-[#3156D8] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#2746B9]"
              >
                <span>Explore the campus</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href={marketingRoutes.sections.bookDemo}
                className="inline-flex h-12 items-center gap-2 border border-[#161B22] bg-[#FFFFFF] px-6 text-sm font-semibold text-[#161B22] transition-colors hover:bg-[#161B22] hover:text-white"
              >
                <span>Book a demo</span>
              </Link>
            </div>

            {/* Selected Campus Wing Live Detail Panel */}
            <div
              role="region"
              aria-live="polite"
              aria-label={`Details for ${activeBuilding.name}`}
              className="mt-6 border border-[#DCDCD5] bg-[#FFFFFF] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#3156D8]">
                    WING {activeBuilding.code}
                  </span>
                  <span className="text-xs font-semibold tracking-tight text-[#161B22]">
                    {activeBuilding.name}
                  </span>
                </div>
                <span className="border border-[#DCDCD5] bg-[#F5F3EE] px-2 py-0.5 text-[10px] font-medium text-[#565D69]">
                  {marketingAvailabilityLabels[activeBuilding.status]}
                </span>
              </div>

              <p className="mt-3 marketing-font-display text-base font-semibold leading-snug text-[#161B22]">
                {activeBuilding.headline}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#565D69]">
                {activeBuilding.description}
              </p>

              <div className="mt-4 border-l-2 border-[#3156D8] bg-[#F9F8F4] px-3.5 py-2.5">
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
            </div>
          </div>

          {/* Right 60% (7 columns): Interactive Architectural Campus Plate */}
          <div className="lg:col-span-7">
            <CampusMasterIllustration
              selectedId={selectedBuildingId}
              onSelect={setSelectedBuildingId}
            />
          </div>
        </div>

        {/* Lower Architectural Chapter Navigation Bar */}
        <div className="mt-10 border-t border-[#DCDCD5] pt-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="font-mono text-[11px] tracking-[0.12em] text-[#565D69] uppercase">
              Architectural Index · Navigate Page Chapters
            </span>
            <nav aria-label="Homepage sections index" className="flex flex-wrap items-center gap-x-6 gap-y-2">
              {heroChapters.map((chapter) => (
                <Link
                  key={chapter.label}
                  href={chapter.href}
                  className="font-mono text-xs font-medium text-[#161B22] transition-colors hover:text-[#3156D8]"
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
