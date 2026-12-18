"use client";

import { useMemo, useState } from "react";
import {
  ExternalLink,
  Laptop,
  Maximize2,
  Minimize2,
  Monitor,
  RefreshCw,
  RotateCw,
  Smartphone,
  Tablet,
} from "lucide-react";
import {
  Badge,
  Button,
  NativeSelect,
  Separator,
} from "@arclivo/ui";
import {
  PREVIEW_ZOOM_PRESETS,
  ResponsivePreviewViewport,
  WebsiteRenderer,
  getPreviewViewportPreset,
  normalizePageSlug,
  previewViewportPresets,
  resolvePreviewDimensions,
  type PreviewOrientation,
  type PreviewViewportKey,
  type PreviewZoomValue,
  type ReleaseSnapshot,
  type WebsiteCmsCollectionsData,
  type WebsiteRenderMode,
} from "@arclivo/website-builder";

export interface WebsitePreviewToolbarProps {
  snapshot: ReleaseSnapshot;
  schoolName: string;
  initialPageSlug?: string;
  mode?: WebsiteRenderMode;
  previewTokenEndpoint?: string;
  cmsCollections?: WebsiteCmsCollectionsData;
  extraControls?: React.ReactNode;
}

function viewportIcon(key: PreviewViewportKey) {
  switch (key) {
    case "desktop":
    case "large-desktop":
      return <Monitor aria-hidden="true" size={15} />;
    case "laptop":
      return <Laptop aria-hidden="true" size={15} />;
    case "tablet":
    case "tablet-landscape":
      return <Tablet aria-hidden="true" size={15} />;
    case "mobile":
    case "small-mobile":
    case "xs-mobile":
    case "large-mobile":
      return <Smartphone aria-hidden="true" size={15} />;
  }
}

export function WebsitePreviewToolbar({
  snapshot,
  schoolName,
  initialPageSlug = "",
  mode = "preview",
  previewTokenEndpoint,
  cmsCollections,
  extraControls,
}: WebsitePreviewToolbarProps) {
  const [viewportKey, setViewportKey] = useState<PreviewViewportKey>("desktop");
  const [orientation, setOrientation] = useState<PreviewOrientation>("portrait");
  const [customWidth, setCustomWidth] = useState<number | null>(null);
  const [customHeight, setCustomHeight] = useState<number | null>(null);
  const [zoom, setZoom] = useState<PreviewZoomValue>("fit");
  const [renderMode, setRenderMode] = useState<"container" | "iframe">("iframe");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pageSlug, setPageSlug] = useState<string>(normalizePageSlug(initialPageSlug).slug);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [openingLink, setOpeningLink] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  const preset = useMemo(() => getPreviewViewportPreset(viewportKey), [viewportKey]);
  const dims = useMemo(
    () =>
      resolvePreviewDimensions({
        presetKey: preset.key,
        orientation,
        customWidthPx: customWidth,
        customHeightPx: customHeight,
      }),
    [preset.key, orientation, customWidth, customHeight],
  );

  const quickPresets = useMemo(
    () =>
      previewViewportPresets.filter((p) =>
        ["desktop", "laptop", "tablet-landscape", "tablet", "large-mobile", "mobile", "xs-mobile"].includes(p.key),
      ),
    [],
  );

  const pageOptions = useMemo(
    () =>
      snapshot.pages.map((p) => ({
        value: normalizePageSlug(p.slug).slug,
        label: `${p.title} (${normalizePageSlug(p.slug).slug ? `/${normalizePageSlug(p.slug).slug}` : "/"})`,
      })),
    [snapshot.pages],
  );

  async function handleOpenShareablePreview() {
    if (!previewTokenEndpoint) return;
    setOpeningLink(true);
    setLinkError(null);
    try {
      const response = await fetch(previewTokenEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pageSlug }),
      });
      const json = (await response.json()) as {
        data?: { previewToken?: string };
        error?: { message?: string };
      };
      if (!response.ok || !json.data?.previewToken) {
        setLinkError(json.error?.message ?? "Unable to create temporary preview link.");
        return;
      }
      const query = pageSlug ? `?page=${encodeURIComponent(pageSlug)}` : "";
      window.open(
        `/preview/website/${encodeURIComponent(json.data.previewToken)}${query}`,
        "_blank",
        "noopener,noreferrer",
      );
    } catch {
      setLinkError("Network error while creating temporary preview link.");
    } finally {
      setOpeningLink(false);
    }
  }

  return (
    <div className={isFullscreen ? "fixed inset-0 z-50 flex flex-col gap-3 bg-background p-4 overflow-auto" : "space-y-4"}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={mode === "published" ? "success" : "warning"}>
            {mode === "published" ? "Published snapshot" : "Draft preview"}
          </Badge>
          <Badge variant="outline">Template: {snapshot.website.templateKey}</Badge>
          <Separator orientation="vertical" className="hidden h-5 sm:block" />
          <label htmlFor="ws-preview-page-select" className="sr-only">
            Preview page
          </label>
          <NativeSelect
            id="ws-preview-page-select"
            value={pageSlug}
            onChange={(event) => setPageSlug(event.target.value)}
            className="h-9 min-w-40"
          >
            {pageOptions.map((option) => (
              <option key={option.value || "__home__"} value={option.value}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
          {extraControls}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Viewport size selector">
          {quickPresets.map((item) => {
            const active = item.key === preset.key && !customWidth;
            return (
              <Button
                key={item.key}
                type="button"
                variant={active ? "primary" : "outline"}
                size="sm"
                aria-pressed={active}
                onClick={() => {
                  setViewportKey(item.key);
                  setCustomWidth(null);
                  setCustomHeight(null);
                  setOrientation(item.key === "tablet-landscape" ? "landscape" : "portrait");
                }}
                title={`${item.label} (${item.widthPx}px)`}
              >
                {viewportIcon(item.key)}
                <span className="hidden lg:inline">{item.shortLabel}</span>
                <span className="text-[11px] opacity-80">{item.widthPx}px</span>
              </Button>
            );
          })}

          <label htmlFor="ws-all-device-presets" className="sr-only">All device presets</label>
          <NativeSelect
            id="ws-all-device-presets"
            value={viewportKey}
            onChange={(e) => {
              const key = e.target.value as PreviewViewportKey;
              setViewportKey(key);
              setCustomWidth(null);
              setCustomHeight(null);
              setOrientation(key === "tablet-landscape" ? "landscape" : "portrait");
            }}
            className="h-8 w-36 text-xs"
          >
            {previewViewportPresets.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label} ({p.widthPx}×{p.heightHintPx})
              </option>
            ))}
          </NativeSelect>

          <Button
            type="button"
            variant={customWidth === 375 ? "primary" : "outline"}
            size="sm"
            onClick={() => {
              setViewportKey("mobile");
              setCustomWidth(375);
              setCustomHeight(667);
              setOrientation("portrait");
            }}
            title="Switch to 375px standard mobile viewport"
          >
            375px
          </Button>

          <Button
            type="button"
            variant={orientation === "landscape" ? "primary" : "outline"}
            size="sm"
            onClick={() => setOrientation((o) => (o === "portrait" ? "landscape" : "portrait"))}
            title={`Toggle orientation (${orientation})`}
            aria-label={`Toggle orientation (${orientation})`}
          >
            <RotateCw aria-hidden="true" size={14} />
          </Button>

          <label htmlFor="ws-preview-zoom-select" className="sr-only">Zoom level</label>
          <NativeSelect
            id="ws-preview-zoom-select"
            value={zoom === "fit" ? "fit" : String(zoom)}
            onChange={(e) => setZoom(e.target.value === "fit" ? "fit" : Number(e.target.value))}
            className="h-8 w-20 text-xs"
          >
            {PREVIEW_ZOOM_PRESETS.map((z) => (
              <option key={String(z.value)} value={String(z.value)}>
                {z.label}
              </option>
            ))}
          </NativeSelect>

          <Button
            type="button"
            variant={renderMode === "iframe" ? "primary" : "outline"}
            size="sm"
            onClick={() => setRenderMode((m) => (m === "iframe" ? "container" : "iframe"))}
            title="Toggle isolated iframe viewport"
          >
            {renderMode === "iframe" ? "Iframe" : "Container"}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRefreshNonce((n) => n + 1)}
            aria-label="Refresh preview render"
          >
            <RefreshCw aria-hidden="true" size={14} />
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsFullscreen((f) => !f)}
            aria-label={isFullscreen ? "Exit fullscreen preview" : "Fullscreen preview"}
          >
            {isFullscreen ? <Minimize2 aria-hidden="true" size={14} /> : <Maximize2 aria-hidden="true" size={14} />}
          </Button>

          {previewTokenEndpoint ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={openingLink}
              onClick={handleOpenShareablePreview}
            >
              <ExternalLink aria-hidden="true" size={14} />
              <span>{openingLink ? "Creating..." : "Open preview tab"}</span>
            </Button>
          ) : null}
        </div>
      </div>

      {linkError ? (
        <p className="text-sm text-destructive" role="alert">
          {linkError}
        </p>
      ) : null}

      <div className="rounded-xl border border-border bg-muted/40">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-3 py-1.5 text-[11px] text-muted-foreground">
          <span>
            Active Viewport: <strong className="text-foreground">{dims.widthPx}×{dims.heightPx}px</strong> ({dims.breakpoint} breakpoint · {orientation})
          </span>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1">
              <span>W</span>
              <input
                type="number"
                min={280}
                max={2560}
                value={dims.widthPx}
                onChange={(e) => setCustomWidth(Number(e.target.value) || null)}
                className="h-6 w-16 rounded border border-border bg-background px-1.5 text-xs text-foreground"
                aria-label="Custom preview width"
              />
            </label>
            <label className="inline-flex items-center gap-1">
              <span>H</span>
              <input
                type="number"
                min={360}
                max={2000}
                value={dims.heightPx}
                onChange={(e) => setCustomHeight(Number(e.target.value) || null)}
                className="h-6 w-16 rounded border border-border bg-background px-1.5 text-xs text-foreground"
                aria-label="Custom preview height"
              />
            </label>
          </div>
        </div>
        <ResponsivePreviewViewport
          key={`${refreshNonce}-${renderMode}`}
          viewportWidthPx={dims.widthPx}
          viewportHeightPx={dims.heightPx}
          zoom={zoom}
          mode={renderMode}
          iframeTitle={`${schoolName} preview`}
        >
          <WebsiteRenderer
            snapshot={snapshot}
            schoolName={schoolName}
            pageSlug={pageSlug}
            mode={mode}
            activeBreakpoint={dims.breakpoint}
            cmsCollections={cmsCollections}
          />
        </ResponsivePreviewViewport>
      </div>
    </div>
  );
}
