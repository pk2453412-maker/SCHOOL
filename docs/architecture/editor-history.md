# Architecture: Deterministic Editor Undo & Redo History

Undo and redo management is implemented in `packages/website-builder/src/editor/history/history-engine.ts` cleanly decoupled from server persistence.

## Core Design Guarantees

1. **Bounded Capacity**: Past and future stacks are strictly bounded to `EDITOR_LIMITS.MAX_UNDO_HISTORY` (`60`) snapshots per editing session, preventing unbounded memory growth on long editing sessions.
2. **Coalesced Continuous Edits**: Continuous updates sharing an identical `groupKey` within a `1200ms` window (such as rapid heading edits or color dragging) fold into a single history step rather than flooding the stack per keystroke.
3. **Incompatible Redo Truncation**: Performing any new mutation after `undo()` immediately clears the `future` redo branch to preserve linear document consistency.
4. **Pure Configuration Scope**: History entries snapshot immutable document state (`WebsiteEditorDocument`) and `activePageId` only; temporary UI state changes (selection, hover, zoom, panel width) and external operations (media uploads) never modify history stacks.
