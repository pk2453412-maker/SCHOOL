# Architecture: Editor State Management

Editor state lives in `packages/website-builder/src/editor/store/editor-store.ts` using per-instance Zustand stores (`createStore`) scoped via `WebsiteEditorStoreContext`. No global mutable website configuration singletons exist, preventing cross-tenant or cross-session leakage.

## Authoritative Document vs Transient UI Separation

The store separates state into two distinct bands:

1. **Authoritative Persisted Draft State**:
   - `document: WebsiteEditorDocument` (website ID, draftVersion, template, theme tokens, header/footer variants and configs, navigation arrays, active and sibling `pages`, resolved approved `media`, public `schoolInfo`).
   - `activePageId`, `isDirty`, `changeSequence`, `saveStatus` (`SAVED | UNSAVED | SAVING | OFFLINE | CONFLICT | ERROR`), and `conflict: DraftConflictPayload | null`.
2. **Transient Interface State (never triggers DB writes or `isDirty`)**:
   - `selectedSectionId`, `hoveredSectionId`, `activeDevice`, `zoom`, `activeLeftTab`, `activeInspectorTab`, `leftCollapsed`, `rightCollapsed`, `leftPanelWidth`, `rightPanelWidth`, `editorTheme` (`light | dark`), `componentSearchQuery`, `recentComponentKeys`, `favoriteComponentKeys`, `recentColors`, `inlineEditing`, `dragState`, `isFullscreenPreview`, `isShortcutsOpen`.

Harmless editor layout preferences (collapsed panels, panel widths, editor UI theme) synchronize independently to the `website_editor_preferences` PostgreSQL table via `PATCH /api/v1/website-builder/preferences`.
