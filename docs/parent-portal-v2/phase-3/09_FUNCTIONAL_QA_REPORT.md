# Phase 3 — Functional QA Report

| Suite | Command | Files | Tests | Result |
|---|---|---|---|---|
| Web Self-Service & Core ERP Domains | `pnpm vitest run apps/web/src/features/self-service/ packages/portal-core/ packages/attendance/ packages/examinations/ packages/lms/ packages/library/` | 27 | 78 | **PASS** |
| Mobile App (`@arclivo/mobile`) | `pnpm --filter @arclivo/mobile test` | 22 | 95 | **PASS** |
| Document Artifacts | `pnpm vitest run --config vitest.documents.config.ts` | 1 | 1 | **PASS** |
| Document Studio Security | `pnpm vitest run --config vitest.security.config.ts tests/security/student-document-studio-security.test.ts` | 1 | 8 | **PASS** |
| **Total** | | **51** | **182** | **100% PASS** |

- **ESLint** (all Parent Portal Phase 1–3 & touched shared files): **0 errors** (2 intentional logout `window.location.assign("/login")` warnings in `ParentHeader.tsx` & `ParentSettingsView.tsx`).
- **Live PostgreSQL E2E**: **BLOCKED** (`55433` offline; `55432` has `0` schools).
- **Playwright Rendered Screenshots**: **BLOCKED** (pre-existing port-3000 webpack dev PID `9780` at 4.35 GB RAM).
