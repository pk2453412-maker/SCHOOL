# Website Publication, Versioning & Rollback Testing Guide

## Automated Coverage
- **Unit, Security, SEO, Multi-School Demo & DOM UI**: `packages/website-builder/tests/phase15-publishing-and-seo.test.tsx` (verifies release lifecycle transitions, approval hash invalidation after draft modification, separation of duties, suspended school & unapproved CMS blocking, media consent revocation blocking on both publish AND rollback, 3-school end-to-end validation -> SEO -> sitemap -> release diff -> rollback, `PublicationDashboard` confirmation gating, and `EditorToolbar` dirty-state publication disablement).
- **Cache Isolation**: `packages/cache/src/index.test.ts` (verifies `websiteSeoResourceCacheKey` tenant isolation).
- **Permission Matrix**: `packages/permissions/src/engine/policy-evaluator.test.ts` (verifies 25 role templates including separated `WEBSITE_DESIGNER`, `WEBSITE_MANAGER`, `SCHOOL_ADMIN`, `PRINCIPAL`, and `SUPER_ADMIN` grants).
- **PostgreSQL RLS**: `packages/database/src/publishing-seo-isolation.test.ts` (executes against live PostgreSQL when `RUN_DB_TESTS=1` and `TENANT_TEST_DATABASE_URL` are provided).
