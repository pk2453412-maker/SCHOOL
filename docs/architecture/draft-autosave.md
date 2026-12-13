# Architecture: Draft Autosave & Recovery Protection

Draft synchronization is driven by `useAutosave` (`packages/website-builder/src/editor/autosave/useAutosave.ts`) backed by PostgreSQL transactional persistence (`saveWebsiteFullDraft` in `apps/web/src/server/website-builder.service.ts`).

## Synchronization Lifecycle

- **Debounced Persistence (`1400ms`)**: Edits increment `changeSequence` and mark `saveStatus = "UNSAVED"`. Once typing pauses cleanly, `useAutosave` invokes `PATCH /api/v1/website-builder/websites/:id/draft`.
- **Zero No-Op Traffic**: Clean states or unchanged `changeSequence` values emit zero redundant HTTP requests.
- **Explicit Status Surface**: `AutosaveIndicator` displays verified states: `SAVED` (with version and save timestamp), `UNSAVED`, `SAVING`, `OFFLINE`, `CONFLICT`, and `ERROR` with an interactive retry action.
- **Offline & Failure Safety**: Failed saves or `navigator.onLine === false` conditions leave local `isDirty` edits intact and never falsify a saved status. Uncommitted drafts bind a browser `beforeunload` warning.
- **Draft Isolation**: Autosave writes only draft configuration (`website_pages`, `website_themes`, `website_settings`, `website_navigation`, `website_revisions`) and never promotes draft edits to `publishedReleaseId`.
