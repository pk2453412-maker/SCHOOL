"use client";

import Link from "next/link";
import { useMemo, useState, type MouseEvent } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Monitor,
  Palette,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Tablet,
} from "lucide-react";
import { cn } from "@arclivo/ui";
import {
  WebsiteRenderer,
  type WebsiteBreakpointMode,
} from "@arclivo/website-builder";
import type { PublicTemplateStudioPayload } from "@/server/marketing/public-templates.service";
import { PlateSwitchPanel } from "../motion/MarketingMotion";
import { AvailabilityPill } from "../shared/AvailabilityPill";
import { MarketingBreadcrumb } from "../shared/MarketingBreadcrumb";

interface CrestPreset {
  id: string;
  label: string;
  monogram: string;
  subtitle: string;
}

const CREST_PRESETS: readonly CrestPreset[] = [
  { id: "classic-shield", label: "Academic Shield", monogram: "NH", subtitle: "Heritage Emblem" },
  { id: "modern-campus", label: "Connected Compass", monogram: "NC", subtitle: "Contemporary Emblem" },
  { id: "stem-hex", label: "STEM Geometry", monogram: "NS", subtitle: "Science & Arts" },
] as const;

const STUDIO_COLOR_PRESETS = [
  { id: "cobalt", label: "Cobalt Campus", primary: "#3156D8", accent: "#0F766E" },
  { id: "forest", label: "Forest Hall", primary: "#15803D", accent: "#B45309" },
  { id: "crimson", label: "Heritage Crest", primary: "#B91C1C", accent: "#1D4ED8" },
  { id: "slate", label: "Architectural Ink", primary: "#161B22", accent: "#3156D8" },
] as const;

function sanitizeHexColor(input: string, fallback: string): string {
  const trimmed = input.trim();
  return /^#[0-9A-Fa-f]{6}$/.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function TemplatePreviewStudioPage({
  payload,
}: {
  payload: PublicTemplateStudioPayload;
}) {
  const { summary, baseSnapshot, variations } = payload;

  const defaultSchoolName = baseSnapshot.school?.schoolName ?? "Northbridge Heritage Academy";
  const defaultPrimaryColor = baseSnapshot.theme.colors.primary ?? "#3156D8";
  const defaultAccentColor = baseSnapshot.theme.colors.accent ?? "#0F766E";

  const initialPageSlug = baseSnapshot.pages[0]?.slug ?? "";
  const [viewport, setViewport] = useState<WebsiteBreakpointMode>("desktop");
  const [activePageSlug, setActivePageSlug] = useState<string>(initialPageSlug);
  const [selectedVariationKey, setSelectedVariationKey] = useState<string>("default");
  const [fictionalSchoolName, setFictionalSchoolName] = useState<string>(defaultSchoolName);
  const [selectedCrestId, setSelectedCrestId] = useState<string>(CREST_PRESETS[0]!.id);
  const [customPrimary, setCustomPrimary] = useState<string>(defaultPrimaryColor);
  const [customAccent, setCustomAccent] = useState<string>(defaultAccentColor);
  const [controlsOpen, setControlsOpen] = useState<boolean>(true);

  const selectedCrest =
    CREST_PRESETS.find((item) => item.id === selectedCrestId) ?? CREST_PRESETS[0]!;

  const safePrimary = sanitizeHexColor(customPrimary, defaultPrimaryColor);
  const safeAccent = sanitizeHexColor(customAccent, defaultAccentColor);
  const cleanSchoolName =
    fictionalSchoolName.replace(/[<>]/g, "").trim().slice(0, 60) || defaultSchoolName;

  const activeVariation = variations.find((v) => v.key === selectedVariationKey);

  const sandboxedSnapshot = useMemo(() => {
    const themeColors = activeVariation
      ? {
          ...activeVariation.colors,
          primary: safePrimary,
          accent: safeAccent,
        }
      : {
          ...baseSnapshot.theme.colors,
          primary: safePrimary,
          accent: safeAccent,
        };

    return {
      ...baseSnapshot,
      theme: {
        ...baseSnapshot.theme,
        colors: themeColors,
      },
      school: {
        ...baseSnapshot.school,
        schoolName: cleanSchoolName,
      },
    };
  }, [activeVariation, baseSnapshot, cleanSchoolName, safeAccent, safePrimary]);

  function handleSelectVariation(variationKey: string) {
    setSelectedVariationKey(variationKey);
    if (variationKey === "default") {
      setCustomPrimary(defaultPrimaryColor);
      setCustomAccent(defaultAccentColor);
      return;
    }
    const found = variations.find((v) => v.key === variationKey);
    if (found) {
      setCustomPrimary(found.colors.primary ?? defaultPrimaryColor);
      setCustomAccent(found.colors.accent ?? defaultAccentColor);
    }
  }

  function handleResetStudio() {
    setSelectedVariationKey("default");
    setFictionalSchoolName(defaultSchoolName);
    setSelectedCrestId(CREST_PRESETS[0]!.id);
    setCustomPrimary(defaultPrimaryColor);
    setCustomAccent(defaultAccentColor);
    setActivePageSlug(baseSnapshot.pages[0]?.slug ?? "");
    setViewport("desktop");
  }

  function handlePreviewNavigation(event: MouseEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const anchor = target.closest("a[href]");
    if (!anchor) return;

    event.preventDefault();
    const href = anchor.getAttribute("href") ?? "";
    if (!href.startsWith("/") || href.startsWith("//")) return;

    const pathname = href.split(/[?#]/, 1)[0]?.replace(/\/+$/, "") ?? "";
    const slug = pathname.replace(/^\/+/, "");
    const previewPage = baseSnapshot.pages.find((page) =>
      slug ? page.slug === slug : page.kind === "HOME" || page.slug === "",
    );
    if (previewPage) setActivePageSlug(previewPage.slug);
  }

  const activePageMeta =
    summary.supportedPages.find(
      (page) => (page.slug === "home" ? "" : page.slug) === activePageSlug || page.slug === activePageSlug,
    ) ?? summary.supportedPages[0];

  const frameWidth = viewport === "mobile" ? "390px" : viewport === "tablet" ? "768px" : "100%";

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      {/* THE IMMERSIVE WEBSITE STUDIO HEADER */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container py-6 lg:py-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <MarketingBreadcrumb
              items={[
                { label: "Home", href: "/" },
                { label: "Templates", href: "/templates" },
                { label: summary.name },
              ]}
            />
            <Link
              href="/templates"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4F5663] transition-colors hover:text-[#161B22]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Template Gallery
            </Link>
          </div>

          <div className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#B45309] uppercase">
                  Architectural Studio · v{summary.version}
                </span>
                <AvailabilityPill status="AVAILABLE" detail="Website Builder Included" />
                <span className="border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wide text-[#161B22]">
                  {summary.entitlementTier === "premium" ? "Premium Tier" : "Standard Tier"}
                </span>
              </div>
              <h1 className="marketing-section-h2 mt-3 text-[#161B22]">
                {summary.name}
              </h1>
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#565D69]">
                {summary.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setControlsOpen((prev) => !prev)}
                aria-expanded={controlsOpen}
                className="inline-flex items-center gap-2 rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] px-4 py-2.5 text-sm font-medium text-[#161B22] transition-colors hover:border-[#161B22] cursor-pointer"
              >
                <Palette className="h-4 w-4 text-[#3156D8]" aria-hidden="true" />
                {controlsOpen ? "Hide Studio Controls" : "Customize Preview"}
              </button>
              <Link
                href={`/book-demo?source=template-preview&template=${encodeURIComponent(summary.slug)}`}
                className="inline-flex items-center gap-2 rounded-[3px] bg-[#3156D8] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2746B9]"
              >
                Request This Design
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SANDBOX DISCLOSURE + VIEWPORT & PAGE SWITCHER TOOLBAR */}
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]/95">
        <div className="marketing-container flex flex-col gap-4 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2.5 text-xs text-[#4F5663]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
            <span>
              <strong>Sandboxed Preview:</strong> Fictional institutional data only. Customizations remain local in your browser and never modify live school tenants.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Viewport Switcher */}
            <div
              role="group"
              aria-label="Preview viewport width"
              className="inline-flex rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] p-1"
            >
              {(
                [
                  { id: "desktop", label: "Desktop", Icon: Monitor },
                  { id: "tablet", label: "Tablet", Icon: Tablet },
                  { id: "mobile", label: "Mobile", Icon: Smartphone },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewport(id)}
                  aria-pressed={viewport === id}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[2px] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    viewport === id
                      ? "bg-[#161B22] text-white"
                      : "text-[#4F5663] hover:text-[#161B22]",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Supported Pages Strip (strictly derived from baseSnapshot.pages) */}
        <div className="marketing-container flex flex-wrap items-center gap-2 border-t border-[#DCDCD5] py-3">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#565D69]">
            Template Pages ({baseSnapshot.pages.length}):
          </span>
          {baseSnapshot.pages.map((page) => {
            const active = activePageSlug === page.slug;
            return (
              <button
                key={page.id}
                type="button"
                onClick={() => setActivePageSlug(page.slug)}
                aria-pressed={active}
                className={cn(
                  "rounded-[3px] border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-[#3156D8] bg-[#3156D8] text-white"
                    : "border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22] hover:border-[#161B22]",
                )}
              >
                {page.kind === "HOME" ? "Home" : page.title}
              </button>
            );
          })}
        </div>
      </section>

      {/* STUDIO WORKBENCH: ISOLATED CONTROLS + LIVE SANDBOXED RENDERER */}
      <section className="marketing-container py-8 lg:py-10">
        <div className="grid min-w-0 gap-8 lg:grid-cols-12 lg:items-start">
          {controlsOpen ? (
            <aside
              aria-label="Isolated template customization controls"
              className="min-w-0 space-y-6 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 shadow-2xs lg:col-span-4 xl:col-span-3"
            >
              <div className="flex items-center justify-between border-b border-[#DCDCD5] pb-4">
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                    Fictional Branding
                  </p>
                  <h2 className="marketing-font-display mt-1 text-lg font-semibold text-[#161B22]">
                    Identity Sandbox
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleResetStudio}
                  className="inline-flex items-center gap-1 rounded-[3px] border border-[#DCDCD5] px-2.5 py-1 text-[11px] font-medium text-[#4F5663] hover:border-[#161B22] hover:text-[#161B22] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Reset
                </button>
              </div>

              {/* Sample School Name */}
              <div>
                <label
                  htmlFor="studio-school-name"
                  className="block text-xs font-semibold uppercase tracking-wide text-[#161B22]"
                >
                  Sample School Name
                </label>
                <input
                  id="studio-school-name"
                  type="text"
                  maxLength={60}
                  value={fictionalSchoolName}
                  onChange={(e) => setFictionalSchoolName(e.target.value)}
                  className="mt-2 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-2 text-sm text-[#161B22] outline-none focus:border-[#3156D8]"
                  placeholder="Enter sample institution name"
                />
              </div>

              {/* Preset Emblem / Crest */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#161B22]">
                  Sample Crest Preview
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {CREST_PRESETS.map((crest) => (
                    <button
                      key={crest.id}
                      type="button"
                      onClick={() => setSelectedCrestId(crest.id)}
                      aria-pressed={selectedCrestId === crest.id}
                      className={cn(
                        "flex flex-col items-center rounded-[3px] border p-2.5 text-center transition-colors cursor-pointer",
                        selectedCrestId === crest.id
                          ? "border-[#3156D8] bg-[#3156D8]/5"
                          : "border-[#DCDCD5] bg-[#FFFFFF] hover:border-[#161B22]",
                      )}
                    >
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white"
                        style={{ backgroundColor: safePrimary }}
                      >
                        {crest.monogram}
                      </span>
                      <span className="mt-1.5 text-[11px] font-medium text-[#161B22]">
                        {crest.label.split(" ")[0]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Official Template Variations (when present) */}
              {variations.length > 0 ? (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#161B22]">
                    Template Palettes
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSelectVariation("default")}
                      className={cn(
                        "rounded-[2px] border px-3 py-1 text-xs font-medium cursor-pointer",
                        selectedVariationKey === "default"
                          ? "border-[#161B22] bg-[#161B22] text-white"
                          : "border-[#DCDCD5] text-[#4F5663]",
                      )}
                    >
                      Original
                    </button>
                    {variations.map((v) => (
                      <button
                        key={v.key}
                        type="button"
                        onClick={() => handleSelectVariation(v.key)}
                        className={cn(
                          "rounded-[2px] border px-3 py-1 text-xs font-medium cursor-pointer",
                          selectedVariationKey === v.key
                            ? "border-[#161B22] bg-[#161B22] text-white"
                            : "border-[#DCDCD5] text-[#4F5663]",
                        )}
                      >
                        {v.name}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Color Swatches */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#161B22]">
                  Primary &amp; Accent Colors
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {STUDIO_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setCustomPrimary(preset.primary);
                        setCustomAccent(preset.accent);
                      }}
                      className="flex items-center gap-2 rounded-[3px] border border-[#DCDCD5] px-2.5 py-2 text-left text-xs text-[#161B22] hover:border-[#161B22] cursor-pointer"
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-black/10"
                        style={{ backgroundColor: preset.primary }}
                      />
                      <span className="truncate font-medium">{preset.label}</span>
                    </button>
                  ))}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label className="text-[11px] font-medium text-[#565D69]">
                    Primary Hex
                    <input
                      type="text"
                      value={customPrimary}
                      onChange={(e) => setCustomPrimary(e.target.value)}
                      className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-1.5 font-mono text-xs text-[#161B22]"
                    />
                  </label>
                  <label className="text-[11px] font-medium text-[#565D69]">
                    Accent Hex
                    <input
                      type="text"
                      value={customAccent}
                      onChange={(e) => setCustomAccent(e.target.value)}
                      className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-1.5 font-mono text-xs text-[#161B22]"
                    />
                  </label>
                </div>
              </div>

              {/* Verified Template Architecture Specs */}
              <div className="border-t border-[#DCDCD5] pt-4 text-xs text-[#565D69]">
                <p className="font-semibold uppercase tracking-wide text-[#161B22]">
                  Architecture Summary
                </p>
                <dl className="mt-2 space-y-1.5">
                  <div className="flex justify-between">
                    <dt>Design Style</dt>
                    <dd className="font-medium text-[#161B22]">{summary.designStyle}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Included Pages</dt>
                    <dd className="font-medium text-[#161B22]">{summary.supportedPages.length}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Configured Sections</dt>
                    <dd className="font-medium text-[#161B22]">{summary.supportedSectionCount}</dd>
                  </div>
                </dl>
              </div>
            </aside>
          ) : null}

          {/* PREVIEW FRAME */}
          <div className={cn("min-w-0", controlsOpen ? "lg:col-span-8 xl:col-span-9" : "lg:col-span-12")}>
            <div onClickCapture={handlePreviewNavigation} className="overflow-hidden rounded-[4px] border border-[#161B22] bg-[#FFFFFF] shadow-sm">
              {/* Simulated Browser Chrome Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCDCD5] bg-[#F5F3EE] px-4 py-3">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-7 w-7 items-center justify-center rounded-[3px] text-xs font-bold text-white"
                    style={{ backgroundColor: safePrimary }}
                  >
                    {selectedCrest.monogram}
                  </span>
                  <div className="text-xs">
                    <p className="font-semibold text-[#161B22]">
                      {cleanSchoolName} · {selectedCrest.subtitle}
                    </p>
                    <p className="text-[#565D69]">
                      Viewing page: {activePageMeta?.title ?? "Home"} ({viewport})
                    </p>
                  </div>
                </div>
                <span className="rounded-[2px] border border-[#DCDCD5] bg-[#FFFFFF] px-3 py-1 font-mono text-[11px] text-[#565D69]">
                  preview.school.arclivolabs.com/{activePageSlug}
                </span>
              </div>

              {/* Scrollable / Centered Breakpoint Viewport */}
              <div className="min-w-0 max-w-full overflow-x-auto bg-[#ECEAE3] p-4 sm:p-6">
                <div
                  className="marketing-template-preview isolate mx-auto overflow-hidden rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] shadow-xs transition-all duration-200"
                  style={{ width: frameWidth, maxWidth: "100%" }}
                >
                  <PlateSwitchPanel switchKey={`${activePageSlug}-${viewport}`}>
                    <WebsiteRenderer
                      snapshot={sandboxedSnapshot}
                      schoolName={cleanSchoolName}
                      pageSlug={activePageSlug}
                      mode="preview"
                      activeBreakpoint={viewport}
                      mainLandmark={false}
                    />
                  </PlateSwitchPanel>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
