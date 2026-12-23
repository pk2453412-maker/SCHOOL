# Phase 13 API & Database Audit

## New Prisma Models & PostgreSQL RLS Migration
- Migration: `packages/database/prisma/migrations/20270504000100_exam_controller_workspace/migration.sql`
- Tables:
  - `examination_controller_records` (tenant `school_id` RLS + `FORCE ROW LEVEL SECURITY`, composite FK `[id, school_id]`, unique `[school_id, idempotency_key]`, `confidential` flag, `version` optimistic lock)
  - `examination_controller_events` (immutable event log referencing `[record_id, school_id]` via `RESTRICT` FK)
- Verified in isolated PostgreSQL (`PGlite`) via `scripts/qa/exam-phase13-migration.mjs` against `arclivo_app` role and cross-tenant isolation.

## Backend APIs & Offline Sync
- `GET/POST/PATCH /api/v1/school/examinations/controller` (`apps/web/src/app/api/v1/school/examinations/controller/route.ts`) backed by `apps/web/src/server/examinations/controller-workspace.service.ts`
- `GET /api/v1/school/examinations/creation-options` (`apps/web/src/app/api/v1/school/examinations/creation-options/route.ts`)
- Offline batch sync handlers added to `apps/web/src/server/mobile/mobile-core.service.ts`: `EXAM_ATTENDANCE_DRAFT`, `EXAM_MARKS_DRAFT`, `EXAM_CONTROLLER_DRAFT`
- QR Admit Card verifier (`ADMIT:` / `ADMIT_CARD`) added to `verifyMobileScannedCode` in `mobile-core.service.ts`
- Typed endpoints added to `MOBILE_ENDPOINTS` in `packages/api-client/src/index.ts`.
