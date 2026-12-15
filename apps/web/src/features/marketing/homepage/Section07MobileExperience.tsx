"use client";

import { useState } from "react";
import { Smartphone, Download, Compass } from "lucide-react";
import { cn } from "@arclivo/ui";
import { editorialPhotos } from "../content/editorial-photos";
import {
  mobileShowcaseSchools,
  type MobileSchoolBrandPreview,
} from "../content/mobile-showcase-data";
import { EditorialReveal, PlateSwitchPanel } from "../motion/MarketingMotion";
import { EditorialImage } from "../shared/EditorialImage";

export function Section07MobileExperience() {
  const [selectedSchoolId, setSelectedSchoolId] =
    useState<MobileSchoolBrandPreview["id"]>("sunrise");

  const activeSchool =
    mobileShowcaseSchools.find((item) => item.id === selectedSchoolId) ??
    mobileShowcaseSchools[0]!;

  return (
    <section
      id="mobile-apps"
      aria-labelledby="mobile-apps-heading"
      className="border-b border-[#DCDCD5] bg-[#FFFFFF]"
    >
      <div className="marketing-container py-20 lg:py-28">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
          {/* Left Narrative & Interactive Brand Switcher */}
          <EditorialReveal className="space-y-6 lg:col-span-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="marketing-eyebrow">
                07 / SCHOOL-BRANDED MOBILE SUITE
              </span>
              <span className="rounded-[2px] border border-[#E3B252] bg-[#FFCB70]/35 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3D2800]">
                Architecture Preview
              </span>
            </div>

            <h2 id="mobile-apps-heading" className="marketing-section-h2 text-[#161B22]">
              Your school’s name on every home screen.
            </h2>

            <p className="marketing-lead">
              Families shouldn’t look up a third-party vendor’s name to find their child’s homework or fee receipt. From one shared codebase, each school configures its own branded identity for Android and Safari on iPhone—distributed straight from its own verified school website.
            </p>

            {/* Fictional School Brand Selector */}
            <div className="space-y-2.5 pt-2">
              <p className="font-mono text-[11px] font-semibold tracking-[0.12em] text-[#565D69] uppercase">
                Switch Fictional School Preview Brand
              </p>
              <div className="flex flex-col gap-2" role="group" aria-label="Switch school mobile branding preview">
                {mobileShowcaseSchools.map((school) => {
                  const selected = school.id === selectedSchoolId;
                  return (
                    <button
                      key={school.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedSchoolId(school.id)}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-[3px] border px-4 py-3 text-left transition-all cursor-pointer",
                        selected
                          ? "border-[#161B22] bg-[#161B22] text-white shadow-xs"
                          : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#3156D8]",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          aria-hidden="true"
                          className="size-3.5 shrink-0 rounded-[2px] border border-white/40"
                          style={{ backgroundColor: school.accentHex }}
                        />
                        <div className="min-w-0">
                          <span className="block marketing-font-display text-sm font-semibold">
                            {school.schoolName}
                          </span>
                          <span
                            className={cn(
                              "block font-mono text-[11px] [overflow-wrap:anywhere]",
                              selected ? "text-[#AEB6C1]" : "text-[#565D69]",
                            )}
                          >
                            {school.androidPackageId}
                          </span>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 font-mono text-[10px] uppercase",
                          selected ? "text-[#FFCB70]" : "text-[#565D69]",
                        )}
                      >
                        {selected ? "Selected" : "Inspect"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Contextual Family Photograph + Engineering Note */}
            <div className="grid gap-4 rounded-[4px] border border-[#DCDCD5] bg-[#F5F3EE] p-4 sm:grid-cols-12 sm:items-center">
              <div className="sm:col-span-5">
                <EditorialImage
                  photo={editorialPhotos["school-mobile-experience"]}
                  sizes="(min-width: 1024px) 180px, 140px"
                  className="aspect-[4/5] w-full"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-7 text-xs leading-relaxed text-[#565D69]">
                <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#3156D8] uppercase">
                  Direct Distribution Architecture
                </p>
                <p>
                  Android uses direct website APK configuration without public marketplace listings, while iPhone uses an installable Safari Home Screen web application. Native signed APK builds are generated per deployment once Android SDK signing infrastructure is provisioned.
                </p>
              </div>
            </div>
          </EditorialReveal>

          {/* Right Side-by-Side Dual Platform Frames */}
          <EditorialReveal delay={0.1} className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-7">
            {/* Android Direct APK Experience */}
            <div className="rounded-[4px] border border-[#DCDCD5] bg-[#F5F3EE] p-5 shadow-xs">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] pb-3">
                <div className="flex items-center gap-2">
                  <Smartphone className="size-4 text-[#15803D]" aria-hidden="true" />
                  <span className="font-mono text-xs font-semibold text-[#161B22]">
                    ANDROID COMPANION
                  </span>
                </div>
                <span className="rounded-[2px] bg-[#BCE6CB] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0F3B24]">
                  Direct School APK
                </span>
              </div>

              {/* Realistic Smartphone Bezel Frame */}
              <div className="mx-auto max-w-[260px] rounded-[28px] border-[5px] border-[#161B22] bg-[#FFFFFF] p-1 shadow-[0_18px_34px_-22px_rgba(22,27,34,0.38)]">
                <div className="overflow-hidden rounded-[21px] border border-[#DCDCD5]/80 bg-[#FFFFFF]">
                  {/* Device status bar */}
                  <div className="flex items-center justify-between bg-[#161B22] px-4 py-1.5 text-[9px] font-mono text-white/80">
                    <span>08:30</span>
                    <span className="h-1.5 w-8 rounded-full bg-white/25" aria-hidden="true" />
                    <span>LTE</span>
                  </div>

                  <PlateSwitchPanel switchKey={`android-${activeSchool.id}`}>
                    <div
                      className="px-4 py-4 text-white"
                      style={{ backgroundColor: activeSchool.accentHex }}
                    >
                      <p className="font-mono text-[10px] uppercase opacity-85">School-Locked Build</p>
                      <p className="mt-1 marketing-font-display text-base font-bold leading-tight">
                        {activeSchool.schoolName}
                      </p>
                      <p className="mt-0.5 text-[11px] opacity-90">{activeSchool.studentGreeting}</p>
                    </div>

                    <div className="space-y-3 p-3.5 text-xs text-[#161B22]">
                      <div className="rounded-[3px] border border-[#DCDCD5] bg-[#F9F8F4] p-2.5">
                        <p className="font-mono text-[10px] text-[#565D69] uppercase">Today</p>
                        <p className="mt-0.5 font-semibold">{activeSchool.sampleScheduleItem}</p>
                      </div>
                      <div className="rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] p-2.5">
                        <p className="font-mono text-[10px] text-[#565D69] uppercase">School Notice</p>
                        <p className="mt-0.5 leading-snug text-[#565D69]">{activeSchool.sampleNotice}</p>
                      </div>

                      {/* Honest Non-Misleading Android Download Indicator */}
                      <div className="flex items-center justify-between rounded-[3px] border border-[#15803D]/30 bg-[#15803D]/10 px-3 py-2 text-[#0F3B24]">
                        <div>
                          <span className="block font-semibold">Download for Android</span>
                          <span className="block text-[10px]">Direct APK via school domain</span>
                        </div>
                        <Download className="size-4 shrink-0" aria-hidden="true" />
                      </div>
                    </div>
                  </PlateSwitchPanel>
                </div>
              </div>

              <p className="mt-4 font-mono text-[10px] text-[#565D69] [overflow-wrap:anywhere]">
                Package ID: {activeSchool.androidPackageId}
              </p>
            </div>

            {/* iPhone Safari PWA Experience */}
            <div className="rounded-[4px] border border-[#DCDCD5] bg-[#F5F3EE] p-5 shadow-xs">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] pb-3">
                <div className="flex items-center gap-2">
                  <Compass className="size-4 text-[#161B22]" aria-hidden="true" />
                  <span className="font-mono text-xs font-semibold text-[#161B22]">
                    IPHONE WEB APP
                  </span>
                </div>
                <span className="rounded-[2px] bg-[#161B22] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                  Safari Home Screen
                </span>
              </div>

              {/* Realistic Smartphone Bezel Frame */}
              <div className="mx-auto max-w-[260px] rounded-[28px] border-[5px] border-[#161B22] bg-[#FFFFFF] p-1 shadow-[0_18px_34px_-22px_rgba(22,27,34,0.38)]">
                <div className="overflow-hidden rounded-[21px] border border-[#DCDCD5]/80 bg-[#FFFFFF]">
                  <div className="flex items-center justify-between bg-[#F9F8F4] px-3 py-1.5 border-b border-[#DCDCD5]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" aria-hidden="true" />
                    <span className="max-w-[175px] truncate font-mono text-[10px] text-[#565D69]">
                      {activeSchool.pwaOriginExample}
                    </span>
                    <span className="w-1.5" aria-hidden="true" />
                  </div>

                  <PlateSwitchPanel switchKey={`ios-${activeSchool.id}`}>
                    <div
                      className="px-4 py-4 text-white"
                      style={{ backgroundColor: activeSchool.accentHex }}
                    >
                      <p className="font-mono text-[10px] uppercase opacity-85">Standalone PWA Origin</p>
                      <p className="mt-1 marketing-font-display text-base font-bold leading-tight">
                        {activeSchool.shortName} Portal
                      </p>
                      <p className="mt-0.5 text-[11px] opacity-90">{activeSchool.tagline}</p>
                    </div>

                    <div className="space-y-3 p-3.5 text-xs text-[#161B22]">
                      <div className="space-y-1 rounded-[3px] border border-[#DCDCD5] bg-[#F9F8F4] p-2.5">
                        <p className="font-semibold">Safari Installation Workflow</p>
                        <p className="text-[11px] text-[#565D69]">
                          1. Open approved school URL in Safari
                        </p>
                        <p className="text-[11px] text-[#565D69]">
                          2. Tap Share → Add to Home Screen
                        </p>
                      </div>

                      {/* Honest Button Representation (No fake IPA link) */}
                      <div className="flex items-center justify-between rounded-[3px] bg-[#161B22] px-3 py-2 text-white">
                        <div>
                          <span className="block font-semibold">Install for iPhone</span>
                          <span className="block text-[10px] text-[#AEB6C1]">Install using Safari</span>
                        </div>
                        <Compass className="size-4 shrink-0 text-[#FFCB70]" aria-hidden="true" />
                      </div>
                    </div>
                  </PlateSwitchPanel>
                </div>
              </div>

              <p className="mt-4 font-mono text-[10px] text-[#565D69]">
                Manifest scoped strictly to verified school host.
              </p>
            </div>
          </EditorialReveal>
        </div>
      </div>
    </section>
  );
}
