# Website Rendering Tests & Verification

## Automated Test Suites

### `@arclivo/website-builder` (`packages/website-builder/tests/`)
Run with `npm.cmd --prefix packages\website-builder test`:
- `src/schema.test.ts` (4 tests): Legacy schema validation, unsafe markup rejection, navigation XSS guard, registry baseline counts.
- `tests/schemas-and-security.test.ts` (6 tests): Theme normalization, WCAG AA luminance/contrast audits, XSS & dangerous href rejection, slug normalization & reserved-path protection, safe AST rich-text sanitizer, deterministic component config migrations, unregistered component rejection.
- `tests/registry-and-templates.test.tsx` (4 tests): Verifies all 25 section components validate cleanly against Zod schemas, verifies coverage of all 15 Phase 12 editor field types across registries, verifies 4 headers, 4 footers, 7 layouts, 21 page types, all 4 complete 7-page templates (`validatePageSections`), and all 4 fictional demo school snapshots.
- `tests/renderer-and-a11y.test.tsx` (8 tests): Verifies single-engine rendering across 4 independent demo school designs on identical `/about` routes, renders all 25 section components, tests disabled section omission and safe unknown-component handling in published vs preview mode, exercises all 4 headers (dropdowns, Escape, mobile drawer), all 4 footers, `HeroSlider` keyboard navigation, FAQ accordion toggles, gallery lightbox keyboard close, all 7 layouts, and unpublished internal nav filtering.
- `tests/multi-tenant-and-cache.test.ts` (4 tests): Verifies cross-school & unapproved media rejection (`resolveWebsiteMediaAsset`), snapshot asset collection, canonical SEO metadata in published mode vs `noindex, nofollow, noarchive` in preview mode, and preview token format guards.

### `@arclivo/cache` (`packages/cache/src/index.test.ts` — 4 tests)
- Verifies tenant isolation and path-traversal rejection in `websiteCacheKey()`, `domainCacheKey()`, `tenantCacheKey()`, and Redis-failure graceful fallback.

### `@arclivo/storage` (`packages/storage/src/index.test.ts` — 5 tests)
- Verifies safe school storage path containment, filename sanitization, upload size enforcement, and randomized school keys.

### `@arclivo/database` PostgreSQL RLS Integration (`packages/database/src/website-isolation.test.ts`)
- Guarded by `TENANT_TEST_DATABASE_URL`: tests cross-tenant isolation on `websites`, `website_pages`, `website_releases`, `website_preview_tokens`, composite FK rejection on `website_media_references`, and `app.public_website_resolution` draft exclusion under the restricted PostgreSQL runtime role.
- **Status in current environment**: Skipped unless live PostgreSQL (`TENANT_TEST_DATABASE_URL`, `DATABASE_MIGRATION_URL`) and restricted database roles are configured.
