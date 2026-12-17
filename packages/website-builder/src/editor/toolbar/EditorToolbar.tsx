"use client";

import { useState } from "react";
import {
  Activity,
  ArrowLeft,
  Bookmark,
  Expand,
  History,
  Keyboard,
  Maximize2,
  Minimize2,
  Moon,
  PanelLeft,
  PanelRight,
  Rocket,
  Save,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { QualityCheckModal } from "../inspector/QualityCheckModal";
import { useWebsiteEditorStore } from "../store/editor-context";
import { AutosaveIndicator } from "./AutosaveIndicator";
import { DeviceSwitcher } from "./DeviceSwitcher";
import { UndoRedoControls } from "./UndoRedoControls";
import { ZoomControl } from "./ZoomControl";

export function EditorToolbar({
  backHref,
  onSaveDraft,
  onCreateCheckpoint,
  onValidateRelease,
  onSubmitForApproval,
  publishingHref,
  versionsHref,
  releaseStatusBadge,
  onExitEditor,
}: {
  backHref: string;
  onSaveDraft: () => void;
  onCreateCheckpoint?: () => void;
  onValidateRelease?: () => void;
  onSubmitForApproval?: () => void;
  publishingHref?: string;
  versionsHref?: string;
  releaseStatusBadge?: string;
  onExitEditor?: () => void;
}) {
  const schoolName = useWebsiteEditorStore((s) => s.document.schoolName);
  const websiteName = useWebsiteEditorStore((s) => s.document.websiteName);
  const pages = useWebsiteEditorStore((s) => s.document.pages);
  const activePageId = useWebsiteEditorStore((s) => s.activePageId);
  const setActivePage = useWebsiteEditorStore((s) => s.setActivePage);
  const isDirty = useWebsiteEditorStore((s) => s.isDirty);
  const saveStatus = useWebsiteEditorStore((s) => s.saveStatus);
  const leftCollapsed = useWebsiteEditorStore((s) => s.leftCollapsed);
  const rightCollapsed = useWebsiteEditorStore((s) => s.rightCollapsed);
  const toggleLeftPanel = useWebsiteEditorStore((s) => s.toggleLeftPanel);
  const toggleRightPanel = useWebsiteEditorStore((s) => s.toggleRightPanel);
  const editorTheme = useWebsiteEditorStore((s) => s.editorTheme);
  const setEditorTheme = useWebsiteEditorStore((s) => s.setEditorTheme);
  const setFullscreenPreview = useWebsiteEditorStore((s) => s.setFullscreenPreview);
  const setShortcutsOpen = useWebsiteEditorStore((s) => s.setShortcutsOpen);
  const [qualityOpen, setQualityOpen] = useState(false);

  const isFocusCanvas = leftCollapsed && rightCollapsed;
  const toggleFocusCanvas = () => {
    if (isFocusCanvas) {
      if (leftCollapsed) toggleLeftPanel();
      if (rightCollapsed) toggleRightPanel();
    } else {
      if (!leftCollapsed) toggleLeftPanel();
      if (!rightCollapsed) toggleRightPanel();
    }
  };

  return (
    <header className="wb-toolbar" aria-label="Visual Website Builder Toolbar">
      <div className="wb-toolbar-group">
        <a
          href={backHref}
          onClick={(e) => {
            if (isDirty && typeof window !== "undefined") {
              const proceed = window.confirm(
                "You have unsaved draft changes. Leave the editor or stay to finish saving?",
              );
              if (!proceed) {
                e.preventDefault();
                return;
              }
            }
            onExitEditor?.();
          }}
          className="wb-btn"
          title="Back to website dashboard"
        >
          <ArrowLeft size={13} aria-hidden="true" />
          <span>Dashboard</span>
        </a>

        <button
          type="button"
          className={`wb-btn wb-btn-icon ${!leftCollapsed ? "wb-btn-active" : ""}`}
          onClick={toggleLeftPanel}
          title="Toggle left sidebar"
          aria-label="Toggle left sidebar"
        >
          <PanelLeft size={14} aria-hidden="true" />
        </button>

        <div style={{ minWidth: 0, maxWidth: 165, lineHeight: 1.2, paddingRight: 6 }}>
          <div style={{ fontSize: 11, color: "var(--wb-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {schoolName} · <strong style={{ color: "var(--wb-warn)" }}>DRAFT</strong>
          </div>
          <div style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {websiteName}
          </div>
        </div>

        <select
          aria-label="Select page to edit"
          className="wb-select"
          style={{ width: 150, height: 30, padding: "2px 8px", fontSize: 12 }}
          value={activePageId}
          onChange={(e) => setActivePage(e.target.value)}
          data-testid="toolbar-page-selector"
        >
          {pages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title} ({p.slug ? `/${p.slug}` : "/"})
            </option>
          ))}
        </select>
      </div>

      <div className="wb-toolbar-group">
        <UndoRedoControls />
        <DeviceSwitcher />
        <ZoomControl />
      </div>

      <div className="wb-toolbar-group">
        <AutosaveIndicator onRetrySave={onSaveDraft} />

        {onCreateCheckpoint ? (
          <button
            type="button"
            className="wb-btn"
            onClick={onCreateCheckpoint}
            title="Create recoverable draft checkpoint"
          >
            <Bookmark size={13} aria-hidden="true" />
            <span>Checkpoint</span>
          </button>
        ) : null}

        <button
          type="button"
          className={`wb-btn ${isFocusCanvas ? "wb-btn-active" : ""}`}
          onClick={toggleFocusCanvas}
          title={isFocusCanvas ? "Restore left and right studio panels" : "Expand center canvas"}
          data-testid="toggle-focus-mode-btn"
        >
          {isFocusCanvas ? <Minimize2 size={13} aria-hidden="true" /> : <Maximize2 size={13} aria-hidden="true" />}
          <span>{isFocusCanvas ? "Panels" : "Focus"}</span>
        </button>

        <button
          type="button"
          className="wb-btn"
          onClick={() => setQualityOpen(true)}
          title="Run responsive, contrast, media, and SEO quality checks"
          data-testid="open-quality-audit-btn"
        >
          <Activity size={13} aria-hidden="true" />
          <span>Quality Check</span>
        </button>

        <button
          type="button"
          className="wb-btn wb-btn-icon"
          onClick={() => setFullscreenPreview(true)}
          title="Fullscreen draft preview"
          aria-label="Fullscreen preview"
          data-testid="fullscreen-preview-btn"
        >
          <Expand size={14} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="wb-btn wb-btn-icon"
          onClick={() => setEditorTheme(editorTheme === "light" ? "dark" : "light")}
          title={`Switch editor UI to ${editorTheme === "light" ? "dark" : "light"} mode`}
          aria-label="Toggle editor light/dark theme"
        >
          {editorTheme === "light" ? (
            <Moon size={14} aria-hidden="true" />
          ) : (
            <Sun size={14} aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          className="wb-btn wb-btn-icon"
          onClick={() => setShortcutsOpen(true)}
          title="Keyboard shortcuts"
          aria-label="Keyboard shortcuts"
        >
          <Keyboard size={14} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="wb-btn wb-btn-primary"
          disabled={!isDirty || saveStatus === "SAVING"}
          onClick={onSaveDraft}
          data-testid="save-draft-button"
        >
          <Save size={13} aria-hidden="true" />
          <span>{saveStatus === "SAVING" ? "Saving…" : "Save Draft"}</span>
        </button>

        {releaseStatusBadge ? (
          <span
            className="rounded border px-2 py-0.5 text-[11px] font-medium"
            title="Current release workflow state"
          >
            {isDirty ? "Unsaved changes" : releaseStatusBadge}
          </span>
        ) : null}

        {onValidateRelease ? (
          <button
            type="button"
            className="wb-btn"
            disabled={isDirty || saveStatus === "SAVING" || saveStatus === "CONFLICT"}
            onClick={onValidateRelease}
            title={isDirty ? "Save draft changes before validating release" : "Run pre-publish validation"}
            data-testid="toolbar-validate-btn"
          >
            <ShieldCheck size={13} aria-hidden="true" />
            <span>Validate</span>
          </button>
        ) : null}

        {onSubmitForApproval ? (
          <button
            type="button"
            className="wb-btn"
            disabled={isDirty || saveStatus === "SAVING" || saveStatus === "CONFLICT"}
            onClick={onSubmitForApproval}
            title={
              isDirty || saveStatus === "CONFLICT"
                ? "Save all changes and resolve conflicts before submitting for publication review"
                : "Create candidate release & submit for publication approval"
            }
            data-testid="toolbar-submit-approval-btn"
          >
            <Rocket size={13} aria-hidden="true" />
            <span>Submit Review</span>
          </button>
        ) : null}

        {versionsHref ? (
          <a href={versionsHref} className="wb-btn" title="Release version history">
            <History size={13} aria-hidden="true" />
            <span>Versions</span>
          </a>
        ) : null}

        {publishingHref ? (
          <a href={publishingHref} className="wb-btn" title="Open publishing center">
            <Rocket size={13} aria-hidden="true" />
            <span>Publishing</span>
          </a>
        ) : null}

        <button
          type="button"
          className={`wb-btn wb-btn-icon ${!rightCollapsed ? "wb-btn-active" : ""}`}
          onClick={toggleRightPanel}
          title="Toggle properties inspector"
          aria-label="Toggle properties inspector"
        >
          <PanelRight size={14} aria-hidden="true" />
        </button>
      </div>
      <QualityCheckModal open={qualityOpen} onClose={() => setQualityOpen(false)} />
    </header>
  );
}
