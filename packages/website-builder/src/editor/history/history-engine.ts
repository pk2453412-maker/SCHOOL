import { EDITOR_LIMITS } from "../../policies/editor-limits";
import type { EditorHistoryEntry, EditorHistoryState } from "../store/editor-types";

const GROUP_WINDOW_MS = 1200;

export function createEmptyHistory(): EditorHistoryState {
  return {
    past: [],
    future: [],
  };
}

/**
 * Records a deterministic undo step before a document mutation is committed.
 * Bounded to `maxEntries` (default 60) and clears redo branch on incompatible new edits.
 * Continuous grouped edits (such as typing or slider dragging with matching groupKey)
 * within the coalescing window avoid polluting the stack with per-keystroke snapshots.
 */
export function pushHistoryBeforeMutation(
  history: EditorHistoryState,
  snapshotBeforeMutation: EditorHistoryEntry,
  options: { maxEntries?: number; groupKey?: string } = {},
): EditorHistoryState {
  const maxEntries = options.maxEntries ?? EDITOR_LIMITS.MAX_UNDO_HISTORY;
  const lastPast = history.past[history.past.length - 1];

  if (
    options.groupKey &&
    lastPast &&
    lastPast.groupKey === options.groupKey &&
    snapshotBeforeMutation.timestamp - lastPast.timestamp <= GROUP_WINDOW_MS
  ) {
    // Keep the earliest state from the continuous edit burst and wipe future redo steps
    return {
      past: history.past,
      future: [],
    };
  }

  const nextPast = [...history.past, { ...snapshotBeforeMutation, groupKey: options.groupKey }];
  const trimmedPast =
    nextPast.length > maxEntries ? nextPast.slice(nextPast.length - maxEntries) : nextPast;

  return {
    past: trimmedPast,
    future: [],
  };
}

export function performUndo(
  history: EditorHistoryState,
  currentSnapshot: EditorHistoryEntry,
): {
  history: EditorHistoryState;
  restored: EditorHistoryEntry | null;
} {
  if (history.past.length === 0) {
    return { history, restored: null };
  }
  const previous = history.past[history.past.length - 1]!;
  return {
    history: {
      past: history.past.slice(0, -1),
      future: [currentSnapshot, ...history.future].slice(0, EDITOR_LIMITS.MAX_UNDO_HISTORY),
    },
    restored: previous,
  };
}

export function performRedo(
  history: EditorHistoryState,
  currentSnapshot: EditorHistoryEntry,
): {
  history: EditorHistoryState;
  restored: EditorHistoryEntry | null;
} {
  if (history.future.length === 0) {
    return { history, restored: null };
  }
  const [next, ...remainingFuture] = history.future;
  return {
    history: {
      past: [...history.past, currentSnapshot].slice(-EDITOR_LIMITS.MAX_UNDO_HISTORY),
      future: remainingFuture,
    },
    restored: next!,
  };
}
