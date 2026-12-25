# Phase 25 — Automated & Manual Test Execution Results

**Executed Post-Final-Edit:** All checks below were executed after all production & test edits for Phase 25.

---

## 1. Automated Command Summary

| Check | Scope | Result | Exit Code |
| :--- | :--- | :--- | :--- |
| `pnpm --filter @arclivo/website-builder typecheck` | Full `@arclivo/website-builder` TypeScript check | **PASS** (`0` errors) | `0` |
| `pnpm --filter @arclivo/website-builder test` | Complete `@arclivo/website-builder` suite (schema, security, multi-tenant, CMS binding, renderer/a11y, SEO/publishing, responsive, drag-drop, portal v2) | **13 passed (13)** files / **64 passed (64)** tests | `0` |
| `pnpm exec vitest run tests/qa/phase25-website-backend.test.ts tests/qa/phase25-public-website-web.test.tsx apps/web/src/server/school/website-entitlements.test.ts apps/web/src/server/marketing/website-audit.service.test.ts` | Phase 25 Website RBAC/Media/Enquiry, Web Preview/Builder isolation, entitlements & audit tests | **4 passed (4)** files / **9 passed (9)** tests | `0` |
| `pnpm --filter @arclivo/mobile typecheck` | Full `@arclivo/mobile` TypeScript check | **PASS** (`0` errors) | `0` |
| `pnpm --filter @arclivo/mobile test` | Entire `@arclivo/mobile` Vitest suite (including `tests/phase25-website-mobile.test.tsx`) | **63 passed (63)** files / **528 passed (528)** tests | `0` |
| `pnpm exec vitest run --config vitest.security.config.ts` | Website Portal 2.0 navigation/domain state integrity + core security release gates | **7 passed (7)** files / **40 passed (40)** tests | `0` |

---

## 2. Platform & Environment Summary

| Surface / Area | Outcome | Notes |
| :--- | :--- | :--- |
| Website Builder Engine, Portal Views & Backend Contracts (Unit / Mocked DB) | **PASS** | `87` total test files across builder, Web/Backend QA, Mobile, and Security passed with `0` failures (`64 + 9 + 528 + 40 = 641` passing assertions). |
| Live PostgreSQL Publication, Custom Domains & File Storage E2E | **BLOCKED** | Docker PostgreSQL engine is unavailable on this host. |
| Live Browser Responsive Verification, PWA Install & Android Device Runtime | **BLOCKED** | Live DB required for authenticated Web/PWA portal flows; `adb` / Android emulator unavailable on host. |
