"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import { useWebsiteEditorStore } from "../store/editor-context";

export function DraftConflictDialog({
  onReloadLatest,
  onForceSaveWithLatestVersion,
}: {
  onReloadLatest: () => Promise<void>;
  onForceSaveWithLatestVersion: (
    serverDraftVersion: number,
    serverPageDraftVersion: number,
  ) => Promise<void>;
}) {
  const conflict = useWebsiteEditorStore((s) => s.conflict);
  const currentVersion = useWebsiteEditorStore((s) => s.document.draftVersion);

  if (!conflict) return null;

  return (
    <div
      className="wb-modal-backdrop"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="wb-conflict-title"
      data-testid="draft-conflict-dialog"
    >
      <div className="wb-modal" style={{ display: "grid", gap: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--wb-danger)" }}>
          <AlertTriangle size={20} aria-hidden="true" />
          <h2 id="wb-conflict-title" style={{ margin: 0, fontSize: 16 }}>
            Concurrent Draft Version Conflict
          </h2>
        </div>

        <p style={{ margin: 0, color: "var(--wb-muted)", fontSize: 13 }}>
          {conflict.message ||
            "Another designer saved changes to this school website while your editor was open. To avoid silently overwriting their edits, choose how to proceed:"}
        </p>

        <div className="wb-card" style={{ display: "grid", gap: 4, fontSize: 12 }}>
          <div>Your local draft base version: v{currentVersion}</div>
          <div>Current server version: v{conflict.serverDraftVersion}</div>
          <div>Detected at: {new Date(conflict.detectedAt).toLocaleString()}</div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 8 }}>
          <button
            type="button"
            className="wb-btn"
            onClick={() => void onReloadLatest()}
            data-testid="conflict-reload-btn"
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>Reload Latest Server Draft</span>
          </button>
          <button
            type="button"
            className="wb-btn wb-btn-primary"
            onClick={() =>
              void onForceSaveWithLatestVersion(
                conflict.serverDraftVersion,
                conflict.serverPageDraftVersion,
              )
            }
            data-testid="conflict-overwrite-btn"
          >
            Keep My Edits &amp; Save as Next Version
          </button>
        </div>
      </div>
    </div>
  );
}
