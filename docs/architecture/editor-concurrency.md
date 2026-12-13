# Architecture: Optimistic Concurrency Control & Checkpoints

Concurrent website editing across multiple designers or tabs is protected via version-based optimistic locking on both website-wide and page-level drafts.

## Version Matching Strategy

- `Website.draftVersion` increments atomically on every accepted website-level or page-level mutation.
- `WebsitePage.draftVersion` increments atomically alongside conditional `updateMany` verification (`where: { id, schoolId, draftVersion: expectedDraftVersion }`).
- If another user saves a newer draft version first, `saveWebsiteFullDraft` aborts safely without silent overwrite and returns `HTTP 409 VERSION_CONFLICT` with the authoritative fresh server state (`serverDraftVersion`, `serverPageDraftVersion`, `serverDocument`).
- `DraftConflictDialog` surfaces two safe recovery choices: reload the latest server draft or rebase local changes explicitly onto the current server version.

## Recoverable Draft Checkpoints

Major destructive or template-wide operations automatically insert a full snapshot row into `website_editor_checkpoints` (e.g., before applying a template via `applyBuilderTemplate`) alongside manual checkpoints from the toolbar (`POST /api/v1/website-builder/websites/:id/checkpoints`), capped per website (`EDITOR_LIMITS.MAX_CHECKPOINTS_PER_WEBSITE = 30`).
