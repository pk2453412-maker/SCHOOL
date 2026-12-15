"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Monitor, Smartphone, RotateCcw } from "lucide-react";
import { cn } from "@arclivo/ui";
import { marketingRoutes } from "../../config/marketing-config";
import { editorialPhotos } from "../../content/editorial-photos";
import { templatePhotos } from "../../content/template-photos";
import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";
import { AvailabilityPill } from "../../shared/AvailabilityPill";
import { ContextualConversionBand } from "../../shared/ContextualConversionBand";
import { EditorialImage, editorialImageSizes } from "../../shared/EditorialImage";
import { MarketingBreadcrumb } from "../../shared/MarketingBreadcrumb";
import { ProductCrossNavigation } from "../../shared/ProductCrossNavigation";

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
    defaultColor: "#3156D8",
    eyebrow: "Admissions Open 2027",
    headline: "Thoughtful inquiry paired with disciplined campus mentorship.",
    noticeTitle: "Annual Science Symposium & Open Campus Morning",
  },
  {
    id: "stjude",
    schoolName: "St. Jude Preparatory",
    templateKey: "luxury-private",
    templateLabel: "Luxury Private Preparatory",
    defaultColor: "#161B22",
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
  { name: "Cobalt", hex: "#3156D8" },
  { name: "Ink Slate", hex: "#161B22" },
  { name: "Amber Ochre", hex: "#B45309" },
  { name: "Burgundy", hex: "#7F1D1D" },
  { name: "Spruce", hex: "#0F766E" },
] as const;

type PreviewSectionKind = "hero" | "admissions" | "notices" | "app";

export function WebsiteStudioPage({ embedded = false }: { embedded?: boolean }) {
  const PageLandmark = embedded ? "section" : "main";
  const HeroHeading = embedded ? "h2" : "h1";
  const [presetId, setPresetId] = useState("sunrise");
  const [schoolNameOverride, setSchoolNameOverride] = useState<string>("Sunrise Public School");
  const [accentHex, setAccentHex] = useState<string>("#3156D8");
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
    <PageLandmark id={embedded ? undefined : "main-content"} className="min-h-screen bg-[#F5F3EE]">
      {/* THE DIGITAL DESIGN STUDIO HERO */}
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <div className="marketing-container pt-10 pb-16 lg:pt-14 lg:pb-20">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Platform", href: "/product" },
              { label: "Website Builder" },
            ]}
          />

          <EditorialReveal className="grid gap-10 lg:grid-cols-12 lg:items-end mb-12">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#B45309] uppercase">
                  The Digital Design Studio
                </span>
                <AvailabilityPill status={entry.availability} />
              </div>
              <HeroHeading className="marketing-hero-h1 marketing-hero-h1-compact text-[#161B22]">
                Every school deserves its own{" "}
                <span className="marketing-serif-emphasis text-[#B45309]">
                  digital identity.
                </span>
              </HeroHeading>
            </div>

            <p className="lg:col-span-5 marketing-lead">
              A dedicated school website studio built right inside Arclivo: customize approved visual themes in draft mode, preview across screen sizes, route updates for review, and publish to your verified custom domain. Changes below remain isolated in-browser only.
            </p>
          </EditorialReveal>

          {/* Interactive Isolated Design Studio Workbench */}
          <div className="overflow-hidden rounded-[4px] border border-[#161B22] bg-[#FFFFFF] shadow-sm">
            {/* Top Studio Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCDCD5] bg-[#F9F8F4] px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-semibold text-[#161B22] uppercase">
                  Studio Sandbox
                </span>
                <span className="rounded-[2px] border border-[#DCDCD5] bg-[#FFFFFF] px-2.5 py-0.5 font-mono text-[10px] text-[#565D69]">
                  Template: {currentPreset.templateKey}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={viewport === "desktop"}
                  onClick={() => setViewport("desktop")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[3px] border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                    viewport === "desktop"
                      ? "border-[#161B22] bg-[#161B22] text-white"
                      : "border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22] hover:border-[#3156D8]",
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
                    "inline-flex items-center gap-1.5 rounded-[3px] border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                    viewport === "mobile"
                      ? "border-[#161B22] bg-[#161B22] text-white"
                      : "border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22] hover:border-[#3156D8]",
                  )}
                >
                  <Smartphone className="size-3.5" aria-hidden="true" />
                  <span>Mobile</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePresetSelect(studioPresets[0]!)}
                  aria-label="Reset design demonstration"
                  className="inline-flex items-center gap-1 rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#565D69] hover:text-[#161B22] cursor-pointer"
                >
                  <RotateCcw className="size-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left Studio Control Inspector */}
              <div className="border-b border-[#DCDCD5] bg-[#F5F3EE] p-6 lg:col-span-4 lg:border-r lg:border-b-0 space-y-6">
                {/* 1. Preset School Picker */}
                <div className="space-y-2">
                  <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#565D69] uppercase">
                    01 · Fictional School &amp; Template
                  </p>
                  <div className="grid gap-1.5" role="group" aria-label="Select fictional school template">
                    {studioPresets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={preset.id === presetId}
                        onClick={() => handlePresetSelect(preset)}
                        className={cn(
                          "flex items-center justify-between border px-3 py-2 text-left text-xs font-medium cursor-pointer",
                          preset.id === presetId
                            ? "border-[#161B22] bg-[#161B22] text-white"
                            : "border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22]",
                        )}
                      >
                        <span>{preset.schoolName}</span>
                        <span className="font-mono text-[10px] opacity-75">{preset.templateKey}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Temporary School Name Input */}
                <div className="space-y-2">
                  <label
                    htmlFor="studio-school-name"
                    className="block font-mono text-[10px] font-semibold tracking-[0.12em] text-[#565D69] uppercase"
                  >
                    02 · Customize Demonstration Name
                  </label>
                  <input
                    id="studio-school-name"
                    type="text"
                    maxLength={48}
                    value={schoolNameOverride}
                    onChange={(event) => setSchoolNameOverride(event.target.value)}
                    className="h-10 w-full border border-[#DCDCD5] bg-[#FFFFFF] px-3 text-sm text-[#161B22]"
                  />
                </div>

                {/* 3. Accent Color Swatches */}
                <div className="space-y-2">
                  <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#565D69] uppercase">
                    03 · Primary Theme Color
                  </p>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Primary theme color swatches">
                    {colorSwatches.map((swatch) => (
                      <button
                        key={swatch.hex}
                        type="button"
                        aria-label={`Color ${swatch.name}`}
                        aria-pressed={accentHex === swatch.hex}
                        onClick={() => setAccentHex(swatch.hex)}
                        className={cn(
                          "flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-medium cursor-pointer",
                          accentHex === swatch.hex
                            ? "border-[#161B22] bg-[#FFFFFF] ring-2 ring-[#3156D8]"
                            : "border-[#DCDCD5] bg-[#FFFFFF]",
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
                  <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#565D69] uppercase">
                    04 · Inspect Page Block
                  </p>
                  <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Inspect website page block">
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
                          "border px-2.5 py-2 text-xs font-medium cursor-pointer",
                          activeSection === sec.id
                            ? "border-[#B45309] bg-[#FEF3C7] text-[#161B22]"
                            : "border-[#DCDCD5] bg-[#FFFFFF] text-[#565D69]",
                        )}
                      >
                        {sec.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Oversized Interactive Canvas */}
              <div className="flex min-w-0 items-center justify-center bg-[#EFECE5] p-4 sm:p-6 lg:col-span-8 lg:p-10">
                <div
                  className={cn(
                    "w-full min-w-0 overflow-hidden rounded-[4px] border border-[#161B22] bg-[#FFFFFF] shadow-sm transition-all duration-300",
                    viewport === "mobile" ? "max-w-[360px]" : "max-w-full",
                  )}
                >
                  {/* Mock Browser Chrome */}
                  <div className="flex items-center justify-between gap-2 border-b border-[#DCDCD5] bg-[#F9F8F4] px-4 py-2 text-[11px] font-mono text-[#565D69]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex items-center gap-1 shrink-0" aria-hidden="true">
                        <span className="size-1.5 rounded-full bg-[#DCDCD5]" />
                        <span className="size-1.5 rounded-full bg-[#DCDCD5]" />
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
                    <span className="marketing-font-display text-base font-bold truncate">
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
                    className="p-6 sm:p-8 space-y-6"
                  >
                    {activeSection === "hero" && (
                      <div className="space-y-4">
                        <p
                          className="font-mono text-xs font-semibold uppercase tracking-[0.14em]"
                          style={{ color: accentHex }}
                        >
                          {currentPreset.eyebrow}
                        </p>
                        <h2 className="marketing-h3 text-[#161B22]">
                          {currentPreset.headline}
                        </h2>
                        <p className="max-w-lg text-sm leading-relaxed text-[#565D69]">
                          Welcome to the public institutional portal of {schoolNameOverride || currentPreset.schoolName}. Draft layout compiled from template “{currentPreset.templateKey}”.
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
                          <span className="rounded-[2px] border border-[#DCDCD5] px-4 py-2 text-xs font-semibold text-[#161B22]">
                            Academic Calendar
                          </span>
                        </div>
                      </div>
                    )}

                    {activeSection === "admissions" && (
                      <div className="rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] p-6 space-y-3">
                        <span className="font-mono text-[11px] font-semibold text-[#565D69] uppercase">
                          Configurable Public Intake Form Block
                        </span>
                        <h3 className="marketing-font-display text-xl font-semibold text-[#161B22]">
                          Submit an Admission Inquiry for {schoolNameOverride || currentPreset.schoolName}
                        </h3>
                        <p className="text-xs leading-relaxed text-[#565D69]">
                          Public inquiry submissions feed cleanly into your Admissions Office dossier without exposing student records publicly.
                        </p>
                      </div>
                    )}

                    {activeSection === "notices" && (
                      <div className="space-y-3">
                        <span className="font-mono text-[11px] font-semibold uppercase" style={{ color: accentHex }}>
                          Approved Public Circulars
                        </span>
                        <div className="rounded-[3px] border-l-2 border-[#161B22] bg-[#F9F8F4] p-4 space-y-1">
                          <p className="text-sm font-semibold text-[#161B22]">
                            {currentPreset.noticeTitle}
                          </p>
                          <p className="text-xs text-[#565D69]">
                            Published safely through principal approval workflow.
                          </p>
                        </div>
                      </div>
                    )}

                    {activeSection === "app" && (
                      <div className="rounded-[3px] border border-[#DCDCD5] p-5 space-y-4">
                        <p className="font-mono text-[11px] font-semibold uppercase text-[#565D69]">
                          Embedded SchoolAppDownloadSection Component
                        </p>
                        <h3 className="marketing-font-display text-lg font-semibold text-[#161B22]">
                          Get {schoolNameOverride || currentPreset.schoolName} for Your Phone
                        </h3>
                        <div className="flex flex-wrap gap-3 text-xs font-semibold">
                          <span className="rounded-[2px] bg-[#15803D] px-4 py-2 text-white">
                            Download for Android (Direct APK)
                          </span>
                          <span className="rounded-[2px] bg-[#161B22] px-4 py-2 text-white">
                            Install for iPhone (Safari Web App)
                          </span>
                        </div>
                      </div>
                    )}
                  </PlateSwitchPanel>

                  {/* Site Footer Band */}
                  <div className="border-t border-[#DCDCD5] bg-[#161B22] px-6 py-4 text-[11px] text-[#AEB6C1] flex flex-wrap items-center justify-between gap-2">
                    <span>{schoolNameOverride || currentPreset.schoolName}</span>
                    <span>Draft Sandbox · No Changes Saved</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetrical Alternating Proportion Template Gallery (Anti-Uniform Cards) */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container py-16 lg:py-22 space-y-10">
          <EditorialReveal className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-[#DCDCD5] pb-6">
            <div className="space-y-2">
              <span className="font-mono text-xs font-semibold text-[#B45309] uppercase">
                Curated Architecture
              </span>
              <h2 className="marketing-h3 text-[#161B22]">
                Twenty purpose-built templates across distinct school traditions.
              </h2>
            </div>
            <Link
              href={marketingRoutes.templates}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-[3px] border border-[#161B22] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#161B22] transition-colors hover:bg-[#161B22] hover:text-white"
            >
              <span>Inspect All 20 Templates</span>
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </EditorialReveal>

          <EditorialReveal delay={0.08} className="grid gap-6 lg:grid-cols-12">
            {/* Wide Editorial Spread */}
            <div className="rounded-[4px] border border-[#DCDCD5] bg-[#F5F3EE] p-6 lg:col-span-7 flex flex-col justify-between gap-6">
              <div className="grid gap-5 sm:grid-cols-12 sm:items-center">
                <div className="sm:col-span-7 space-y-2">
                  <span className="font-mono text-[10px] text-[#B45309] uppercase">
                    Editorial Multi-Column Architecture
                  </span>
                  <h3 className="marketing-font-display text-xl font-semibold text-[#161B22]">
                    CBSE, ICSE, Luxury Preparatory, STEM &amp; Residential Themes
                  </h3>
                  <p className="text-sm text-[#565D69]">
                    Pages support hero headers, mission statements, principal messages, statutory disclosures, photo galleries, and contact maps configured through visual editing.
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
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 border-t border-[#DCDCD5] pt-4 text-xs font-mono text-[#161B22]">
                <span>cbse-academic</span>
                <span>icse-academic</span>
                <span>residential-boarding</span>
              </div>
            </div>

            {/* Upright Portrait Governance Panel */}
            <div className="rounded-[4px] border border-[#161B22] bg-[#161B22] p-6 text-white lg:col-span-5 flex flex-col justify-between gap-6">
              <div>
                <span className="font-mono text-[10px] text-[#FFCB70] uppercase">
                  Approval &amp; Rollback Workflow
                </span>
                <h3 className="mt-1 marketing-font-display text-xl font-semibold">
                  Draft → Principal Review → Live Release
                </h3>
                <p className="mt-2 text-sm text-[#AEB6C1]">
                  Coordinators autosave edits cleanly without altering live family traffic until approved snapshots publish atomically with instant rollback support.
                </p>
              </div>
              <span className="border-t border-[#2C3442] pt-3 font-mono text-[11px] text-[#BCE6CB]">
                Custom Domain DNS &amp; Automatic Sitemap Generation Included
              </span>
            </div>
          </EditorialReveal>
        </div>
      </section>

      <ProductCrossNavigation related={related} />

      <ContextualConversionBand
        eyebrow="School Identity"
        title="Launch a custom-domain school site aligned with your brand."
        description={entry.longDescription}
        primaryLabel={entry.ctaLabel}
        primaryHref={entry.ctaHref}
        accentHex="#B45309"
      />
    </PageLandmark>
  );
}
