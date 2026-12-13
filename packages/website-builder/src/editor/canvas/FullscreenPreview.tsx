"use client";

import { ArrowLeft, Laptop, Monitor, Smartphone, Tablet } from "lucide-react";
import { WebsiteRenderer } from "../../engine/WebsiteRenderer";
import type { ReleaseSnapshot } from "../../schemas/page.schema";
import { normalizePageSlug } from "../../utils/safety";
import { useWebsiteEditorStore } from "../store/editor-context";
import {
  DEVICE_VIEWPORT_WIDTHS,
  buildPreviewSnapshotFromDocument,
  getBreakpointForDevice,
} from "../store/editor-types";

export function FullscreenPreview() {
  const isOpen = useWebsiteEditorStore((s) => s.isFullscreenPreview);
  const setFullscreenPreview = useWebsiteEditorStore((s) => s.setFullscreenPreview);
  const document = useWebsiteEditorStore((s) => s.document);
  const activePageId = useWebsiteEditorStore((s) => s.activePageId);
  const setActivePage = useWebsiteEditorStore((s) => s.setActivePage);
  const activeDevice = useWebsiteEditorStore((s) => s.activeDevice);
  const setActiveDevice = useWebsiteEditorStore((s) => s.setActiveDevice);

  if (!isOpen) return null;

  const activePage =
    document.pages.find((p) => p.id === activePageId) ?? document.pages[0];
  if (!activePage) return null;

  const viewportWidth = DEVICE_VIEWPORT_WIDTHS[activeDevice];
  const breakpoint = getBreakpointForDevice(activeDevice);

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
      <div className="wb-toolbar">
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

        <div className="wb-toolbar-group">
          <select
            aria-label="Preview page switcher"
            className="wb-select"
            style={{ width: 170 }}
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
        </div>
      </div>

      <div
        style={{
          flex: 1,
          overflow: "auto",
          padding: 20,
          display: "flex",
          justifyContent: "center",
          background: "var(--wb-canvas-bg)",
        }}
        onClickCapture={(e) => {
          // Intercept internal nav links to switch draft preview pages safely without leaving modal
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
        <div
          className="wb-canvas-viewport-frame"
          style={{ width: viewportWidth, maxWidth: "100%" }}
        >
          <WebsiteRenderer
            snapshot={snapshot}
            schoolName={document.schoolName}
            pageSlug={activePage.slug}
            mode="preview"
            activeBreakpoint={breakpoint}
          />
        </div>
      </div>
    </div>
  );
}
