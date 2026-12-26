"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductCrossNavigation } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Monitor, Smartphone, RotateCcw } from "lucide-react";
import { cn } from "@arclivo/ui";
import { marketingRoutes } from "../../config/marketing-config";
import { editorialPhotos } from "../../content/editorial-photos";
import { templatePhotos } from "../../content/template-photos";
import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";

import { EditorialImage, editorialImageSizes } from "../../shared/EditorialImage";

interface StudioPreset {
  id: string;
  schoolName: string;
  templateKey: "modern-premium" | "luxury-private" | "classic-academic" | "creative-kindergarten";
  templateLabel: string;
  defaultColor: string;
  eyebrow: string;
  headline: string;
  noticeTitle: string;
}

const studioPresets: readonly StudioPreset[] = [
  {
    id: "sunrise",
    schoolName: "Sunrise Public School",
    templateKey: "modern-premium",
    templateLabel: "Modern Premium Academy",
    defaultColor: "#1746D1",
    eyebrow: "Admissions Open 2027",
    headline: "Thoughtful inquiry paired with disciplined campus mentorship.",
    noticeTitle: "Annual Science Symposium & Open Campus Morning",
  },
  {
    id: "stjude",
    schoolName: "St. Jude Preparatory",
    templateKey: "luxury-private",
    templateLabel: "Luxury Private Preparatory",
    defaultColor: "#081B38",
    eyebrow: "Institutional Charter",
    headline: "Small seminar classrooms surrounded by living heritage.",
    noticeTitle: "Autumn Term Parent Orientation Calendar Published",
  },
  {
    id: "heritage",
    schoolName: "National Heritage Academy",
    templateKey: "classic-academic",
    templateLabel: "Classic Academic",
    defaultColor: "#7F1D1D",
    eyebrow: "Established Scholarship",
    headline: "Balancing historical rigor with contemporary laboratory study.",
    noticeTitle: "Board Examination Advisory & Schedule Released",
  },
  {
    id: "littlestars",
    schoolName: "Little Stars Early Years",
    templateKey: "creative-kindergarten",
    templateLabel: "Creative Kindergarten",
    defaultColor: "#0F766E",
    eyebrow: "Foundational Years",
    headline: "Gentle, joyful spaces for early discovery and reading.",
    noticeTitle: "Foundational Stage Story Morning — Saturday",
  },
];

const colorSwatches = [
  { name: "Cobalt", hex: "#1746D1" },
  { name: "Ink Slate", hex: "#081B38" },
  { name: "Amber Ochre", hex: "#B45309" },
  { name: "Burgundy", hex: "#7F1D1D" },
  { name: "Spruce", hex: "#0F766E" },
] as const;

type PreviewSectionKind = "hero" | "admissions" | "notices" | "app";

export function WebsiteStudioPage({ embedded = false }: { embedded?: boolean }) {
  const PageLandmark = embedded ? "section" : "main";
  const [presetId, setPresetId] = useState("sunrise");
  const [schoolNameOverride, setSchoolNameOverride] = useState<string>("Sunrise Public School");
  const [accentHex, setAccentHex] = useState<string>("#1746D1");
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [activeSection, setActiveSection] = useState<PreviewSectionKind>("hero");

  const entry = getProductEntry("website-builder");
  const related = getRelatedProductEntries(entry.relatedIds);
  const currentPreset = studioPresets.find((p) => p.id === presetId) ?? studioPresets[0]!;
  const photo = templatePhotos[currentPreset.templateKey];

  function handlePresetSelect(preset: StudioPreset) {
    setPresetId(preset.id);
    setSchoolNameOverride(preset.schoolName);
    setAccentHex(preset.defaultColor);
  }

  return (
    <PageLandmark id={embedded ? undefined : "main-content"} className={s.page}>
      {!embedded && <PageCover page="website-builder" />}
      <div
        id={embedded ? undefined : "explore"}
        className={s.experience}
        data-page="website-builder"
      >
        <section className={s.demo}>
          <div className="marketing-container">
            <div className={s.intro}>
              <p className={s.eyebrow}>Website studio</p>
              <h2 className={s.title}>Try your school’s name and colours.</h2>
              <p>Choose a template and check your changes on different screen sizes.</p>
            </div>
            <div className={s.previewFrame} data-dark={false}>
              <div className="overflow-hidden rounded-2xl border border-[#081B38] bg-[#FFFFFF] shadow-sm">
                {/* Top Studio Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E7EC] bg-[#F8FAFC] px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#081B38] uppercase">
                      Studio Sandbox
                    </span>
                    <span className="rounded-[2px] border border-[#E4E7EC] bg-[#FFFFFF] px-2.5 py-0.5 font-mono text-[10px] text-[#475467]">
                      Template: {currentPreset.templateKey}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={viewport === "desktop"}
                      onClick={() => setViewport("desktop")}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                        viewport === "desktop"
                          ? "border-[#081B38] bg-[#081B38] text-white"
                          : "border-[#E4E7EC] bg-[#FFFFFF] text-[#081B38] hover:border-[#1746D1]",
                      )}
                    >
                      <Monitor className="size-3.5" aria-hidden="true" />
                      <span>Desktop</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={viewport === "mobile"}
                      onClick={() => setViewport("mobile")}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                        viewport === "mobile"
                          ? "border-[#081B38] bg-[#081B38] text-white"
                          : "border-[#E4E7EC] bg-[#FFFFFF] text-[#081B38] hover:border-[#1746D1]",
                      )}
                    >
                      <Smartphone className="size-3.5" aria-hidden="true" />
                      <span>Mobile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePresetSelect(studioPresets[0]!)}
                      aria-label="Reset design demonstration"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E4E7EC] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#475467] hover:text-[#081B38]"
                    >
                      <RotateCcw className="size-3" aria-hidden="true" />
                      <span className="hidden sm:inline">Reset</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12">
                  {/* Left Studio Control Inspector */}
                  <div className="space-y-6 border-b border-[#E4E7EC] bg-[#F8FAFC] p-6 lg:col-span-4 lg:border-r lg:border-b-0">
                    {/* 1. Preset School Picker */}
                    <div className="space-y-2">
                      <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#475467] uppercase">
                        01 · Fictional School &amp; Template
                      </p>
                      <div
                        className="grid gap-1.5"
                        role="group"
                        aria-label="Select fictional school template"
                      >
                        {studioPresets.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            aria-pressed={preset.id === presetId}
                            onClick={() => handlePresetSelect(preset)}
                            className={cn(
                              "flex cursor-pointer items-center justify-between border px-3 py-2 text-left text-xs font-medium",
                              preset.id === presetId
                                ? "border-[#081B38] bg-[#081B38] text-white"
                                : "border-[#E4E7EC] bg-[#FFFFFF] text-[#081B38]",
                            )}
                          >
                            <span>{preset.schoolName}</span>
                            <span
                              className={cn(
                                "font-mono text-[10px]",
                                preset.id === presetId ? "text-white" : "text-[#475467]",
                              )}
                            >
                              {preset.templateKey}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 2. Temporary School Name Input */}
                    <div className="space-y-2">
                      <label
                        htmlFor="studio-school-name"
                        className="block font-mono text-[10px] font-semibold tracking-[0.12em] text-[#475467] uppercase"
                      >
                        02 · Customize Demonstration Name
                      </label>
                      <input
                        id="studio-school-name"
                        type="text"
                        maxLength={48}
                        value={schoolNameOverride}
                        onChange={(event) => setSchoolNameOverride(event.target.value)}
                        className="h-10 w-full border border-[#E4E7EC] bg-[#FFFFFF] px-3 text-sm text-[#081B38]"
                      />
                    </div>

                    {/* 3. Accent Color Swatches */}
                    <div className="space-y-2">
                      <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#475467] uppercase">
                        03 · Primary Theme Color
                      </p>
                      <div
                        className="flex flex-wrap gap-2"
                        role="group"
                        aria-label="Primary theme color swatches"
                      >
                        {colorSwatches.map((swatch) => (
                          <button
                            key={swatch.hex}
                            type="button"
                            aria-label={`Color ${swatch.name}`}
                            aria-pressed={accentHex === swatch.hex}
                            onClick={() => setAccentHex(swatch.hex)}
                            className={cn(
                              "flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-xs font-medium",
                              accentHex === swatch.hex
                                ? "border-[#081B38] bg-[#FFFFFF] ring-2 ring-[#1746D1]"
                                : "border-[#E4E7EC] bg-[#FFFFFF]",
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className="size-3"
                              style={{ backgroundColor: swatch.hex }}
                            />
                            <span>{swatch.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 4. Preview Section Focus */}
                    <div className="space-y-2">
                      <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#475467] uppercase">
                        04 · Inspect Page Block
                      </p>
                      <div
                        className="grid grid-cols-2 gap-1.5"
                        role="group"
                        aria-label="Inspect website page block"
                      >
                        {(
                          [
                            { id: "hero", label: "Hero Header" },
                            { id: "admissions", label: "Admissions CTA" },
                            { id: "notices", label: "Public Notices" },
                            { id: "app", label: "App Download" },
                          ] as const
                        ).map((sec) => (
                          <button
                            key={sec.id}
                            type="button"
                            aria-pressed={activeSection === sec.id}
                            onClick={() => setActiveSection(sec.id)}
                            className={cn(
                              "cursor-pointer border px-2.5 py-2 text-xs font-medium",
                              activeSection === sec.id
                                ? "border-[#B45309] bg-[#FEF3C7] text-[#081B38]"
                                : "border-[#E4E7EC] bg-[#FFFFFF] text-[#475467]",
                            )}
                          >
                            {sec.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right Oversized Interactive Canvas */}
                  <div className="flex min-w-0 items-center justify-center bg-[#EFF5FF] p-4 sm:p-6 lg:col-span-8 lg:p-10">
                    <div
                      className={cn(
                        "w-full min-w-0 overflow-hidden rounded-2xl border border-[#081B38] bg-[#FFFFFF] shadow-sm transition-all duration-300",
                        viewport === "mobile" ? "max-w-[360px]" : "max-w-full",
                      )}
                    >
                      {/* Mock Browser Chrome */}
                      <div className="flex items-center justify-between gap-2 border-b border-[#E4E7EC] bg-[#F8FAFC] px-4 py-2 font-mono text-[11px] text-[#475467]">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
                            <span className="size-1.5 rounded-full bg-[#E4E7EC]" />
                            <span className="size-1.5 rounded-full bg-[#E4E7EC]" />
                          </span>
                          <span className="truncate">
                            https://{currentPreset.id}.school-domain.example/
                          </span>
                        </div>
                        <span className="shrink-0">Preview Mode</span>
                      </div>

                      {/* Live School Site Header */}
                      <div
                        className="flex items-center justify-between px-6 py-4 text-white transition-colors"
                        style={{ backgroundColor: accentHex }}
                      >
                        <span className="marketing-font-display truncate text-base font-bold">
                          {schoolNameOverride || currentPreset.schoolName}
                        </span>
                        {viewport === "desktop" && (
                          <div className="hidden items-center gap-4 text-xs opacity-90 md:flex">
                            <span>About</span>
                            <span>Academics</span>
                            <span>Admissions</span>
                            <span className="rounded-[2px] border border-white/40 px-2.5 py-1 text-[11px] font-semibold">
                              Portal Login
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Dynamic Section Output */}
                      <PlateSwitchPanel
                        switchKey={`${currentPreset.id}-${activeSection}-${viewport}`}
                        className="space-y-6 p-6 sm:p-8"
                      >
                        {activeSection === "hero" && (
                          <div className="space-y-4">
                            <p
                              className="font-mono text-xs font-semibold tracking-[0.14em] uppercase"
                              style={{ color: accentHex }}
                            >
                              {currentPreset.eyebrow}
                            </p>
                            <h2 className="marketing-h3 text-[#081B38]">
                              {currentPreset.headline}
                            </h2>
                            <p className="max-w-lg text-sm leading-relaxed text-[#475467]">
                              Welcome to the public institutional portal of{" "}
                              {schoolNameOverride || currentPreset.schoolName}. Draft layout
                              compiled from template “{currentPreset.templateKey}”.
                            </p>
                            {photo && !embedded && (
                              <EditorialImage
                                photo={photo}
                                sizes={
                                  viewport === "mobile"
                                    ? "(min-width: 480px) 310px, calc(100vw - 7.5rem)"
                                    : "(min-width: 1440px) 740px, (min-width: 1024px) 52vw, calc(100vw - 7.5rem)"
                                }
                                className="aspect-[4/3] sm:aspect-video"
                                transition
                              />
                            )}
                            <div className="flex flex-wrap gap-3 pt-2">
                              <span
                                className="rounded-[2px] px-4 py-2 text-xs font-semibold text-white"
                                style={{ backgroundColor: accentHex }}
                              >
                                Apply for Admission
                              </span>
                              <span className="rounded-[2px] border border-[#E4E7EC] px-4 py-2 text-xs font-semibold text-[#081B38]">
                                Academic Calendar
                              </span>
                            </div>
                          </div>
                        )}

                        {activeSection === "admissions" && (
                          <div className="space-y-3 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-6">
                            <span className="font-mono text-[11px] font-semibold text-[#475467] uppercase">
                              Configurable Public Intake Form Block
                            </span>
                            <h3 className="marketing-font-display text-xl font-semibold text-[#081B38]">
                              Submit an Admission Inquiry for{" "}
                              {schoolNameOverride || currentPreset.schoolName}
                            </h3>
                            <p className="text-xs leading-relaxed text-[#475467]">
                              Public inquiry submissions feed into your Admissions Office dossier
                              without exposing student records publicly.
                            </p>
                          </div>
                        )}

                        {activeSection === "notices" && (
                          <div className="space-y-3">
                            <span
                              className="font-mono text-[11px] font-semibold uppercase"
                              style={{ color: accentHex }}
                            >
                              Approved Public Circulars
                            </span>
                            <div className="space-y-1 rounded-lg border-l-2 border-[#081B38] bg-[#F8FAFC] p-4">
                              <p className="text-sm font-semibold text-[#081B38]">
                                {currentPreset.noticeTitle}
                              </p>
                              <p className="text-xs text-[#475467]">
                                Published safely through principal approval workflow.
                              </p>
                            </div>
                          </div>
                        )}

                        {activeSection === "app" && (
                          <div className="space-y-4 rounded-lg border border-[#E4E7EC] p-5">
                            <p className="font-mono text-[11px] font-semibold text-[#475467] uppercase">
                              Embedded SchoolAppDownloadSection Component
                            </p>
                            <h3 className="marketing-font-display text-lg font-semibold text-[#081B38]">
                              Get {schoolNameOverride || currentPreset.schoolName} for Your Phone
                            </h3>
                            <div className="flex flex-wrap gap-3 text-xs font-semibold">
                              <span className="rounded-[2px] bg-[#15803D] px-4 py-2 text-white">
                                Download for Android (Direct APK)
                              </span>
                              <span className="rounded-[2px] bg-[#081B38] px-4 py-2 text-white">
                                Install for iPhone (Safari Web App)
                              </span>
                            </div>
                          </div>
                        )}
                      </PlateSwitchPanel>

                      {/* Site Footer Band */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E7EC] bg-[#081B38] px-6 py-4 text-[11px] text-[#B6C5DC]">
                        <span>{schoolNameOverride || currentPreset.schoolName}</span>
                        <span>Draft Sandbox · No Changes Saved</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetrical Alternating Proportion Template Gallery (Anti-Uniform Cards) */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-10 py-16 lg:py-22">
            <EditorialReveal className="flex flex-col gap-4 border-b border-[#E4E7EC] pb-6 md:flex-row md:items-end md:justify-between">
              <div className="space-y-2">
                <span className="font-mono text-xs font-semibold text-[#B45309] uppercase">
                  Curated Architecture
                </span>
                <h2 className="marketing-h3 text-[#081B38]">Choose a design for your school.</h2>
              </div>
              <Link
                href={marketingRoutes.templates}
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[#081B38] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#081B38] transition-colors hover:bg-[#081B38] hover:text-white"
              >
                <span>Inspect All 20 Templates</span>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </EditorialReveal>

            <EditorialReveal delay={0.08} className="grid gap-6 lg:grid-cols-12">
              {/* Wide Editorial Spread */}
              <div className="flex flex-col justify-between gap-6 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 lg:col-span-7">
                <div className="grid gap-5 sm:grid-cols-12 sm:items-center">
                  <div className="space-y-2 sm:col-span-7">
                    <span className="font-mono text-[10px] text-[#B45309] uppercase">
                      Editorial Multi-Column Architecture
                    </span>
                    <h3 className="marketing-font-display text-xl font-semibold text-[#081B38]">
                      CBSE, ICSE, Luxury Preparatory, STEM &amp; Residential Themes
                    </h3>
                    <p className="text-sm text-[#475467]">
                      Pages support hero headers, mission statements, principal messages, statutory
                      disclosures, photo galleries, and contact maps configured through visual
                      editing.
                    </p>
                  </div>
                  {!embedded && (
                    <div className="sm:col-span-5">
                      <EditorialImage
                        photo={editorialPhotos["professional-school-website"]}
                        sizes={editorialImageSizes.third}
                        className="aspect-[3/2]"
                      />
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2 border-t border-[#E4E7EC] pt-4 font-mono text-xs text-[#081B38] sm:grid-cols-3">
                  <span>cbse-academic</span>
                  <span>icse-academic</span>
                  <span>residential-boarding</span>
                </div>
              </div>

              {/* Upright Portrait Governance Panel */}
              <div className="flex flex-col justify-between gap-6 rounded-2xl border border-[#081B38] bg-[#081B38] p-6 text-white lg:col-span-5">
                <div>
                  <span className="font-mono text-[10px] text-[#FFCB70] uppercase">
                    Approval &amp; Rollback Workflow
                  </span>
                  <h3 className="marketing-font-display mt-1 text-xl font-semibold">
                    Draft → Principal Review → Live Release
                  </h3>
                  <p className="mt-2 text-sm text-[#B6C5DC]">
                    Coordinators autosave edits without altering live family traffic until approved
                    snapshots publish atomically with instant rollback support.
                  </p>
                </div>
                <span className="border-t border-[#1C3764] pt-3 font-mono text-[11px] text-[#BCE6CB]">
                  Custom Domain DNS &amp; Automatic Sitemap Generation Included
                </span>
              </div>
            </EditorialReveal>
          </div>
        </section>

        <ProductCrossNavigation related={related} />
      </div>
      <PageClose page="website-builder" primaryHref={entry.ctaHref} />
    </PageLandmark>
  );
}
