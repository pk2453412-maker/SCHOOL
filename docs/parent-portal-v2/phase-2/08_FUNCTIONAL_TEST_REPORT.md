# Phase 2 — Functional Test Report

- **Total Executed**: 26 Vitest test files (72 tests) across `apps/web/src/features/self-service/`, `packages/portal-core/`, `packages/attendance/`, `packages/examinations/`, and `packages/lms/`
- **Passed**: 26/26 files, **72/72 tests**
- **Failed**: 0
- **Skipped**: 0
- **Blocked**:
  - Live PostgreSQL connected E2E tests (QA Compose DB `127.0.0.1:55433` offline; dev DB `127.0.0.1:55432` contains `0` schools)
  - Playwright visual screenshot run against `http://localhost:3000/dev/parent-portal` (pre-existing port-3000 webpack dev PID 9780 thrashing at 4.35 GB RAM / 1,605 s CPU)
- **ESLint**: 0 errors (2 intentional logout warnings in `ParentHeader.tsx` & `ParentSettingsView.tsx`; `ParentTimetableView.tsx` fixed to 0 warnings)
- **TypeScript (`tsc --noEmit`, filtered to Parent Portal, Student Portal & touched shared files)**: 0 errors
- **Full Build (`next build`)**: Not executed while PID 9780 holds 4.35 GB RAM on `.next-dev-clean`
