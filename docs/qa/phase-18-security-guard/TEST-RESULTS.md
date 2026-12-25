# Phase 18 — Test Execution Results

All checks below ran after the final edit on the workspace:

| Check / Suite | Command | Environment / Scope | Pass / Fail Counts | Status |
| :--- | :--- | :--- | :--- | :--- |
| Mobile TypeScript Check | `pnpm --filter @arclivo/mobile typecheck` | Full `@arclivo/mobile` (`tsc --noEmit`) | Exit `0` (0 errors) | **PASS** |
| Web TypeScript Check (filtered) | `pnpm --filter @arclivo/web exec tsc --noEmit` (filtered `front-office\|FrontOffice\|mobile-core\|hostel\|phase18`) | All modified Phase 18 Web/Backend files | 0 errors reported (`WEB_TSC_DONE`) | **PASS** |
| Phase 18 Backend + Web + Hostel Backend Suite | `pnpm exec vitest run tests/qa/phase18-security-guard-backend.test.ts tests/qa/phase18-security-guard-web.test.tsx tests/qa/phase12-hostel-backend.test.ts` | Node & jsdom (`front-office.service.ts`, `mobile-core.service.ts`, `FrontOfficePortal.tsx`, `hostel.service.ts`) | **3 files passed, 21 tests passed** (`3 + 1 + 17`) | **PASS** |
| Phase 18 & Phase 09 Mobile Receptionist/Guard Tests | `pnpm --filter @arclivo/mobile exec vitest run tests/phase18-security-guard-mobile.test.tsx tests/phase09-receptionist.test.tsx` | React Native Web + jsdom | **2 files passed, 11 tests passed** (`2 + 9`) | **PASS** |
| Full Mobile Workspace Suite | `pnpm --filter @arclivo/mobile test` | Full `apps/mobile` suite (post `phase17-cashier-mobile.test.tsx` sync fix) | **57 files passed, 516 tests passed** | **PASS** |
| Security & RBAC Gate Suite | `pnpm exec vitest run --config vitest.security.config.ts` | Auth, RBAC policy evaluator, storage, portal/document security gates | **7 files passed, 40 tests passed** | **PASS** |
| Live PostgreSQL + Chrome/PWA E2E + Android Emulator | Real local PostgreSQL, Chromium PWA, `adb` / Android emulator | Unavailable on QA host (no Docker Desktop Linux engine / no `adb` emulator) | Not executed | **BLOCKED / NOT TESTED** |
