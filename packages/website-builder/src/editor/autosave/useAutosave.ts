"use client";

import { useCallback, useEffect, useRef } from "react";
import { useWebsiteEditorStore, useWebsiteEditorStoreApi } from "../store/editor-context";
import type { DraftConflictPayload, WebsiteEditorDocument } from "../store/editor-types";

export interface DraftSaveResult {
  ok: boolean;
  draftVersion?: number;
  pageDraftVersion?: number;
  savedAt?: string;
  conflict?: DraftConflictPayload;
  error?: string;
  offline?: boolean;
}

export function useAutosave(options: {
  onSaveDraft: (
    doc: WebsiteEditorDocument,
    activePageId: string,
  ) => Promise<DraftSaveResult>;
  debounceMs?: number;
  enabled?: boolean;
}) {
  const { onSaveDraft, debounceMs = 1400, enabled = true } = options;
  const store = useWebsiteEditorStoreApi();
  const isDirty = useWebsiteEditorStore((s) => s.isDirty);
  const changeSequence = useWebsiteEditorStore((s) => s.changeSequence);
  const saveStatus = useWebsiteEditorStore((s) => s.saveStatus);
  const lastDispatchedSequenceRef = useRef<number>(0);
  const inFlightRef = useRef<boolean>(false);

  const flushSave = useCallback(async () => {
    const state = store.getState();
    if (!state.isDirty || inFlightRef.current || state.saveStatus === "CONFLICT") {
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      state.markSaveError("Offline — unsaved changes retained locally.", true);
      return;
    }

    const sequenceAtStart = state.changeSequence;
    inFlightRef.current = true;
    state.markSaving();

    try {
      const res = await onSaveDraft(state.document, state.activePageId);
      lastDispatchedSequenceRef.current = sequenceAtStart;

      if (res.conflict) {
        store.getState().markSaveConflict(res.conflict);
        return;
      }
      if (!res.ok) {
        store.getState().markSaveError(res.error ?? "Failed to save draft", res.offline);
        return;
      }

      const latestState = store.getState();
      // Only clear dirty flag if no newer edits happened during the network request
      if (latestState.changeSequence === sequenceAtStart) {
        latestState.markSaved({
          draftVersion: res.draftVersion ?? latestState.document.draftVersion + 1,
          pageDraftVersion:
            res.pageDraftVersion ??
            ((latestState.document.pages.find((p) => p.id === latestState.activePageId)
              ?.draftVersion ?? 1) + 1),
          savedAt: res.savedAt ?? new Date().toISOString(),
        });
      } else {
        // Trigger follow-up sync for edits made while saving
        store.setState({
          saveStatus: "UNSAVED",
          document: {
            ...latestState.document,
            draftVersion: res.draftVersion ?? latestState.document.draftVersion + 1,
            pages: latestState.document.pages.map((p) =>
              p.id === latestState.activePageId
                ? { ...p, draftVersion: res.pageDraftVersion ?? p.draftVersion + 1 }
                : p,
            ),
          },
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error while saving draft.";
      store.getState().markSaveError(msg, typeof navigator !== "undefined" && !navigator.onLine);
    } finally {
      inFlightRef.current = false;
    }
  }, [onSaveDraft, store]);

  useEffect(() => {
    if (!enabled || !isDirty || saveStatus === "CONFLICT") {
      return;
    }
    if (changeSequence === lastDispatchedSequenceRef.current && saveStatus === "SAVED") {
      return;
    }
    const timer = setTimeout(() => {
      void flushSave();
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [changeSequence, debounceMs, enabled, flushSave, isDirty, saveStatus]);

  // Browser close / navigation guard when uncommitted edits exist
  useEffect(() => {
    if (!enabled || !isDirty || typeof window === "undefined") return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [enabled, isDirty]);

  return { flushSave };
}
