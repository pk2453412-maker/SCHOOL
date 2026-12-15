"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { cn } from "@arclivo/ui";
import { schoolDayChapters, type SchoolDayChapter } from "../content/school-day-data";
import { editorialPhotos } from "../content/editorial-photos";
import { EditorialReveal, PlateSwitchPanel, STUDIO_EASE } from "../motion/MarketingMotion";
import { EditorialImage, type EditorialPhoto } from "../shared/EditorialImage";

const chapterPhotos: Record<SchoolDayChapter["id"], EditorialPhoto> = {
  morning: editorialPhotos["school-morning-arrival"],
  classroom: editorialPhotos["connected-classroom"],
  fees: editorialPhotos["parent-school-connection"],
  "evening-work": editorialPhotos["student-evening-study"],
  leadership: editorialPhotos["principal-evening-review"],
};

export function Section03SchoolDayStory() {
  const [activeId, setActiveId] = useState<SchoolDayChapter["id"]>("morning");
  const active =
    schoolDayChapters.find((chapter) => chapter.id === activeId) ?? schoolDayChapters[0]!;
  const photo = chapterPhotos[active.id];

  return (
    <section
      id="school-day"
      aria-labelledby="school-day-heading"
      className="border-b border-[#2C3442] bg-[#161B22] text-white marketing-blueprint-grid-dark"
    >
      <div className="marketing-container py-18 lg:py-26">
        <EditorialReveal>
          {/* Section Heading */}
          <div className="flex flex-col gap-6 border-b border-[#2C3442] pb-10 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl space-y-3">
              <span className="marketing-eyebrow text-[#FFCB70]">
                03 / A DAY IN A CONNECTED CAMPUS
              </span>
              <h2 id="school-day-heading" className="marketing-section-h2 text-white">
                How one school day runs without fragmented tools.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-[#AEB6C1]">
              Follow five illustrative chapters across a regular campus day—showing how morning registers, lessons, parent fee clarity, and principal oversight share one truth.
            </p>
          </div>

          {/* Interactive Chapter Selector Strip */}
          <div
            role="tablist"
            aria-label="Daily campus timeline chapters"
            className="mt-8 grid gap-2 sm:grid-cols-2 lg:grid-cols-5"
          >
            {schoolDayChapters.map((chapter) => {
              const isSelected = chapter.id === activeId;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`school-day-panel-${chapter.id}`}
                  onClick={() => setActiveId(chapter.id)}
                  className={cn(
                    "marketing-dark-focus relative flex flex-col items-start rounded-[3px] border p-4 text-left transition-colors cursor-pointer",
                    isSelected
                      ? "border-[#FFCB70] bg-[#1E2530] text-white"
                      : "border-[#2C3442] bg-[#12161D] text-[#AEB6C1] hover:border-[#728EF5] hover:text-white",
                  )}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="school-day-active-bar"
                      transition={{ duration: 0.25, ease: STUDIO_EASE }}
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-[2px] bg-[#FFCB70]"
                    />
                  )}
                  <span
                    className={cn(
                      "font-mono text-xs font-semibold",
                      isSelected ? "text-[#FFCB70]" : "text-[#728EF5]",
                    )}
                  >
                    {chapter.time}
                  </span>
                  <span className="mt-1.5 marketing-font-display text-sm font-semibold leading-snug text-white">
                    {chapter.title}
                  </span>
                  <span className="mt-1 text-[11px] text-[#AEB6C1]">{chapter.roleBadge}</span>
                </button>
              );
            })}
          </div>

          {/* Active Chapter Panel */}
          <div
            id={`school-day-panel-${active.id}`}
            role="tabpanel"
            className="mt-8 rounded-[4px] border border-[#2C3442] bg-[#1E2530] p-6 lg:p-10"
          >
            <PlateSwitchPanel switchKey={active.id} className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="space-y-6 lg:col-span-6">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-[2px] bg-[#3156D8] px-2.5 py-1 font-mono text-xs font-semibold text-white">
                    {active.time}
                  </span>
                  <span className="font-mono text-xs text-[#FFCB70] uppercase tracking-[0.12em]">
                    {active.phaseNumber} · {active.roleBadge}
                  </span>
                </div>

                <h3 className="marketing-h3 text-white">{active.headline}</h3>
                <p className="text-base leading-relaxed text-[#AEB6C1]">{active.summary}</p>

                <div className="space-y-2.5 border-t border-[#2C3442] pt-5">
                  <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#AEB6C1]">
                    Coordinated Capabilities
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {active.activeTouchpoints.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-[2px] border border-[#2C3442] bg-[#161B22] px-3 py-1 text-xs font-medium text-[#BCE6CB]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-5 lg:col-span-6">
                <EditorialImage
                  photo={photo}
                  sizes="(min-width: 1440px) 608px, (min-width: 1024px) 42vw, calc(100vw - 5.5rem)"
                  className="aspect-[16/10] border-[#2C3442] bg-[#12161D]"
                  imageClassName="object-[center_38%]"
                  transition
                />

                {/* Structured Sample Activity Feed */}
                <div className="rounded-[3px] border border-[#2C3442] bg-[#12161D] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2C3442] pb-2.5">
                    <span className="font-mono text-[11px] text-[#AEB6C1]">
                      {active.sampleSnapshot.caption}
                    </span>
                    <span className="font-mono text-[11px] text-[#BCE6CB]">
                      {active.sampleSnapshot.primaryMetricValue}
                    </span>
                  </div>
                  <ul className="divide-y divide-[#2C3442]">
                    {active.sampleSnapshot.items.map((row) => (
                      <li key={row.label} className="flex items-center justify-between gap-4 py-2.5 text-xs">
                        <div>
                          <p className="font-medium text-white">{row.label}</p>
                          <p className="text-[#AEB6C1]">{row.detail}</p>
                        </div>
                        <span className="shrink-0 rounded-[2px] border border-[#2C3442] bg-[#1E2530] px-2 py-0.5 font-mono text-[11px] text-[#FFCB70]">
                          {row.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </PlateSwitchPanel>
          </div>
        </EditorialReveal>
      </div>
    </section>
  );
}
