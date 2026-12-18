"use client";

import { useState } from "react";
import { ArrowLeft, Laptop, Monitor, RefreshCw, RotateCw, Smartphone, Tablet } from "lucide-react";
import { WebsiteRenderer } from "../../engine/WebsiteRenderer";
import { ResponsivePreviewViewport } from "../../preview/ResponsivePreviewViewport";
import {
  PREVIEW_ZOOM_PRESETS,
  previewViewportPresets,
  resolvePreviewDimensions,
} from "../../preview/preview-presets";
import type { ReleaseSnapshot } from "../../schemas/page.schema";
import { normalizePageSlug } from "../../utils/safety";
import { useWebsiteEditorExternalData, useWebsiteEditorStore } from "../store/editor-context";
import { buildPreviewSnapshotFromDocument, type WebsiteDevicePreset } from "../store/editor-types";

export function FullscreenPreview() {
  const isOpen = useWebsiteEditorStore((s) => s.isFullscreenPreview);
  const setFullscreenPreview = useWebsiteEditorStore((s) => s.setFullscreenPreview);
  const document = useWebsiteEditorStore((s) => s.document);
  const activePageId = useWebsiteEditorStore((s) => s.activePageId);
  const setActivePage = useWebsiteEditorStore((s) => s.setActivePage);
  const activeDevice = useWebsiteEditorStore((s) => s.activeDevice);
  const setActiveDevice = useWebsiteEditorStore((s) => s.setActiveDevice);
  const orientation = useWebsiteEditorStore((s) => s.previewOrientation);
  const setOrientation = useWebsiteEditorStore((s) => s.setPreviewOrientation);
  const customWidth = useWebsiteEditorStore((s) => s.customPreviewWidth);
  const customHeight = useWebsiteEditorStore((s) => s.customPreviewHeight);
  const zoom = useWebsiteEditorStore((s) => s.zoom);
  const setZoom = useWebsiteEditorStore((s) => s.setZoom);
  const externalData = useWebsiteEditorExternalData();

  const [renderMode, setRenderMode] = useState<"container" | "iframe">("iframe");
  const [refreshTick, setRefreshTick] = useState(0);

  if (!isOpen) return null;

  const activePage =
    document.pages.find((p) => p.id === activePageId) ?? document.pages[0];
  if (!activePage) return null;

  const dims = resolvePreviewDimensions({
    presetKey: activeDevice,
    orientation,
    customWidthPx: customWidth,
    customHeightPx: customHeight,
  });

  const snapshot = buildPreviewSnapshotFromDocument(document) as unknown as ReleaseSnapshot;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 80,
        background: "var(--wb-bg)",
        display: "flex",
        flexDirection: "column",
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Fullscreen draft preview"
      data-testid="fullscreen-preview-overlay"
    >
      <div className="wb-toolbar" style={{ flexWrap: "wrap", gap: 8 }}>
        <div className="wb-toolbar-group">
          <button
            type="button"
            className="wb-btn"
            onClick={() => setFullscreenPreview(false)}
          >
            <ArrowLeft size={13} aria-hidden="true" />
            <span>Return to Editor</span>
          </button>
          <span
            style={{
              padding: "2px 8px",
              borderRadius: 99,
              background: "var(--wb-accent-soft)",
              color: "var(--wb-accent)",
              fontWeight: 700,
              fontSize: 11,
            }}
          >
            DRAFT PREVIEW · UNPUBLISHED · NOINDEX
          </span>
        </div>

        <div className="wb-toolbar-group" style={{ flexWrap: "wrap" }}>
          <select
            aria-label="Preview page switcher"
            className="wb-select"
            style={{ width: 165 }}
            value={activePage.id}
            onChange={(e) => setActivePage(e.target.value)}
          >
            {document.pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.slug ? `/${p.slug}` : "/"})
              </option>
            ))}
          </select>

          <button
            type="button"
            className={`wb-btn wb-btn-icon ${activeDevice === "desktop" ? "wb-btn-active" : ""}`}
            onClick={() => setActiveDevice("desktop")}
            aria-label="Desktop preview"
          >
            <Monitor size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`wb-btn wb-btn-icon ${activeDevice === "laptop" ? "wb-btn-active" : ""}`}
            onClick={() => setActiveDevice("laptop")}
            aria-label="Laptop preview"
          >
            <Laptop size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`wb-btn wb-btn-icon ${activeDevice === "tablet" ? "wb-btn-active" : ""}`}
            onClick={() => setActiveDevice("tablet")}
            aria-label="Tablet preview"
          >
            <Tablet size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`wb-btn wb-btn-icon ${activeDevice === "mobile" ? "wb-btn-active" : ""}`}
            onClick={() => setActiveDevice("mobile")}
            aria-label="Mobile preview"
          >
            <Smartphone size={14} aria-hidden="true" />
          </button>

          <select
            aria-label="Fullscreen device preset"
            className="wb-select"
            style={{ width: 140 }}
            value={activeDevice}
            onChange={(e) => setActiveDevice(e.target.value as WebsiteDevicePreset)}
          >
            {previewViewportPresets.map((preset) => (
              <option key={preset.key} value={preset.key}>
                {preset.label} ({preset.widthPx}px)
              </option>
            ))}
          </select>

          <button
            type="button"
            className={`wb-btn wb-btn-icon ${orientation === "landscape" ? "wb-btn-active" : ""}`}
            onClick={() => setOrientation(orientation === "portrait" ? "landscape" : "portrait")}
            aria-label={`Orientation ${orientation}`}
            title={`Switch orientation (${orientation})`}
          >
            <RotateCw size={13} aria-hidden="true" />
          </button>

          <select
            aria-label="Fullscreen zoom"
            className="wb-select"
            style={{ width: 88 }}
            value={zoom === "fit" ? "fit" : String(zoom)}
            onChange={(e) => setZoom(e.target.value === "fit" ? "fit" : Number(e.target.value))}
          >
            {PREVIEW_ZOOM_PRESETS.map((z) => (
              <option key={String(z.value)} value={String(z.value)}>
                {z.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className={`wb-btn ${renderMode === "iframe" ? "wb-btn-active" : ""}`}
            onClick={() => setRenderMode((m) => (m === "iframe" ? "container" : "iframe"))}
          >
            {renderMode === "iframe" ? "Isolated Iframe" : "Container Frame"}
          </button>

          <button
            type="button"
            className="wb-btn wb-btn-icon"
            onClick={() => setRefreshTick((t) => t + 1)}
            aria-label="Refresh preview"
            title="Refresh preview"
          >
            <RefreshCw size={13} aria-hidden="true" />
          </button>

          <span style={{ fontSize: 11, color: "var(--wb-muted)", fontVariantNumeric: "tabular-nums" }}>
            {dims.widthPx}×{dims.heightPx}px
          </span>
        </div>
      </div>

      <div
        style={{
          flex: 1,
          overflow: "auto",
          display: "flex",
          justifyContent: "center",
          background: "var(--wb-canvas-bg)",
        }}
        onClickCapture={(e) => {
          const anchor = (e.target as HTMLElement | null)?.closest("a");
          if (!anchor) return;
          const rawHref = anchor.getAttribute("href") ?? "";
          e.preventDefault();
          if (rawHref.startsWith("/")) {
            const targetSlug = normalizePageSlug(rawHref).slug;
            const targetPage = document.pages.find(
              (p) => normalizePageSlug(p.slug).slug === targetSlug,
            );
            if (targetPage) {
              setActivePage(targetPage.id);
            }
          }
        }}
        onSubmitCapture={(e) => e.preventDefault()}
      >
        <ResponsivePreviewViewport
          key={`${renderMode}-${refreshTick}`}
          viewportWidthPx={dims.widthPx}
          viewportHeightPx={dims.heightPx}
          zoom={zoom}
          mode={renderMode}
          iframeTitle={`${document.schoolName} fullscreen draft preview`}
          frameTestId="fullscreen-viewport-frame"
        >
          <WebsiteRenderer
            snapshot={snapshot}
            schoolName={document.schoolName}
            pageSlug={activePage.slug}
            mode="preview"
            activeBreakpoint={dims.breakpoint}
            cmsCollections={externalData.cmsCollections}
          />
        </ResponsivePreviewViewport>
      </div>
    </div>
  );
}
