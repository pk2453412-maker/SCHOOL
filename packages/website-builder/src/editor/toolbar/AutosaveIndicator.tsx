"use client";

import { AlertTriangle, CheckCircle2, Clock, CloudOff, Loader2 } from "lucide-react";
import { useWebsiteEditorStore } from "../store/editor-context";
import type { SaveStatus } from "../store/editor-types";

const STATUS_META: Record<SaveStatus, { label: string; color: string }> = {
  SAVED: { label: "Draft saved", color: "var(--wb-success)" },
  UNSAVED: { label: "Unsaved changes", color: "var(--wb-warn)" },
  SAVING: { label: "Saving draft…", color: "var(--wb-accent)" },
  OFFLINE: { label: "Offline (local edits held)", color: "var(--wb-warn)" },
  CONFLICT: { label: "Version conflict", color: "var(--wb-danger)" },
  ERROR: { label: "Save failed", color: "var(--wb-danger)" },
};

export function AutosaveIndicator({ onRetrySave }: { onRetrySave?: () => void }) {
  const saveStatus = useWebsiteEditorStore((s) => s.saveStatus);
  const saveError = useWebsiteEditorStore((s) => s.saveError);
  const lastSavedAt = useWebsiteEditorStore((s) => s.document.lastSavedAt);
  const draftVersion = useWebsiteEditorStore((s) => s.document.draftVersion);

  const meta = STATUS_META[saveStatus];
  const formattedTime = lastSavedAt
    ? new Date(lastSavedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <div
      className="wb-toolbar-group"
      role="status"
      aria-live="polite"
      data-testid="autosave-status"
      style={{ fontSize: "11.5px", color: "var(--wb-muted)" }}
      title={saveError ?? meta.label}
    >
      {saveStatus === "SAVING" ? (
        <Loader2 size={13} style={{ color: meta.color }} aria-hidden="true" />
      ) : saveStatus === "SAVED" ? (
        <CheckCircle2 size={13} style={{ color: meta.color }} aria-hidden="true" />
      ) : saveStatus === "OFFLINE" ? (
        <CloudOff size={13} style={{ color: meta.color }} aria-hidden="true" />
      ) : saveStatus === "UNSAVED" ? (
        <Clock size={13} style={{ color: meta.color }} aria-hidden="true" />
      ) : (
        <AlertTriangle size={13} style={{ color: meta.color }} aria-hidden="true" />
      )}
      <span style={{ color: meta.color, fontWeight: 600 }}>{meta.label}</span>
      {formattedTime && saveStatus === "SAVED" ? (
        <span>· v{draftVersion} ({formattedTime})</span>
      ) : null}
      {(saveStatus === "ERROR" || saveStatus === "OFFLINE") && onRetrySave ? (
        <button
          type="button"
          className="wb-btn"
          style={{ height: 22, padding: "0 6px", fontSize: 11 }}
          onClick={onRetrySave}
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}
