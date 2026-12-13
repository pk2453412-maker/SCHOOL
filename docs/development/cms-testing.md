# Phase 14 CMS & Application Intake Testing Guide

## Automated Verification Suites
1. **Website Builder + 26 Page Types + Dynamic CMS Binding Integration**:
   - File: `packages/website-builder/tests/phase14-cms-integration.test.tsx`
   - Covers: All 26 canonical public page types + path aliases, allowlisted `dataSource` validation (`notices`, `events`, etc.), rejection of unauthorized collections (`INVALID_CMS_DATASOURCE`), and end-to-end `WebsiteRenderer` injection via `cmsCollections`.
2. **CMS Lifecycle, Policies, Rich Text XSS, Public Forms & UI Components**:
   - File: `packages/cms/tests/phase14-cms-and-intake.test.tsx`
   - Covers: 5-state approval lifecycle, separation of duties blocking self-approval, nested routes (`/notices/[slug]`, `/events/[slug]`, `/gallery/[albumSlug]`, `/careers/[jobSlug]`), localized `en`/`hi` fallback, `<script>`/`onerror`/`javascript:` sanitization, sensitive identity field blocking, honeypot/rate-limit/idempotency/token hashing, YouTube/Vimeo embed allowlisting, CSV formula defense, non-enrollment Phase 17 handoff contract (`enrollmentConverted: false`), worker job handlers (`arclivo-cms` queue without fabricated SMTP), and React DOM rendering/wizard navigation.
3. **Storage Magic-Byte & Private Bucket Tests**:
   - File: `packages/storage/src/index.test.ts`
4. **RBAC Role & Creator/Approver Matrix Tests**:
   - File: `packages/permissions/src/engine/policy-evaluator.test.ts`
5. **PostgreSQL RLS Migration Check (Requires Live Database)**:
   - File: `packages/database/src/cms-isolation.test.ts` (automatically skips safely unless `RUN_DB_TESTS=1` and `TENANT_TEST_DATABASE_URL` are supplied).
