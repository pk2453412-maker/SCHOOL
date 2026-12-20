# Phase 1 — Functional Test Report

- **Vitest (`apps/web/src/features/self-service/`)**: 18/18 files, 42/42 tests PASS (including `ParentPortalV2.test.ts` 5/5 and `StudentPortalV2.test.ts` 6/6)
- **ESLint**: 0 errors (2 intentional `@next/next/no-location-assign-relative-destination` warnings for logout full-reload in `ParentHeader.tsx` and `ParentSettingsView.tsx`)
- **TypeScript (`tsc --noEmit` filtered to Parent Portal, Student Portal, and shared routing files)**: 0 errors
- **Playwright Rendered Screenshots**: BLOCKED — pre-existing port-3000 webpack dev server (PID 9780, `.next-dev-clean`) was consuming 4.35 GB RAM / 1,605 s CPU while compiling `/dev/parent-portal` and timed out over HTTP (>60 s). Script is ready at `verify-parent-portal.mjs` and preview harness is ready at `/dev/parent-portal`.
- **Live PostgreSQL E2E**: BLOCKED — dev DB (`55432`) contains 0 schools and QA Compose DB (`55433`) is offline.
