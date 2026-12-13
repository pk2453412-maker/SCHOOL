"use client";

import { useEffect } from "react";
import { useWebsiteEditorStoreApi } from "../store/editor-context";

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") {
    return true;
  }
  return target.isContentEditable || target.closest("[contenteditable='true']") !== null;
}

export function useEditorShortcuts(options: {
  onSaveDraft: () => void;
  onFocusComponentSearch?: () => void;
  enabled?: boolean;
}) {
  const { onSaveDraft, onFocusComponentSearch, enabled = true } = options;
  const store = useWebsiteEditorStoreApi();

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const state = store.getState();
      const modKey = event.metaKey || event.ctrlKey;
      const typing = isTypingTarget(event.target) || state.inlineEditing !== null;

      if (modKey && event.key.toLowerCase() === "s") {
        event.preventDefault();
        onSaveDraft();
        return;
      }

      if (modKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        state.setActiveLeftTab("components");
        onFocusComponentSearch?.();
        return;
      }

      if (event.key === "Escape") {
        if (state.isShortcutsOpen) {
          state.setShortcutsOpen(false);
          return;
        }
        if (state.isFullscreenPreview) {
          state.setFullscreenPreview(false);
          return;
        }
        if (state.inlineEditing) {
          state.setInlineEditing(null);
          return;
        }
        if (state.selectedSectionId) {
          state.selectSection(null);
        }
        return;
      }

      // Never hijack Undo/Redo/Duplicate/Delete while user is typing in inputs
      if (typing) return;

      if (modKey && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          state.redo();
        } else {
          state.undo();
        }
        return;
      }

      if (modKey && event.key.toLowerCase() === "y") {
        event.preventDefault();
        state.redo();
        return;
      }

      if (modKey && event.key.toLowerCase() === "d" && state.selectedSectionId) {
        event.preventDefault();
        state.duplicateSection(state.selectedSectionId);
        return;
      }

      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        state.selectedSectionId
      ) {
        event.preventDefault();
        state.removeSection(state.selectedSectionId);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enabled, onFocusComponentSearch, onSaveDraft, store]);
}
