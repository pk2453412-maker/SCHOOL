"use client";

import { ClipboardCopy, ClipboardPaste, Eye, Layers, PanelLeft, SlidersHorizontal, Sparkles } from "lucide-react";
import { useWebsiteEditorExternalData, useWebsiteEditorStore } from "../store/editor-context";

export function BuilderQuickHeaderBar({
  onOpenMobileLeft,
  onOpenMobileRight,
  leftCollapsed,
  rightCollapsed,
}: {
  onOpenMobileLeft: () => void;
  onOpenMobileRight: () => void;
  leftCollapsed: boolean;
  rightCollapsed: boolean;
}) {
  const pages = useWebsiteEditorStore((s) => s.document.pages);
  const activePageId = useWebsiteEditorStore((s) => s.activePageId);
  const siteName = useWebsiteEditorStore((s) => s.document.schoolName);
  const editorMode = useWebsiteEditorStore((s) => s.editorMode);
  const setEditorMode = useWebsiteEditorStore((s) => s.setEditorMode);
  const selectedSectionId = useWebsiteEditorStore((s) => s.selectedSectionId);
  const copiedSectionStyle = useWebsiteEditorStore((s) => s.copiedSectionStyle);
  const copySectionStyle = useWebsiteEditorStore((s) => s.copySectionStyle);
  const pasteSectionStyle = useWebsiteEditorStore((s) => s.pasteSectionStyle);
  const pendingInsertIndex = useWebsiteEditorStore((s) => s.pendingInsertIndex);
  const setPendingInsertIndex = useWebsiteEditorStore((s) => s.setPendingInsertIndex);
  const canEditDesign = useWebsiteEditorStore((s) => s.permissions.canEditDesign);
  const external = useWebsiteEditorExternalData();

  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];
  const displaySiteName = external.siteDisplayName || siteName || "School Website";

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        padding: "6px 12px",
        borderBottom: "1px solid var(--wb-border)",
        background: "var(--wb-surface-2, var(--wb-panel))",
        fontSize: 12,
      }}
      aria-label="Workspace controls and editing mode"
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", minWidth: 0 }}>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            fontWeight: 600,
            color: "var(--wb-muted)",
            maxWidth: 260,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
          title={displaySiteName}
        >
          <Layers size={13} style={{ color: "var(--wb-accent)", flexShrink: 0 }} aria-hidden="true" />
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
            Editing: <strong style={{ color: "var(--wb-text)" }}>{activePage?.title ?? "Page"}</strong> ({activePage?.slug ? `/${activePage.slug}` : "/"})
          </span>
        </span>

        {pendingInsertIndex !== null ? (
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "2px 8px",
              borderRadius: 99,
              background: "var(--wb-accent-soft)",
              color: "var(--wb-accent)",
              fontSize: 11.5,
              fontWeight: 600,
            }}
          >
            <span>Inserting at position #{pendingInsertIndex + 1}</span>
            <button
              type="button"
              onClick={() => setPendingInsertIndex(null)}
              style={{
                border: "none",
                background: "transparent",
                color: "inherit",
                cursor: "pointer",
                textDecoration: "underline",
                fontSize: 11,
                padding: 0,
              }}
            >
              Cancel
            </button>
          </div>
        ) : null}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        {selectedSectionId && canEditDesign ? (
          <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <button
              type="button"
              className="wb-btn"
              style={{ height: 26, padding: "0 8px", fontSize: 11 }}
              onClick={() => copySectionStyle(selectedSectionId)}
              title="Copy layout & color style from the selected section"
            >
              <ClipboardCopy size={11} aria-hidden="true" />
              <span>Copy Style</span>
            </button>
            {copiedSectionStyle ? (
              <button
                type="button"
                className="wb-btn wb-btn-active"
                style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                onClick={() => pasteSectionStyle(selectedSectionId)}
                title="Apply copied style settings to this section"
              >
                <ClipboardPaste size={11} aria-hidden="true" />
                <span>Paste Style</span>
              </button>
            ) : null}
          </div>
        ) : null}

        {external.previewHref ? (
          <a
            href={external.previewHref}
            target="_blank"
            rel="noreferrer"
            className="wb-btn"
            style={{ height: 26, padding: "0 8px", fontSize: 11, textDecoration: "none" }}
            title="Open full draft preview in new tab"
          >
            <Eye size={11} aria-hidden="true" />
            <span>Draft Tab</span>
          </a>
        ) : null}

        <div
          role="group"
          aria-label="Editing complexity mode"
          style={{
            display: "inline-flex",
            padding: 2,
            borderRadius: 8,
            border: "1px solid var(--wb-border-strong)",
            background: "var(--wb-bg)",
          }}
        >
          <button
            type="button"
            className={`wb-btn ${editorMode === "easy" ? "wb-btn-active" : ""}`}
            style={{
              height: 24,
              padding: "0 8px",
              fontSize: 11.5,
              border: "none",
              borderRadius: 6,
            }}
            onClick={() => setEditorMode("easy")}
            data-testid="editor-mode-easy"
            title="Simplified editing focused on text, images, colors, and layout presets"
          >
            <Sparkles size={11} aria-hidden="true" />
            <span>Easy Mode</span>
          </button>
          <button
            type="button"
            className={`wb-btn ${editorMode === "advanced" ? "wb-btn-active" : ""}`}
            style={{
              height: 24,
              padding: "0 8px",
              fontSize: 11.5,
              border: "none",
              borderRadius: 6,
            }}
            onClick={() => setEditorMode("advanced")}
            data-testid="editor-mode-advanced"
            title="Full designer inspector with spacing, typography, animations, and device rules"
          >
            <SlidersHorizontal size={11} aria-hidden="true" />
            <span>Advanced</span>
          </button>
        </div>

        <button
          type="button"
          className="wb-btn"
          style={{ height: 26, padding: "0 8px", fontSize: 11 }}
          onClick={onOpenMobileLeft}
          title={leftCollapsed ? "Show left sidebar panels" : "Hide left sidebar panels"}
        >
          <PanelLeft size={11} aria-hidden="true" />
          <span>{leftCollapsed ? "Show Left" : "Hide Left"}</span>
        </button>

        <button
          type="button"
          className="wb-btn"
          style={{ height: 26, padding: "0 8px", fontSize: 11 }}
          onClick={onOpenMobileRight}
          title={rightCollapsed ? "Show properties panel" : "Hide properties panel"}
        >
          <SlidersHorizontal size={11} aria-hidden="true" />
          <span>{rightCollapsed ? "Show Inspector" : "Hide Inspector"}</span>
        </button>
      </div>
    </div>
  );
}
