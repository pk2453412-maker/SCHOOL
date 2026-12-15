"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Download,
  Globe,
  Laptop,
  Maximize2,
  Minimize2,
  Monitor,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  X,
} from "lucide-react";
import { cn } from "@arclivo/ui";
import { useMarketingLocale } from "@/features/marketing/localization";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
import { AvailabilityPill } from "@/features/marketing/shared/AvailabilityPill";
import { useSchoolStudioState } from "../hooks/useSchoolStudioState";
import {
  StudioMobilePreviews,
  type MobileStudioScreenId,
} from "../mobile-preview/StudioMobilePreviews";
import { exportStudioConceptPreviewPng } from "../utilities/concept-export";
import type { StudioTemplateMeta } from "../website-preview/buildStudioSnapshot";
import {
  StudioWebsiteCanvas,
  type StudioWebsiteViewport,
} from "../website-preview/StudioWebsiteCanvas";
import { SchoolStudioControls } from "./SchoolStudioControls";

export type StudioWorkspaceMode = "overview" | "website" | "mobile-app";
type CanvasSelection = "combined" | "website" | "mobile";

export function SchoolStudioWorkspace({
  mode,
  templates,
}: {
  mode: StudioWorkspaceMode;
  templates: readonly StudioTemplateMeta[];
}) {
  const { pick, t } = useMarketingLocale();
  const {
    config,
    logoStatus,
    updateConfig,
    selectPalette,
    uploadLogoFile,
    clearLogo,
    resetStudio,
  } = useSchoolStudioState();

  const initialCanvas: CanvasSelection =
    mode === "website" ? "website" : mode === "mobile-app" ? "mobile" : "combined";
  const [canvasSelection, setCanvasSelection] = useState<CanvasSelection>(initialCanvas);
  const [viewport, setViewport] = useState<StudioWebsiteViewport>("desktop");
  const [mobileScreen, setMobileScreen] = useState<MobileStudioScreenId>("parent");
  const [controlsDrawerOpen, setControlsDrawerOpen] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!fullscreenOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreenOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreenOpen]);

  const activeTemplateName =
    templates.find((item) => item.key === config.templateId)?.name ?? "Modern Academy";

  async function handleExportConcept() {
    const blob = await exportStudioConceptPreviewPng({
      config,
      templateName: activeTemplateName,
    });
    if (!blob) {
      setExportMessage("Image export unavailable in this browser context.");
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeSlug = config.shortName.toLowerCase().replace(/[^a-z0-9]/g, "") || "school";
    link.href = url;
    link.download = `arclivo-concept-preview-${safeSlug}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setExportMessage(
      "Downloaded Concept Preview PNG (architecture mockup only — not a live website or APK).",
    );
  }

  const pageTitle =
    mode === "website"
      ? pick({
          en: "School Website Customization Studio",
          hi: "विद्यालय वेबसाइट कस्टमाइज़ेशन स्टूडियो",
        })
      : mode === "mobile-app"
        ? pick({
            en: "Personalized Mobile App Branding Studio",
            hi: "विद्यालय मोबाइल ऐप ब्रांडिंग स्टूडियो",
          })
        : t("studioHeroTitle");

  const pageSubtitle =
    mode === "website"
      ? pick({
          en: "Select from 20 architectural school templates, apply custom typography and WCAG-audited school palettes, and test live responsive pages across Desktop, Laptop, Tablet, and Mobile.",
          hi: "20 विद्यालय टेम्पलेट में से चुनें, अपनी टाइपोग्राफ़ी और सुरक्षित रंग संयोजन लागू करें, और डेस्कटॉप से मोबाइल तक वास्तविक उत्तरदायी पृष्ठों का पूर्वावलोकन करें।",
        })
      : mode === "mobile-app"
        ? pick({
            en: "Configure your institution's signed Android APK concept and Safari iPhone PWA experience side-by-side across 10 functional campus screens.",
            hi: "अपने विद्यालय के एंड्रॉइड APK कॉन्सेप्ट और आईफोन सफारी PWA अनुभव को 10 प्रमुख स्क्रीन पर एक साथ देखें।",
          })
        : t("studioHeroSubtitle");

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      {/* Architectural Studio Header */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-10 lg:pt-12 lg:pb-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <MarketingBreadcrumb
              items={
                mode === "overview"
                  ? [{ label: "Home", href: "/" }, { label: "School Studio" }]
                  : [
                      { label: "Home", href: "/" },
                      { label: "School Studio", href: "/studio" },
                      { label: mode === "website" ? "Website Studio" : "Mobile App Studio" },
                    ]
              }
            />

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/studio"
                className={cn(
                  "rounded-[3px] border px-3 py-1.5 text-xs font-medium transition-colors",
                  mode === "overview"
                    ? "border-[#161B22] bg-[#161B22] text-white"
                    : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#3156D8]",
                )}
              >
                Studio Home
              </Link>
              <Link
                href="/studio/website"
                className={cn(
                  "rounded-[3px] border px-3 py-1.5 text-xs font-medium transition-colors",
                  mode === "website"
                    ? "border-[#161B22] bg-[#161B22] text-white"
                    : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#3156D8]",
                )}
              >
                Website Studio
              </Link>
              <Link
                href="/studio/mobile-app"
                className={cn(
                  "rounded-[3px] border px-3 py-1.5 text-xs font-medium transition-colors",
                  mode === "mobile-app"
                    ? "border-[#161B22] bg-[#161B22] text-white"
                    : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#3156D8]",
                )}
              >
                Mobile App Studio
              </Link>
            </div>
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="space-y-4 lg:col-span-8">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                  {t("studioBadge")}
                </span>
                <AvailabilityPill
                  status={mode === "mobile-app" ? "PREVIEW" : "AVAILABLE"}
                  detail={
                    mode === "mobile-app"
                      ? "Mobile Concept Preview"
                      : "Instant Isolated Workspace · Zero Registration"
                  }
                />
              </div>
              <h1 className="marketing-hero-h1-compact text-[#161B22]">{pageTitle}</h1>
              <p className="max-w-2xl text-base leading-relaxed text-[#565D69]">
                {pageSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
              {mode === "overview" ? (
                <>
                  <Link
                    href="/studio/website"
                    className="inline-flex h-11 items-center gap-2 rounded-[3px] bg-[#3156D8] px-4 text-xs font-semibold text-white hover:bg-[#2746B9]"
                  >
                    <Globe className="size-3.5" aria-hidden="true" />
                    {t("studioCustomizeWebsiteCta")}
                  </Link>
                  <Link
                    href="/studio/mobile-app"
                    className="inline-flex h-11 items-center gap-2 rounded-[3px] border border-[#161B22] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#161B22] hover:bg-[#161B22] hover:text-white"
                  >
                    <Smartphone className="size-3.5" aria-hidden="true" />
                    {t("studioPreviewMobileCta")}
                  </Link>
                </>
              ) : (
                <Link
                  href="/demo/school"
                  className="inline-flex h-11 items-center gap-2 rounded-[3px] border border-[#161B22] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#161B22] hover:bg-[#161B22] hover:text-white"
                >
                  <span>Explore Live ERP Demo</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Creative Workspace */}
      <section className="marketing-container py-8 lg:py-10">
        {/* Workspace Toolbar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Mobile Controls Trigger */}
            <button
              type="button"
              onClick={() => setControlsDrawerOpen((prev) => !prev)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#161B22] bg-[#161B22] px-3 py-1.5 text-xs font-semibold text-white lg:hidden"
            >
              <SlidersHorizontal className="size-3.5" aria-hidden="true" />
              {controlsDrawerOpen ? "Hide Customize Controls" : "Customize School"}
            </button>

            {/* Preview Canvas Mode Switch */}
            {mode === "overview" ? (
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Workspace preview mode">
                {(
                  [
                    { id: "combined", label: "Combined Workspace" },
                    { id: "website", label: "Website Canvas" },
                    { id: "mobile", label: "Mobile Previews" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCanvasSelection(tab.id)}
                    className={cn(
                      "cursor-pointer rounded-[3px] border px-3 py-1.5 text-xs font-medium transition-colors",
                      canvasSelection === tab.id
                        ? "border-[#3156D8] bg-[#E8EEFF] text-[#161B22] font-semibold"
                        : "border-[#DCDCD5] bg-[#F5F3EE] text-[#565D69] hover:text-[#161B22]",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            ) : null}

            {/* Website Viewport Switcher */}
            {canvasSelection !== "mobile" ? (
              <div
                className="flex flex-wrap items-center gap-1 border-l border-[#DCDCD5] pl-2"
                role="group"
                aria-label="Website preview viewport size"
              >
                {(
                  [
                    { id: "desktop", label: "Desktop", icon: Monitor },
                    { id: "laptop", label: "Laptop", icon: Laptop },
                    { id: "tablet", label: "Tablet", icon: Tablet },
                    { id: "mobile", label: "Mobile", icon: Smartphone },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = viewport === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setViewport(item.id)}
                      aria-pressed={active}
                      className={cn(
                        "cursor-pointer inline-flex items-center gap-1 rounded-[3px] border px-2.5 py-1.5 text-xs font-medium",
                        active
                          ? "border-[#161B22] bg-[#161B22] text-white"
                          : "border-[#DCDCD5] bg-white text-[#161B22] hover:border-[#3156D8]",
                      )}
                    >
                      <Icon className="size-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* Right Toolbar Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportConcept()}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#161B22] hover:border-[#161B22]"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>{t("studioExportAction")}</span>
            </button>

            <button
              type="button"
              onClick={() => setFullscreenOpen(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#161B22] hover:border-[#161B22]"
            >
              <Maximize2 className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Full-Screen Preview</span>
            </button>
          </div>
        </div>

        {exportMessage ? (
          <div
            role="status"
            className="mb-5 flex items-center justify-between gap-2 rounded-[3px] border border-[#BCE6CB] bg-[#ECFDF3] px-4 py-2.5 text-xs text-[#0F3B24]"
          >
            <span>{exportMessage}</span>
            <button
              type="button"
              onClick={() => setExportMessage(null)}
              className="cursor-pointer font-semibold underline"
            >
              Close
            </button>
          </div>
        ) : null}

        {/* Left Controls + Main Preview Canvas */}
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <aside
            aria-label="School branding customization controls"
            className={cn(
              "lg:col-span-4 xl:col-span-3 lg:block",
              controlsDrawerOpen ? "block" : "hidden",
            )}
          >
            <SchoolStudioControls
              config={config}
              templates={templates}
              logoStatus={logoStatus}
              onUpdate={updateConfig}
              onSelectPalette={selectPalette}
              onUploadLogo={uploadLogoFile}
              onClearLogo={clearLogo}
              onReset={resetStudio}
              focusArea={mode === "website" ? "website" : mode === "mobile-app" ? "mobile" : "all"}
            />
          </aside>

          <div className="space-y-8 min-w-0 lg:col-span-8 xl:col-span-9">
            {canvasSelection === "combined" || canvasSelection === "website" ? (
              <StudioWebsiteCanvas config={config} viewport={viewport} />
            ) : null}

            {canvasSelection === "combined" || canvasSelection === "mobile" ? (
              <section aria-label="Coordinated mobile application previews" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] pb-2">
                  <h2 className="marketing-font-display text-lg font-semibold text-[#161B22]">
                    Synchronized Mobile Identity · {config.appName}
                  </h2>
                  <Link
                    href="/studio/mobile-app"
                    className="text-xs font-semibold text-[#3156D8] hover:underline"
                  >
                    Open Dedicated Mobile Studio →
                  </Link>
                </div>
                <StudioMobilePreviews
                  config={config}
                  activeScreen={mobileScreen}
                  onSelectScreen={setMobileScreen}
                />
              </section>
            ) : null}
          </div>
        </div>
      </section>

      {/* Full-Screen Preview Modal */}
      {fullscreenOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full-screen school preview"
          className="fixed inset-0 z-50 flex flex-col bg-[#F5F3EE]"
        >
          <div className="flex items-center justify-between border-b border-[#DCDCD5] bg-[#FFFFFF] px-4 py-3">
            <div className="flex items-center gap-3 text-xs">
              <span className="font-mono font-semibold text-[#3156D8] uppercase">
                Full-Screen Concept Preview
              </span>
              <span className="font-semibold text-[#161B22]">{config.schoolName}</span>
            </div>
            <button
              type="button"
              onClick={() => setFullscreenOpen(false)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#161B22] bg-[#161B22] px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Minimize2 className="size-3.5" aria-hidden="true" />
              <span>Exit Full Screen</span>
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {canvasSelection === "mobile" ? (
              <StudioMobilePreviews
                config={config}
                activeScreen={mobileScreen}
                onSelectScreen={setMobileScreen}
              />
            ) : (
              <StudioWebsiteCanvas config={config} viewport={viewport} />
            )}
          </div>
        </div>
      ) : null}
    </main>
  );
}
