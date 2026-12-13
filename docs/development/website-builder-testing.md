# Testing Guide: Visual Website Builder (Phase 12)

Automated coverage in `packages/website-builder/tests/` validates store mutations, bounded history, drag-and-drop workflows, inspector fields, autosave, optimistic concurrency, responsiveness, entitlements, and security guards.

## Running Package Unit & UI Tests

```bash
cd packages/website-builder
npx tsc --noEmit
npx vitest run
```

## Covered Phase 12 Suites

- `tests/editor-store-history.test.ts`: Section insert/reorder/duplicate/lock/remove, 60-step bounded undo/redo, redo truncation, transient UI state isolation, `EDITOR_LIMITS` bounds, per-breakpoint responsive style overrides, entitlement gating, and `parseVerifiedPreviewBridgeMessage` origin/nonce guards.
- `tests/editor-drag-drop-and-limits.test.tsx`: `WebsiteBuilderShell` component search, insertion onto live `WebsiteRenderer`, Move Up/Down & Duplicate/Remove controls, inline text XSS stripping, Desktop (`1440px`) / Tablet (`768px`) / Mobile (`390px`) switching, multi-school template isolation, debounced `useAutosave`, and `409 VERSION_CONFLICT` recovery dialog.
- `tests/editor-ui-inspector-and-security.test.tsx`: Schema-driven `PropertiesInspector` tabs, `RepeaterField` mutations without Zod violations, `ColorPicker` hex validation + WCAG AA contrast calculation, unsafe `javascript:` link blocking across inspector and `NavigationEditor`, `SavedSectionManager` tenant isolation, `TemplatePicker` explicit checkpoint confirmation, `MediaPickerPanel` storage quota enforcement, and `useEditorShortcuts` typing protection.
- `packages/database/src/website-isolation.test.ts`: Live PostgreSQL RLS assertions across `saved_website_sections`, `website_editor_checkpoints`, and `website_editor_preferences` (executes against provisioned PostgreSQL when `TENANT_TEST_DATABASE_URL` is configured).
