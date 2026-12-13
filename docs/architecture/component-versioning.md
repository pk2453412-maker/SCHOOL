# Component Versioning & Lifecycle Architecture

## Versioned Registry Keys

Every website component carries an integer `version` alongside its stable registry `key` (`hero.split-image`, `header.classic`, `footer.classic`, etc., canonically displayed as `<key>@<version>`).

- `WebsitePage` sections persist `{ component, componentId, version, config, style }`.
- Public `WebsiteRelease` snapshots store immutable page section payloads alongside their exact component key and version.

## Backward Compatibility & Migration Pipeline

When evolving an existing component configuration schema:

1. Preserve support for previously published versions or register explicit migration adapters in `packages/website-builder/src/migrations/component-migrations.ts` (`migrateSectionEnvelope`).
2. Legacy Phase 11/12 keys (`hero` -> `hero.full-width`, `footer` -> `footer.classic`, etc.) normalize transparently without modifying stored immutable `WebsiteRelease` records.
3. Validate migrated envelopes with `validatePageSections` against the target component's strict `.strict()` Zod schema before persisting draft mutations.

## Availability Lifecycle (`WebsiteComponentLifecycleStatus`)

Components support four governed lifecycle states persisted in `website_component_metadata`:

- `DRAFT` — Under internal platform development; hidden from normal school builder palettes.
- `ACTIVE` — Available in editor sidebar search, category browsing, and component insertion APIs (subject to commercial entitlement).
- `DEPRECATED` — Existing published releases and drafts continue rendering cleanly without error, while platform admins can discourage new insertions.
- `ARCHIVED` — Retired from new selection while preserving immutable historical release compatibility policies.

Platform administrators manage status, tier (`standard` / `premium`), and ordering at `/admin/websites/components` via `PATCH /api/v1/website-builder/components/[key]` (audited in `PlatformAuditLog`).
