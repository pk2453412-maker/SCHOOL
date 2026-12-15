"use client";

import { useMemo, useState, type FormEvent, type MouseEvent } from "react";
import { ShieldCheck } from "lucide-react";
import { WebsiteRenderer, type WebsiteBreakpointMode } from "@arclivo/website-builder";
import { PlateSwitchPanel } from "@/features/marketing/motion/MarketingMotion";
import type { SchoolStudioConfig } from "../schemas/studio-config";
import { compileStudioWebsiteSnapshot } from "./buildStudioSnapshot";
import { renderSchoolCrestIcon } from "../mobile-preview/StudioMobilePreviews";

export type StudioWebsiteViewport = "desktop" | "laptop" | "tablet" | "mobile";

export function mapViewportToBreakpoint(viewport: StudioWebsiteViewport): WebsiteBreakpointMode {
  if (viewport === "mobile") return "mobile";
  if (viewport === "tablet") return "tablet";
  return "desktop";
}

export function getViewportPixelWidth(viewport: StudioWebsiteViewport): string {
  switch (viewport) {
    case "mobile":
      return "390px";
    case "tablet":
      return "768px";
    case "laptop":
      return "1024px";
    case "desktop":
    default:
      return "100%";
  }
}

export function StudioWebsiteCanvas({
  config,
  viewport,
}: {
  config: SchoolStudioConfig;
  viewport: StudioWebsiteViewport;
}) {
  const compiled = useMemo(() => compileStudioWebsiteSnapshot(config), [config]);
  const [selectedPageSlug, setSelectedPageSlug] = useState<string>(
    compiled.supportedPages[0]?.slug ?? "",
  );
  const [interceptNotice, setInterceptNotice] = useState<string | null>(null);

  const activePageSlug = compiled.supportedPages.some((p) => p.slug === selectedPageSlug)
    ? selectedPageSlug
    : (compiled.supportedPages[0]?.slug ?? "");

  function handlePreviewNavigation(event: MouseEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const anchor = target.closest("a[href]");
    if (!anchor) return;

    event.preventDefault();
    const href = anchor.getAttribute("href") ?? "";
    if (!href.startsWith("/") || href.startsWith("//")) {
      setInterceptNotice(
        "External or login links remain sandboxed inside the public School Studio.",
      );
      return;
    }

    const pathname = href.split(/[?#]/, 1)[0]?.replace(/\/+$/, "") ?? "";
    const slug = pathname.replace(/^\/+/, "");
    const match = compiled.snapshot.pages.find((page) =>
      slug ? page.slug === slug : page.kind === "HOME" || page.slug === "",
    );

    if (match) {
      setSelectedPageSlug(match.slug);
      setInterceptNotice(null);
    } else {
      setInterceptNotice(
        `Page "/${slug}" is outside this template's supported preview pages.`,
      );
    }
  }

  function handlePreviewFormSubmit(event: FormEvent<HTMLDivElement>) {
    event.preventDefault();
    setInterceptNotice(
      "Preview only: admission inquiries and contact forms are disabled in the public School Studio.",
    );
  }

  const activePage =
    compiled.supportedPages.find((p) => p.slug === activePageSlug) ??
    compiled.supportedPages[0];
  const emailSlug =
    config.shortName.toLowerCase().replace(/[^a-z0-9]/g, "") || "sunrise";

  return (
    <div className="space-y-3">
      {/* Supported Template Page Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Supported template pages">
          {compiled.supportedPages.map((page) => {
            const isActive = page.slug === activePageSlug;
            return (
              <button
                key={page.slug || "home"}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setSelectedPageSlug(page.slug);
                  setInterceptNotice(null);
                }}
                className={
                  isActive
                    ? "cursor-pointer rounded-[3px] bg-[#161B22] px-2.5 py-1 text-xs font-semibold text-white"
                    : "cursor-pointer rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-1 text-xs font-medium text-[#161B22] hover:border-[#3156D8]"
                }
              >
                {page.title}
              </button>
            );
          })}
        </div>

        <span className="font-mono text-[11px] text-[#565D69]">
          {compiled.templateMeta.name} · {compiled.supportedPages.length} pages
        </span>
      </div>

      {interceptNotice ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[3px] border border-[#E3B252] bg-[#FFCB70]/25 px-3.5 py-2 text-xs text-[#3D2800]"
        >
          <span>{interceptNotice}</span>
          <button
            type="button"
            onClick={() => setInterceptNotice(null)}
            className="cursor-pointer font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Browser Simulation Chrome */}
      <div
        onClickCapture={handlePreviewNavigation}
        onSubmitCapture={handlePreviewFormSubmit}
        className="overflow-hidden rounded-[4px] border border-[#161B22] bg-[#FFFFFF] shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCDCD5] bg-[#F5F3EE] px-4 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {renderSchoolCrestIcon(config, "size-7")}
            <div className="min-w-0 text-xs">
              <p className="truncate font-semibold text-[#161B22]">{config.schoolName}</p>
              <p className="truncate text-[#565D69]">
                {activePage?.title ?? "Home"} · {viewport} width
              </p>
            </div>
          </div>
          <span className="max-w-full truncate rounded-[2px] border border-[#DCDCD5] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[11px] text-[#565D69]">
            https://{emailSlug}.school-preview.arclivolabs.com/{activePageSlug}
          </span>
        </div>

        <div className="min-w-0 max-w-full overflow-x-auto bg-[#E8E5DC] p-3 sm:p-5">
          <div
            data-viewport={viewport}
            className="marketing-template-preview isolate mx-auto overflow-hidden rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] shadow-xs transition-[width] duration-200"
            style={{ width: getViewportPixelWidth(viewport), maxWidth: "100%" }}
          >
            <PlateSwitchPanel switchKey={`${config.templateId}-${activePageSlug}-${viewport}`}>
              <WebsiteRenderer
                snapshot={compiled.snapshot}
                schoolName={config.schoolName}
                pageSlug={activePageSlug}
                mode="preview"
                activeBreakpoint={mapViewportToBreakpoint(viewport)}
                mainLandmark={false}
              />
            </PlateSwitchPanel>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCDCD5] bg-[#FAF9F5] px-4 py-2 text-[11px] text-[#565D69]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-[#3156D8]" aria-hidden="true" />
            Isolated Preview Canvas — Changes stay strictly inside your browser session.
          </span>
          <span className="font-mono">No school record created</span>
        </div>
      </div>
    </div>
  );
}
