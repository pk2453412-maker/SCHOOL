# Phase 20 — Test Execution Results

All automated checks below were run on the final Phase 20 repository state:

| Check / Suite | Command | Environment / Scope | Pass / Fail Counts | Status |
| :--- | :--- | :--- | :--- | :--- |
| Phase 20 Backend & Web Lab Suites | `pnpm exec vitest run tests/qa/phase20-lab-assistant-backend.test.ts tests/qa/phase20-lab-assistant-web.test.tsx` | Node & jsdom (`assets.service.ts`, `conflicts.ts`, `ClassroomManager`) | **2 files passed, 3 tests passed** (`2 + 1`) | **PASS** |
| Mobile TypeScript Check | `pnpm --filter @arclivo/mobile typecheck` | Full `@arclivo/mobile` (`tsc --noEmit`) | Exit `0` (0 errors) | **PASS** |
| Mobile Departments Regression | `pnpm --filter @arclivo/mobile exec vitest run tests/mobile-phase6-departments.test.ts` | Node (`@arclivo/mobile`) | **1 file passed, 3 tests passed** | **PASS** |
| Web Lab/Assets/Timetable TypeScript Filter | `pnpm --filter @arclivo/web exec tsc --noEmit` (filtered `assets\.service\|academics-timetable\|AcademicFacultyAndFacilities\|phase20`) | All modified Phase 20 Web/Backend files | Exit `0`, 0 errors (`WEB_TSC_DONE`) | **PASS** |
| Security & RBAC Gate Suite | `pnpm exec vitest run --config vitest.security.config.ts` | Auth, permissions policy evaluator, storage, security gates | **7 files passed, 40 tests passed** | **PASS** |
| Live PostgreSQL + Playwright Chrome/PWA + Android Emulator | Local DB, Chrome PWA, `adb` / Android emulator | Unavailable on QA host (no Docker Desktop engine / no `adb` device) | Not executed | **BLOCKED / NOT TESTED** |
