"use client";

import { Redo2, Undo2 } from "lucide-react";
import { useWebsiteEditorStore } from "../store/editor-context";

export function UndoRedoControls() {
  const canUndo = useWebsiteEditorStore((s) => s.history.past.length > 0);
  const canRedo = useWebsiteEditorStore((s) => s.history.future.length > 0);
  const undo = useWebsiteEditorStore((s) => s.undo);
  const redo = useWebsiteEditorStore((s) => s.redo);

  return (
    <div className="wb-toolbar-group" role="group" aria-label="History actions">
      <button
        type="button"
        className="wb-btn wb-btn-icon"
        disabled={!canUndo}
        onClick={() => undo()}
        title="Undo (Ctrl/Cmd+Z)"
        aria-label="Undo"
        data-testid="undo-button"
      >
        <Undo2 size={14} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="wb-btn wb-btn-icon"
        disabled={!canRedo}
        onClick={() => redo()}
        title="Redo (Ctrl/Cmd+Shift+Z)"
        aria-label="Redo"
        data-testid="redo-button"
      >
        <Redo2 size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
