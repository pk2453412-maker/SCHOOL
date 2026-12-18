# Phase 4 implementation inventory

**Inspected:** 18 December 2026. This inventory records the verified starting point before Phase 4 application changes.

## Repository and prior QA work

- The repository is a pnpm/Turborepo monorepo. Phase 3 changes from the previous task are present in the working tree and remain uncommitted; they must be preserved.
- The requested Phase 1 and Phase 2 final reports are absent. Phase 3 documentation is under `docs/qa/phase-3/` and records the acceptance state as blocked.
- Phase 3 provides a visual scenario/result schema, route discovery, a role/feature registry, DOM layout inspection, PNG comparison, manual baseline candidate/approval tools, and a static fictional student document generator.
- The generated inventory reports 580 app page routes, 146 feature links, 434 unlinked routes, 152 ERP modules, 6 platform roles, 26 school roles, 20 website templates, 113 website section variants, 10 headers, and 10 footers. Its 48,708 visual combinations are marked blocked.
- The visual infrastructure suite has 10 checks. The document artifact suite writes fictional artifacts under ignored `artifacts/qa/runs/` and checks PDF signatures, page counts, physical dimensions, and PNG decoding. Existing sample artifacts are files, not normalized database run records.
- Existing root commands include `qa:visual:check`, `qa:visual:registry`, `qa:documents`, `qa:templates`, `qa:sections`, `qa:accessibility:source`, baseline candidate commands, and `qa:isolation:verify`.

## Web application, routes, and authorization

- Super Admin pages live in `apps/web/src/app/(platform)/admin/`; the route group renders at `/admin`.
- `apps/web/src/app/(platform)/layout.tsx` resolves the actor through `getVerifiedPlatformActor()` and filters `platformNavigation` using effective permissions. Navigation definitions are in `apps/web/src/features/platform/platform-navigation.ts`.
- Existing platform APIs use App Router route handlers and the same verified actor helper. Platform authorization helpers live in `packages/permissions/src/server/platform-authorization.service.ts` and are exported through `@arclivo/permissions/server`.
- There is no QA Control Center navigation group, QA page, QA API, or QA-specific permission in the inspected tree.
- Default role and permission catalogs are `packages/permissions/src/registry/role-registry.ts` and `permission-registry.ts`. `SUPER_ADMIN` is an implemented platform role. `seed-authorization.ts` creates missing role templates but skips existing role rows, so changing grants on an existing role needs an explicit, reviewed data migration or a different server-side authorization design.
- External sales/client acquisition software is outside this repository and out of scope. The existing internal `/admin/sales` pages are not a target for modification.

## Data, queues, and artifacts

- PostgreSQL persistence uses Prisma in `packages/database/prisma/schema.prisma`. `AuditLog` exists, but no QA run, result, event, artifact, bug, coverage, or release-report models exist.
- Migrations are ordered under `packages/database/prisma/migrations/`; the latest inspected migration is `20270422000100_student_document_studio`.
- `apps/worker/src/index.ts` starts several BullMQ queues on shared `REDIS_URL`. The web app also has BullMQ/ioredis dependencies. Reusing that default connection for test jobs would not satisfy QA isolation.
- A dedicated QA queue and independently started worker need explicit QA Redis and application configuration. They must fail closed and revalidate the isolation attestation before accepting work.
- Phase 3 artifacts are addressed by safe, generated identifiers in the baseline CLI, but there is not yet a controlled authenticated artifact API or retention policy.

## Test runner and current verification

- The root Vitest config includes existing package suites and selected web tests. Dedicated Phase 3 configs are `vitest.visual.config.ts` and `vitest.documents.config.ts`.
- No Playwright configuration, Playwright browser adapter, or application E2E execution was found. Phase 3's `VisualBrowserPage` is an adapter interface; the repo does not contain a concrete browser launcher for it.
- The Phase 3 isolation verifier (`packages/database/scripts/verify-qa-isolation.mjs`) requires `ARCLIVO_QA_ENABLED=true`, an explicit loopback QA database and restricted role, a loopback QA application URL, exact `storage/qa`, and a loopback Redis logical DB from 1–15. It probes PostgreSQL read-only and Redis read-only, then emits `artifacts/qa/environment-isolation.json`.
- No passing isolation attestation or dedicated QA app/database/Redis/storage configuration is available in this checkout. Stateful application tests and browser execution therefore remain blocked. No production credential file was inspected.
- The Phase 3 final report records 10 visual infrastructure checks, 24 PDFs/33 PNGs generated from fictional student fixtures, and zero application routes/screenshots executed. It also records full workspace lint failure and full web typecheck heap exhaustion; see `docs/qa/phase-3/FINAL_QA_PHASE_3_REPORT.md`.

## Implementation implications

1. Add a dedicated Super Admin authorization capability without broadening access for other platform roles.
2. Persist run and result history with additive, forward-only Prisma models and migrations; dashboard actions must not run migrations.
3. Expose only fixed registry IDs and map them to reviewed local QA profiles. Never accept shell text, file paths, or external target URLs from the UI.
4. Keep execution queue/worker configuration separate from shared application queues. Validate isolation both at enqueue and again in the worker before invoking a fixed profile.
5. Represent absent runs and unconfigured infrastructure as empty/blocked states, never as passing metrics. Preserve Phase 3 artifacts and manual baseline approvals.
6. Implement complete vertical slices with explicit scope labels where browser, artifact, accessibility, migration, or worker infrastructure cannot be verified in this environment.
